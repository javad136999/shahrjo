import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window counter backed by Redis (INCR + EXPIRE).
 * Used for IP and phone rate limits (OTP abuse protection).
 */
@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);
  private readonly localWindows = new Map<string, { count: number; expiresAt: number }>();

  constructor(private readonly redis: RedisService) {}

  async hit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const redisKey = `rl:${key}`;
    try {
      const count = await this.redis.client.incr(redisKey);
      if (count === 1) await this.redis.client.expire(redisKey, windowSeconds);
      const ttl = await this.redis.client.ttl(redisKey);
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch (error) {
      this.logger.warn(`redis unavailable; using local rate-limit fallback: ${error instanceof Error ? error.message : 'unknown error'}`);
      const now = Date.now();
      const current = this.localWindows.get(redisKey);
      const window = !current || current.expiresAt <= now
        ? { count: 0, expiresAt: now + windowSeconds * 1000 }
        : current;
      window.count += 1;
      this.localWindows.set(redisKey, window);
      return {
        allowed: window.count <= limit,
        remaining: Math.max(0, limit - window.count),
        retryAfterSeconds: Math.max(1, Math.ceil((window.expiresAt - now) / 1000)),
      };
    }
  }
}
