import type { NextFunction, Request, Response } from 'express';
import { redis } from '../redis.js';

interface RateLimitOptions {
  keyPrefix: string;
  max: number;
  windowSeconds: number;
  keyFn: (req: Request) => string;
}

/**
 * Fixed-window Redis rate limiter - guide Part 9.3/12: "capping how many
 * requests a client can make in a time window, to protect the system from
 * abuse or accidental overload." Same fixed-vs-sliding-window tradeoff
 * (and same honest note about it) as modules/risk/risk.service.ts's
 * velocity counter - this reuses the identical INCR+EXPIRE pattern.
 */
export function rateLimit(options: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = `ratelimit:${options.keyPrefix}:${options.keyFn(req)}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, options.windowSeconds);
    }

    if (count > options.max) {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', description: 'Too many requests. Please try again later.' },
      });
      return;
    }

    next();
  };
}
