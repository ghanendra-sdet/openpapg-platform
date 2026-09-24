// Pure refund-amount and resulting-status logic - same "no DB dependency"
// discipline as payment-state.ts/ledger-math.ts, so the trickiest part
// (when does a payment become PARTIALLY_REFUNDED vs REFUNDED, and when
// does a second partial refund need no transition at all) is trivially
// unit-testable.

import type { PaymentStatus } from '../payments/payment-state.js';

export interface RefundDecision {
  remainingBeforeRefund: bigint;
  newRemainingAfterRefund: bigint;
  /** null means the payment's status should NOT change (e.g. a 2nd partial refund). */
  newStatus: PaymentStatus | null;
}

export function computeRemainingRefundable(originalAmountPaise: bigint, alreadyRefundedPaise: bigint): bigint {
  return originalAmountPaise - alreadyRefundedPaise;
}

/**
 * Decides the payment's resulting status after a refund of `requestedPaise`
 * is applied. Throws nothing - validation (amount <= 0, amount > remaining)
 * is the caller's job; this function assumes a valid amount was already
 * confirmed and just computes the bookkeeping outcome.
 */
export function decideRefundOutcome(
  currentStatus: PaymentStatus,
  remainingBeforeRefund: bigint,
  requestedPaise: bigint,
): RefundDecision {
  const newRemainingAfterRefund = remainingBeforeRefund - requestedPaise;

  let newStatus: PaymentStatus | null = null;
  if (newRemainingAfterRefund === 0n) {
    newStatus = 'REFUNDED';
  } else if (currentStatus === 'SUCCESS') {
    newStatus = 'PARTIALLY_REFUNDED';
  }
  // else: already PARTIALLY_REFUNDED and still not fully refunded -> no status change

  return { remainingBeforeRefund, newRemainingAfterRefund, newStatus };
}
