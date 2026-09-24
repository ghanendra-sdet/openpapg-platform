import { prisma } from '../../db.js';
import { redis } from '../../redis.js';
import { assessRisk, type RiskDecision } from './risk-math.js';

const VELOCITY_WINDOW_SECONDS = 600; // 10 minutes

/**
 * Fixed-window velocity counter, not a sliding window - a deliberate
 * simplification, stated honestly: INCR + EXPIRE is simple and correct
 * enough for this guide's purposes, at the cost of a known edge case
 * (a burst right at the window boundary can look like two separate,
 * smaller windows rather than one continuous one). A sliding-window
 * implementation (Redis sorted sets, timestamped entries) is more
 * precise and is the natural next upgrade if this were a production
 * fraud engine - see guide Part 9.5's "distributed locks" neighborhood
 * for the general pattern.
 */
async function incrementVelocity(identifier: string): Promise<number> {
  const key = `velocity:${identifier}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, VELOCITY_WINDOW_SECONDS);
  }
  return count;
}

/**
 * Assesses and permanently records the risk decision for a payment - see
 * guide Part 7.11. Called after the payment record exists (so the
 * assessment can be linked to it) but before the (simulated) bank adapter
 * is called - a BLOCK decision must prevent the bank call from happening
 * at all, not just be logged after the fact.
 */
export async function assessAndRecordRisk(
  paymentId: string,
  vpa: string | null,
  amountPaise: bigint,
  forcedDecision?: RiskDecision,
) {
  const identifier = vpa ?? `payment:${paymentId}`; // non-UPI methods still get scored, keyed by payment
  const velocityCountInWindow = await incrementVelocity(identifier);

  const result = assessRisk({ velocityCountInWindow, amountPaise, forcedDecision });

  await prisma.riskAssessment.create({
    data: {
      paymentId,
      score: result.score,
      decision: result.decision,
      reasons: result.reasons,
    },
  });

  return result;
}
