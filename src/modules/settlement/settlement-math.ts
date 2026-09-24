// Pure settlement-batch math - see guide Part 16. Same "no DB dependency"
// discipline as every other *-math.ts module in this codebase.

export interface SettleablePayment {
  amountPaise: bigint;
  refundedPaise: bigint; // sum of that payment's own successful refunds
}

export interface SettlementCalculation {
  grossAmountPaise: bigint;
  refundedAmountPaise: bigint;
  clearedLiabilityPaise: bigint; // gross - refunded; what settlement actually clears
  feeAmountPaise: bigint;
  netAmountPaise: bigint; // clearedLiability - fee; what reaches the merchant's bank account
}

const BASIS_POINTS_DENOMINATOR = 10000n;

/**
 * Fee is calculated on the ORIGINAL gross amount, not the post-refund
 * remainder - standard MDR practice, and a deliberate simplification
 * stated honestly: some real systems instead refund the fee proportionally
 * when a payment is refunded. Rounding: BigInt division truncates toward
 * zero, i.e. the fee is always rounded DOWN in the PA's favor-to-the-
 * merchant (never over-charges a fee due to rounding).
 */
export function calculateFee(grossAmountPaise: bigint, feeBasisPoints: number): bigint {
  return (grossAmountPaise * BigInt(feeBasisPoints)) / BASIS_POINTS_DENOMINATOR;
}

/**
 * Note on a genuine edge case, left unsolved on purpose rather than
 * silently guessed at: because the fee is calculated on gross (not the
 * post-refund remainder), a batch dominated by heavily-refunded payments
 * could theoretically produce a negative netAmountPaise (fees exceeding
 * what's left to pay out). This function does not clamp that to zero -
 * whether the PA absorbs the shortfall, bills the merchant separately, or
 * waives the fee on refunded amounts is a business policy decision this
 * guide/repo does not invent an answer for.
 */
export function calculateSettlement(payments: SettleablePayment[], feeBasisPoints: number): SettlementCalculation {
  const grossAmountPaise = payments.reduce((sum, p) => sum + p.amountPaise, 0n);
  const refundedAmountPaise = payments.reduce((sum, p) => sum + p.refundedPaise, 0n);
  const clearedLiabilityPaise = grossAmountPaise - refundedAmountPaise;
  const feeAmountPaise = calculateFee(grossAmountPaise, feeBasisPoints);
  const netAmountPaise = clearedLiabilityPaise - feeAmountPaise;

  return { grossAmountPaise, refundedAmountPaise, clearedLiabilityPaise, feeAmountPaise, netAmountPaise };
}
