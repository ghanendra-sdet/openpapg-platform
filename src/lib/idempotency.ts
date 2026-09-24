import { redis } from '../redis.js';

const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const PENDING_MARKER = '__PENDING__';

interface CachedResult {
  status: number;
  body: unknown;
}

export class IdempotencyInProgressError extends Error {
  constructor() {
    super('A request with this idempotency key is already being processed. Retry shortly.');
    this.name = 'IdempotencyInProgressError';
  }
}

/**
 * Runs `handler` at most once per (merchantId, idempotencyKey) pair within
 * the TTL window - see guide Part 5.4. If a cached result already exists,
 * it's returned without re-running `handler`, so a client that retries an
 * identical request (network blip, double-click, naive retry logic) never
 * creates a second payment.
 *
 * Race handling: two requests with the *same* key arriving at the same
 * instant both attempt `SET NX` on a placeholder value. Only one wins the
 * right to actually run `handler`; the other throws
 * IdempotencyInProgressError rather than either double-processing or
 * silently blocking - a real production system might poll/wait instead,
 * but for this educational implementation, telling the caller "retry
 * shortly" is honest and simple.
 */
export async function runIdempotent(
  merchantId: string,
  idempotencyKey: string,
  handler: () => Promise<CachedResult>,
): Promise<CachedResult> {
  const redisKey = `idem:${merchantId}:${idempotencyKey}`;

  const claimed = await redis.set(redisKey, PENDING_MARKER, 'EX', IDEMPOTENCY_TTL_SECONDS, 'NX');

  if (claimed !== 'OK') {
    const existing = await redis.get(redisKey);
    if (existing === PENDING_MARKER || existing === null) {
      throw new IdempotencyInProgressError();
    }
    return JSON.parse(existing) as CachedResult;
  }

  try {
    const result = await handler();
    await redis.set(redisKey, JSON.stringify(result), 'EX', IDEMPOTENCY_TTL_SECONDS);
    return result;
  } catch (err) {
    // Don't leave a stuck PENDING marker for the full TTL if the handler
    // itself failed (e.g. validation threw after the claim) - let the
    // client legitimately retry the same key soon.
    await redis.del(redisKey);
    throw err;
  }
}
