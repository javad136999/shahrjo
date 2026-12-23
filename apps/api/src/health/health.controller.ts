import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SMS_PROVIDER } from '../sms/sms.types';
import type { SmsProvider } from '../sms/sms.types';

/** Liveness/readiness probe for Docker healthchecks, Nginx and uptime monitors. */
@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  @Public()
  @Get('health')
  async health() {
    const checks = { database: false, redis: false };
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch {
      /* keep false */
    }
    try {
      checks.redis = (await this.redis.client.ping()) === 'PONG';
    } catch {
      /* keep false */
    }

    if (!checks.database || !checks.redis) {
      throw new ServiceUnavailableException({
        code: 'UNHEALTHY',
        message: 'سرویس‌های وابسته در دسترس نیستند',
        details: checks,
      });
    }
    return { status: 'ok', checks, uptimeSeconds: Math.round(process.uptime()) };
  }

  @Public()
  @Get('health/sms')
  async smsHealth() {
    const result = this.sms.checkHealth
      ? await this.sms.checkHealth()
      : { healthy: false, elapsedMs: 0, error: 'provider health check is not supported' };
    const response = {
      status: result.healthy ? 'ok' : 'degraded',
      provider: this.sms.name,
      httpStatus: result.httpStatus,
      contentType: result.contentType,
      server: result.server,
      requestId: result.requestId,
      elapsedMs: result.elapsedMs,
    };
    if (!result.healthy) throw new ServiceUnavailableException(response);
    return response;
  }
}
