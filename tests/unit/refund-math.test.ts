import { describe, it, expect } from 'vitest';
import { computeRemainingRefundable, decideRefundOutcome } from '../../src/modules/refunds/refund-math.js';

describe('computeRemainingRefundable', () => {
  it('returns the full amount when nothing has been refunded yet', () => {
    expect(computeRemainingRefundable(100000n, 0n)).toBe(100000n);
  });

  it('subtracts prior refunds', () => {
    expect(computeRemainingRefundable(100000n, 30000n)).toBe(70000n);
  });
});

describe('decideRefundOutcome', () => {
  it('a full refund from SUCCESS transitions straight to REFUNDED', () => {
    const decision = decideRefundOutcome('SUCCESS', 100000n, 100000n);
    expect(decision.newStatus).toBe('REFUNDED');
    expect(decision.newRemainingAfterRefund).toBe(0n);
  });

  it('a first partial refund from SUCCESS transitions to PARTIALLY_REFUNDED', () => {
    const decision = decideRefundOutcome('SUCCESS', 100000n, 40000n);
    expect(decision.newStatus).toBe('PARTIALLY_REFUNDED');
    expect(decision.newRemainingAfterRefund).toBe(60000n);
  });

  it('a second partial refund that does not exhaust the balance needs NO status change', () => {
    // Payment is already PARTIALLY_REFUNDED (60000 remaining of original 100000);
    // refunding another 20000 leaves 40000 still remaining.
    const decision = decideRefundOutcome('PARTIALLY_REFUNDED', 60000n, 20000n);
    expect(decision.newStatus).toBeNull();
    expect(decision.newRemainingAfterRefund).toBe(40000n);
  });

  it('a final partial refund that exhausts the remaining balance transitions to REFUNDED', () => {
    const decision = decideRefundOutcome('PARTIALLY_REFUNDED', 40000n, 40000n);
    expect(decision.newStatus).toBe('REFUNDED');
    expect(decision.newRemainingAfterRefund).toBe(0n);
  });
});
