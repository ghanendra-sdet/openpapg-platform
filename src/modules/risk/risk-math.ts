// Pure fraud/risk scoring logic - see guide Part 7.11. Same "no DB/Redis
// dependency" discipline as every other *-math.ts module: the actual
// velocity COUNT is looked up from Redis by the caller (risk.service.ts),
// but the DECISION given that count is pure and independently testable.

export type RiskDecision = 'APPROVE' | 'CHALLENGE' | 'BLOCK';

export interface RiskInput {
  velocityCountInWindow: number; // how many payment attempts from this VPA in the last 10 minutes, including this one
  amountPaise: bigint;
  forcedDecision?: RiskDecision; // magic test hook - see assessRisk's doc comment
}

export interface RiskResult {
  score: number; // 0-100
  decision: RiskDecision;
  reasons: string[];
}

// Illustrative thresholds, deliberately using the guide's own Part 2.2 UPI
// per-transaction figure (₹1,00,000) for the large-amount rule, so the
// number isn't invented separately from the rest of this guide.
const LARGE_AMOUNT_THRESHOLD_PAISE = 10_000_000n; // ₹1,00,000
const BLOCK_SCORE_THRESHOLD = 70;
const CHALLENGE_SCORE_THRESHOLD = 30;

/**
 * Rule-based scoring - guide Part 7.11: "configurable thresholds that
 * route a transaction to APPROVE, CHALLENGE (extra verification), or
 * BLOCK". `forcedDecision` is a magic test hook (same pattern as the UPI
 * adapter's magic VPAs) so integration tests can deterministically
 * trigger BLOCK/CHALLENGE without needing to actually spam 5 real
 * requests through Redis first - useful for isolating "does BLOCK
 * actually stop the payment" from "does the velocity counter work",
 * which are two different things worth testing independently.
 */
export function assessRisk(input: RiskInput): RiskResult {
  if (input.forcedDecision) {
    return {
      score: input.forcedDecision === 'BLOCK' ? 100 : input.forcedDecision === 'CHALLENGE' ? 50 : 0,
      decision: input.forcedDecision,
      reasons: [`Forced decision for testing: ${input.forcedDecision}.`],
    };
  }

  let score = 0;
  const reasons: string[] = [];

  if (input.velocityCountInWindow >= 5) {
    score += 40;
    reasons.push(`${input.velocityCountInWindow} attempts from this VPA in the last 10 minutes (>= 5).`);
  } else if (input.velocityCountInWindow >= 3) {
    score += 25;
    reasons.push(`${input.velocityCountInWindow} attempts from this VPA in the last 10 minutes (>= 3).`);
  }

  if (input.amountPaise > LARGE_AMOUNT_THRESHOLD_PAISE) {
    score += 30;
    reasons.push(`Amount exceeds the illustrative large-transaction threshold of ₹1,00,000.`);
  }

  score = Math.min(score, 100);

  let decision: RiskDecision = 'APPROVE';
  if (score >= BLOCK_SCORE_THRESHOLD) {
    decision = 'BLOCK';
  } else if (score >= CHALLENGE_SCORE_THRESHOLD) {
    decision = 'CHALLENGE';
  }

  if (reasons.length === 0) {
    reasons.push('No risk signals triggered.');
  }

  return { score, decision, reasons };
}
