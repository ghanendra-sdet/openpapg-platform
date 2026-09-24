import { prisma } from '../../db.js';
import {
  entriesForPaymentSuccess,
  entriesForRefund,
  merchantPayableAccount,
  PA_OPERATIONAL_ACCOUNT,
  PA_REVENUE_ACCOUNT,
  type LedgerEntryInput,
} from './ledger-math.js';

/**
 * paymentId is nullable because settlement entries (Phase 7) clear a
 * merchant's liability in aggregate across many payments at once, not on
 * behalf of one specific payment - the schema's LedgerEntry.paymentId
 * column is nullable for exactly this case.
 */
export async function recordEntries(paymentId: string | null, entries: LedgerEntryInput[]) {
  await prisma.ledgerEntry.createMany({
    data: entries.map((e) => ({
      paymentId,
      account: e.account,
      entryType: e.entryType,
      amountPaise: e.amountPaise,
    })),
  });
}

/** Called exactly once, when a payment first resolves to SUCCESS. */
export async function recordPaymentSuccess(paymentId: string, merchantId: string, amountPaise: bigint) {
  await recordEntries(paymentId, entriesForPaymentSuccess(merchantId, amountPaise));
}

/** Called for every refund, full or partial - see modules/refunds (Phase 6). */
export async function recordRefund(paymentId: string, merchantId: string, refundAmountPaise: bigint) {
  await recordEntries(paymentId, entriesForRefund(merchantId, refundAmountPaise));
}

/**
 * Net balance for one account, computed by summing its entries - never
 * stored as a mutable field anywhere (guide Part 21: the ledger is always
 * the source of truth, a balance is always *derived*).
 */
export async function getAccountBalance(account: string): Promise<bigint> {
  const [debits, credits] = await Promise.all([
    prisma.ledgerEntry.aggregate({ where: { account, entryType: 'DEBIT' }, _sum: { amountPaise: true } }),
    prisma.ledgerEntry.aggregate({ where: { account, entryType: 'CREDIT' }, _sum: { amountPaise: true } }),
  ]);
  return (debits._sum.amountPaise ?? 0n) - (credits._sum.amountPaise ?? 0n);
}

export function getMerchantPayableBalance(merchantId: string): Promise<bigint> {
  return getAccountBalance(merchantPayableAccount(merchantId));
}

export function getPaRevenueBalance(): Promise<bigint> {
  return getAccountBalance(PA_REVENUE_ACCOUNT);
}

export function getPaOperationalBalance(): Promise<bigint> {
  return getAccountBalance(PA_OPERATIONAL_ACCOUNT);
}

/**
 * The global double-entry invariant, checked against the real database -
 * see ledger-math.ts's isBalanced() for the pure version this wraps. A
 * production system would run this continuously (guide Part 13.2:
 * observability - "ledger balance invariant... ideally checked
 * continuously, not only during a manual audit"), not just in a test.
 */
export async function verifyGlobalLedgerBalance(): Promise<{ balanced: boolean; totalDebits: bigint; totalCredits: bigint }> {
  const [debits, credits] = await Promise.all([
    prisma.ledgerEntry.aggregate({ where: { entryType: 'DEBIT' }, _sum: { amountPaise: true } }),
    prisma.ledgerEntry.aggregate({ where: { entryType: 'CREDIT' }, _sum: { amountPaise: true } }),
  ]);
  const totalDebits = debits._sum.amountPaise ?? 0n;
  const totalCredits = credits._sum.amountPaise ?? 0n;
  return { balanced: totalDebits === totalCredits, totalDebits, totalCredits };
}
