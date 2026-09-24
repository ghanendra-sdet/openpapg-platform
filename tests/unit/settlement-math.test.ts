import { describe, it, expect } from 'vitest';
import { calculateFee, calculateSettlement } from '../../src/modules/settlement/settlement-math.js';

describe('calculateFee', () => {
  it('applies basis points correctly (200 bps = 2%)', () => {
    expect(calculateFee(100000n, 200)).toBe(2000n);
  });

  it('rounds down (truncates) rather than up', () => {
    // 333 paise * 2% = 6.66, should truncate to 6, never round up to 7
    expect(calculateFee(333n, 200)).toBe(6n);
  });

  it('is zero for a zero fee rate', () => {
    expect(calculateFee(100000n, 0)).toBe(0n);
  });
});

describe('calculateSettlement', () => {
  it('computes gross, fee, and net for a single unrefunded payment', () => {
    const result = calculateSettlement([{ amountPaise: 100000n, refundedPaise: 0n }], 200);
    expect(result.grossAmountPaise).toBe(100000n);
    expect(result.refundedAmountPaise).toBe(0n);
    expect(result.clearedLiabilityPaise).toBe(100000n);
    expect(result.feeAmountPaise).toBe(2000n);
    expect(result.netAmountPaise).toBe(98000n);
  });

  it('nets out partial refunds before applying settlement', () => {
    const result = calculateSettlement([{ amountPaise: 100000n, refundedPaise: 40000n }], 200);
    expect(result.clearedLiabilityPaise).toBe(60000n);
    // fee is still calculated on the ORIGINAL gross (100000), not the post-refund 60000 - documented design choice
    expect(result.feeAmountPaise).toBe(2000n);
    expect(result.netAmountPaise).toBe(58000n);
  });

  it('aggregates multiple payments in one batch', () => {
    const result = calculateSettlement(
      [
        { amountPaise: 50000n, refundedPaise: 0n },
        { amountPaise: 75000n, refundedPaise: 25000n },
      ],
      200,
    );
    expect(result.grossAmountPaise).toBe(125000n);
    expect(result.refundedAmountPaise).toBe(25000n);
    expect(result.clearedLiabilityPaise).toBe(100000n);
    expect(result.feeAmountPaise).toBe(2500n); // 2% of 125000
    expect(result.netAmountPaise).toBe(97500n);
  });
});
