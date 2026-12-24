import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { hmacOtp, hmacToken, normalizePhone, parseTtlMs, safeEqualHex, generateOtpCode } from '../common/utils';
import { PrismaService } from '../prisma/prisma.service';
import { grantReferralMilestones } from '../referrals/referrals.module';
import { RateLimiterService } from '../redis/rate-limiter.service';
import { SMS_PROVIDER, type SmsProvider } from '../sms/sms.types';

export interface AuthUser {
  id: number;
  phone: string;
  fullName: string | null;
  avatarUrl: string | null;
  cityId: number | null; // null => first-run city selection (Phase 3)
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

/**
 * Phone + SMS OTP authentication (no passwords).
 * - OTP: hashed with a pepper, expiry, attempt limit, one-time use.
 * - Rate limits: IP + phone via Redis (send) and phone+IP (verify).
 * - Sessions: opaque refresh token, stored peppered-hashed, rotating,
 *   with reuse detection (revoked token => revoke all user sessions).
 *   A short grace window (REFRESH_REUSE_GRACE_SECONDS, default 60s) accepts a
 *   just-rotated token so restored browser tabs racing on restart stay logged
 *   in — reuse outside the window is still treated as theft. Logout marks the
 *   session expired, so it is never grace-windowed back to life.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly rateLimiter: RateLimiterService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  // ================= send OTP =================

  async sendOtp(
    input: { phone: string; ip: string },
  ): Promise<{ sent: true; cooldownSeconds: number; codeLength: number; autoFillCode?: string }> {
    const phone = this.requirePhone(input.phone);

    const ipLimit = await this.rateLimiter.hit(`otp:send:ip:${input.ip}`, this.int('OTP_IP_LIMIT_PER_HOUR', 20), 3600);
    if (!ipLimit.allowed) throw this.rateLimited(ipLimit.retryAfterSeconds);

    const phoneLimit = await this.rateLimiter.hit(
      `otp:send:phone:${phone}`,
      this.int('OTP_REQUEST_LIMIT_PER_HOUR', 5),
      3600,
    );
    if (!phoneLimit.allowed) throw this.rateLimited(phoneLimit.retryAfterSeconds);

    const cooldown = this.int('OTP_RESEND_COOLDOWN_SECONDS', 60);
    const recent = await this.prisma.otpCode.findFirst({
      where: { phone, purpose: 'LOGIN', createdAt: { gte: new Date(Date.now() - cooldown * 1000) } },
      select: { id: true },
    });
    if (recent) throw this.rateLimited(cooldown);

    const code = generateOtpCode(this.int('OTP_LENGTH', 5));
    const codeHash = hmacOtp(this.require('OTP_HASH_SECRET'), phone, code);
    // OTP_EXPIRES_SECONDS is an alias of OTP_TTL_SECONDS (both accepted).
    const ttlSeconds = this.int('OTP_TTL_SECONDS', this.int('OTP_EXPIRES_SECONDS', 120));

    // Only the newest code stays active.
    await this.prisma.otpCode.updateMany({
      where: { phone, purpose: 'LOGIN', consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash,
        purpose: 'LOGIN',
        maxAttempts: this.int('OTP_MAX_ATTEMPTS', 5),
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
        lastIp: input.ip ? input.ip.slice(0, 45) : null,
      },
    });

    const result = await this.sms.sendOtp(phone, code);
    if (!result.success) {
      await this.prisma.otpCode.updateMany({
        where: { phone, purpose: 'LOGIN', consumedAt: null },
        data: { consumedAt: new Date() },
      });
      this.logger.error(`SMS failed via ${this.sms.name}: ${result.error}`);
      throw new HttpException(
        { code: 'SMS_SEND_FAILED', message: 'ارسال پیامک ممکن نشد؛ کمی بعد دوباره تلاش کنید' },
        HttpStatus.BAD_GATEWAY,
      );
    }

    return {
      sent: true as const,
      cooldownSeconds: cooldown,
      // Not secret: lets the login form auto-submit the moment the field is
      // full (paste / browser SMS autofill / typing the last digit).
      codeLength: code.length,
      // The console provider never leaves the server — with nothing echoed the
      // code would be unreachable and nobody could ever sign in, so it comes
      // back for the form to auto-fill. With a real SMS provider nothing is
      // echoed (the phone fills the one-time-code field from the message).
      ...(this.sms.name === 'console' ? { autoFillCode: code } : {}),
    };
  }

  // ================= verify OTP =================

  async verifyOtp(input: { phone: string; code: string; ip: string; userAgent?: string; referralCode?: string }): Promise<AuthTokens> {
    const phone = this.requirePhone(input.phone);

    const phoneLimit = await this.rateLimiter.hit(`otp:verify:phone:${phone}`, 10, 300);
    if (!phoneLimit.allowed) throw this.rateLimited(phoneLimit.retryAfterSeconds);
    const ipLimit = await this.rateLimiter.hit(`otp:verify:ip:${input.ip}`, 30, 300);
    if (!ipLimit.allowed) throw this.rateLimited(ipLimit.retryAfterSeconds);

    const otp = await this.prisma.otpCode.findFirst({
      where: { phone, purpose: 'LOGIN', consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.expiresAt.getTime() <= Date.now()) throw this.invalidOtp();

    const candidate = hmacOtp(this.require('OTP_HASH_SECRET'), phone, input.code);
    if (!safeEqualHex(candidate, otp.codeHash)) {
      const updated = await this.prisma.otpCode.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      if (updated.attempts >= updated.maxAttempts) {
        await this.prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
      }
      throw this.invalidOtp();
    }

    // Atomic one-time-use guard (two concurrent verifies => only one wins).
    const consumed = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) throw this.invalidOtp();

    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      const referralCode = input.referralCode?.trim().toUpperCase();
      const inviter = referralCode
        ? await this.prisma.user.findUnique({ where: { referralCode }, select: { id: true } })
        : null;
      if (referralCode && !inviter) {
        throw new HttpException({ code: 'INVALID_REFERRAL_CODE', message: 'لینک معرفی معتبر نیست' }, HttpStatus.BAD_REQUEST);
      }
      user = await this.prisma.user.create({
        data: {
          phone,
          lastLoginAt: new Date(),
          referralCode: `SJ${randomBytes(6).toString('hex').toUpperCase()}`,
          ...(inviter ? { referredByUserId: inviter.id } : {}),
        },
      });
    } else if (user.status === 'BANNED') {
      throw new HttpException(
        { code: 'ACCOUNT_BANNED', message: 'حساب کاربری شما مسدود شده است' },
        HttpStatus.FORBIDDEN,
      );
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), status: 'ACTIVE' },
      });
    }

    // OTP verification both completes signup and signs the referred member in.
    // Re-evaluating on later sign-ins also safely repairs an interrupted grant.
    if (user.referredByUserId) await grantReferralMilestones(this.prisma, user.referredByUserId);

    return this.issueTokens(user, input.ip, input.userAgent);
  }

  // ================= admin username/password =================

  async adminLogin(input: { username: string; password: string; ip: string; userAgent?: string }): Promise<AuthTokens> {
    const expectedUsername = this.config.get<string>('ADMIN_USERNAME');
    const expectedPassword = this.config.get<string>('ADMIN_PASSWORD');
    if (!expectedUsername || !expectedPassword) throw new HttpException('Admin login is not configured', HttpStatus.SERVICE_UNAVAILABLE);

    const usernameOk = this.secretMatches(input.username.trim(), expectedUsername);
    const passwordOk = this.secretMatches(input.password, expectedPassword);
    if (!usernameOk || !passwordOk) {
      throw new HttpException({ code: 'INVALID_ADMIN_CREDENTIALS', message: 'نام کاربری یا رمز عبور مدیر نادرست است' }, HttpStatus.UNAUTHORIZED);
    }

    const admin = await this.prisma.adminUser.findFirst({
      where: { isActive: true, role: { code: { in: ['SUPER_ADMIN', 'STORE_ADMIN'] } }, user: { status: 'ACTIVE' } },
      include: { user: true },
      orderBy: { id: 'asc' },
    });
    if (!admin) throw new HttpException('Active super admin is not configured', HttpStatus.SERVICE_UNAVAILABLE);
    const user = await this.prisma.user.update({ where: { id: admin.user.id }, data: { lastLoginAt: new Date() } });
    return this.issueTokens(user, input.ip, input.userAgent);
  }

  // ================= refresh (rotating) =================

  async refresh(input: { refreshToken: string; ip: string; userAgent?: string }): Promise<AuthTokens> {
    const secret = this.require('JWT_REFRESH_SECRET');
    const tokenHash = hmacToken(secret, input.refreshToken);
    const session = await this.prisma.userSession.findUnique({ where: { refreshTokenHash: tokenHash } });

    if (!session || session.expiresAt.getTime() <= Date.now()) throw this.unauthorized();

    if (session.revokedAt) {
      const graceMs = this.graceSeconds() * 1000;
      if (graceMs > 0 && Date.now() - session.revokedAt.getTime() <= graceMs) {
        // Benign concurrent refresh: e.g. a browser restart where several
        // restored tabs race with the same token (the loser read localStorage
        // before the winner stored the rotated one). The token was rotated
        // moments ago — issue a fresh pair instead of treating it as theft.
        const staleUser = await this.prisma.user.findUnique({ where: { id: session.userId } });
        if (!staleUser || staleUser.status !== 'ACTIVE') throw this.unauthorized();
        return this.issueTokens(staleUser, input.ip, input.userAgent);
      }
      // Reuse of a rotated token outside the grace window => assume theft,
      // revoke the whole family (expiresAt too, so it cannot be revived).
      await this.prisma.userSession.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date(), expiresAt: new Date() },
      });
      throw this.unauthorized();
    }

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.status !== 'ACTIVE') throw this.unauthorized();

    await this.prisma.userSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(user, input.ip, input.userAgent);
  }

  // ================= logout =================

  async logout(input: { refreshToken: string }): Promise<{ loggedOut: true }> {
    const secret = this.require('JWT_REFRESH_SECRET');
    const tokenHash = hmacToken(secret, input.refreshToken);
    const session = await this.prisma.userSession.findUnique({ where: { refreshTokenHash: tokenHash } });
    if (session && !session.revokedAt) {
      // expiresAt = now => explicitly logged out sessions are rejected outright
      // and can never be revived by the rotation grace window.
      const now = new Date();
      await this.prisma.userSession.update({ where: { id: session.id }, data: { revokedAt: now, expiresAt: now } });
    }
    return { loggedOut: true };
  }

  // ================= sessions (session security) =================

  async listSessions(user: User): Promise<{
    sessions: { id: number; createdAt: Date; lastUsedAt: Date | null; ipAddress: string | null; userAgent: string | null }[];
  }> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, lastUsedAt: true, ipAddress: true, userAgent: true },
    });
    return { sessions };
  }

  async logoutAll(user: User): Promise<{ revoked: number }> {
    const now = new Date();
    const result = await this.prisma.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now, expiresAt: now },
    });
    return { revoked: result.count };
  }

  // ================= helpers =================

  private async issueTokens(user: User, ip: string, userAgent?: string): Promise<AuthTokens> {
    const refreshSecret = this.require('JWT_REFRESH_SECRET');
    const refreshToken = randomBytes(48).toString('base64url');

    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: hmacToken(refreshSecret, refreshToken),
        expiresAt: new Date(Date.now() + parseTtlMs(this.config.get<string>('JWT_REFRESH_TTL'), 30 * 86_400_000)),
        ipAddress: ip ? ip.slice(0, 45) : null,
        userAgent: userAgent ? userAgent.slice(0, 255) : null,
      },
    });

    // sid = session id: lets us identify the current session later.
    const accessToken = await this.jwt.signAsync({ sub: user.id, phone: user.phone, sid: session.id });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        phone: user.phone,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        cityId: user.cityId,
      },
    };
  }

  private secretMatches(candidate: string, expected: string): boolean {
    const a = Buffer.from(candidate);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private requirePhone(raw: string): string {
    const phone = normalizePhone(raw);
    if (!phone) {
      throw new HttpException(
        { code: 'INVALID_PHONE', message: 'شماره موبایل معتبر نیست' },
        HttpStatus.BAD_REQUEST,
      );
    }
    return phone;
  }

  private invalidOtp(): HttpException {
    return new HttpException(
      { code: 'INVALID_OTP', message: 'کد ورود نامعتبر یا منقضی شده است' },
      HttpStatus.BAD_REQUEST,
    );
  }

  private rateLimited(retryAfterSeconds: number): HttpException {
    return new HttpException(
      {
        code: 'RATE_LIMITED',
        message: 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید',
        details: { retryAfterSeconds },
      },
      429,
    );
  }

  private unauthorized(): HttpException {
    return new HttpException(
      { code: 'INVALID_REFRESH_TOKEN', message: 'نشست شما منقضی شده است؛ دوباره وارد شوید' },
      HttpStatus.UNAUTHORIZED,
    );
  }

  private require(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new Error(`Missing required env: ${key}`);
    return value;
  }

  private int(key: string, fallback: number): number {
    const value = Number(this.config.get<string>(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  /** Refresh-reuse grace window in seconds (0 disables; default 60). */
  private graceSeconds(): number {
    const raw = Number(this.config.get<string>('REFRESH_REUSE_GRACE_SECONDS') ?? 60);
    return Number.isFinite(raw) && raw >= 0 ? raw : 60;
  }
}
