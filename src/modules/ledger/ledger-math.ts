// Pure double-entry accounting logic - see guide Part 21. Deliberately
// free of any DB dependency, same rationale as payment-state.ts: this is
// the second most important invariant in the whole system (after the
// state machine itself), so it needs to be trivially unit-testable.
//
// Account model (simplified for this guide's scope - see Phase 5's commit
// message for why fee/MDR splitting is deferred to Settlement, Phase 7):
//   - "nodal_account"                    an asset: money customers paid in
//   - "merchant_payable:<merchantId>"    a liability: what the PA owes that merchant
//
// Standard accounting convention: assets increase with DEBIT, liabilities
// increase with CREDIT. A successful ₹1,000 payment therefore means the
// nodal account (asset) gained ₹1,000 (DEBIT) and the PA now owes the
// merchant ₹1,000 (liability, CREDIT) - the two entries net to zero,
// which is the whole point of double-entry bookkeeping: every rupee that
// enters the system is simultaneously somebody's claim on it.

export type LedgerEntryType = 'DEBIT' | 'CREDIT';

export interface LedgerEntryInput {
  account: string;
  entryType: LedgerEntryType;
  amountPaise: bigint;
}

export const NODAL_ACCOUNT = 'nodal_account';

export function merchantPayableAccount(merchantId: string): string {
  return `merchant_payable:${merchantId}`;
}

/** The two ledger entries a successful payment must produce, balanced. */
export function entriesForPaymentSuccess(merchantId: string, amountPaise: bigint): LedgerEntryInput[] {
  return [
    { account: NODAL_ACCOUNT, entryType: 'DEBIT', amountPaise },
    { account: merchantPayableAccount(merchantId), entryType: 'CREDIT', amountPaise },
  ];
}

/**
 * The exact reversal of entriesForPaymentSuccess, for a full or partial
 * refund - money leaves the nodal account (asset decreases -> CREDIT) and
 * the PA no longer owes the merchant that portion (liability decreases ->
 * DEBIT). Never edits the original entries (guide Part 21: immutable
 * records) - this always produces a NEW, offsetting pair.
 */
export function entriesForRefund(merchantId: string, refundAmountPaise: bigint): LedgerEntryInput[] {
  return [
    { account: NODAL_ACCOUNT, entryType: 'CREDIT', amountPaise: refundAmountPaise },
    { account: merchantPayableAccount(merchantId), entryType: 'DEBIT', amountPaise: refundAmountPaise },
  ];
}

/**
 * The fundamental double-entry invariant (guide Part 21): across ANY set
 * of entries - one transaction's pair, or the entire ledger - total
 * debits must equal total credits. If this is ever false, the system is
 * financially inconsistent somewhere.
 */
export function isBalanced(entries: LedgerEntryInput[]): boolean {
  const totalDebits = entries.filter((e) => e.entryType === 'DEBIT').reduce((sum, e) => sum + e.amountPaise, 0n);
  const totalCredits = entries.filter((e) => e.entryType === 'CREDIT').reduce((sum, e) => sum + e.amountPaise, 0n);
  return totalDebits === totalCredits;
}

/**
 * An account's balance is its net movement: debits minus credits. For an
 * asset account (like nodal_account) a positive number means "money is
 * sitting here". For a liability account (like merchant_payable:<id>) the
 * natural resting balance is negative under this DEBIT-minus-CREDIT
 * convention (liabilities grow with CREDIT) - callers that want a
 * human-readable "amount owed" should negate it, which is a presentation
 * concern kept out of this pure module on purpose.
 */
export function computeBalance(entries: LedgerEntryInput[]): bigint {
  return entries.reduce((sum, e) => (e.entryType === 'DEBIT' ? sum + e.amountPaise : sum - e.amountPaise), 0n);
}
