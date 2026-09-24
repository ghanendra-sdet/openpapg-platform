import { Redis } from 'ioredis';
import { env } from './config/env.js';

// Single shared Redis client - used for idempotency keys (Part 5.4) and,
// later phases, distributed locks and rate limiting.
export const redis = new Redis(env.REDIS_URL, {
  // Don't crash the whole process the instant Redis is briefly unreachable;
  // callers decide how to degrade (see lib/idempotency.ts).
  maxRetriesPerRequest: 2,
  lazyConnect: true,
});

redis.on('error', (err: Error) => {
  console.error('Redis connection error:', err.message);
});
