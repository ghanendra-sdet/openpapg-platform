import { describe, it, expect } from 'vitest';
import {
  entriesForPaymentSuccess,
  entriesForRefund,
  isBalanced,
  computeBalance,
  merchantPayableAccount,
  NODAL_ACCOUNT,
} from '../../src/modules/ledger/ledger-math.js';

describe('entriesForPaymentSuccess', () => {
  it('debits the nodal account and credits the merchant payable account by the same amount', () => {
    const entries = entriesForPaymentSuccess('merchant_1', 100000n);
    expect(entries).toEqual([
      { account: NODAL_ACCOUNT, entryType: 'DEBIT', amountPaise: 100000n },
      { account: merchantPayableAccount('merchant_1'), entryType: 'CREDIT', amountPaise: 100000n },
    ]);
  });

  it('is always balanced - the fundamental double-entry invariant', () => {
    expect(isBalanced(entriesForPaymentSuccess('merchant_1', 999999n))).toBe(true);
  });
});

describe('entriesForRefund', () => {
  it('is the exact reversal of entriesForPaymentSuccess', () => {
    const success = entriesForPaymentSuccess('merchant_1', 50000n);
    const refund = entriesForRefund('merchant_1', 50000n);

    expect(refund[0]?.entryType).toBe('CREDIT'); // opposite of success's DEBIT on nodal_account
    expect(refund[1]?.entryType).toBe('DEBIT'); // opposite of success's CREDIT on merchant_payable

    // Combined, a full payment + full refund nets every account to zero.
    const combined = [...success, ...refund];
    expect(computeBalance(combined.filter((e) => e.account === NODAL_ACCOUNT))).toBe(0n);
    expect(computeBalance(combined.filter((e) => e.account === merchantPayableAccount('merchant_1')))).toBe(0n);
  });

  it('is always balanced', () => {
    expect(isBalanced(entriesForRefund('merchant_1', 12345n))).toBe(true);
  });
});

describe('isBalanced', () => {
  it('detects an intentionally unbalanced set of entries', () => {
    const unbalanced = [
      { account: NODAL_ACCOUNT, entryType: 'DEBIT' as const, amountPaise: 1000n },
      { account: 'somewhere', entryType: 'CREDIT' as const, amountPaise: 999n },
    ];
    expect(isBalanced(unbalanced)).toBe(false);
  });
});

describe('computeBalance', () => {
  it('nets multiple entries to the correct running balance', () => {
    const entries = [
      { account: NODAL_ACCOUNT, entryType: 'DEBIT' as const, amountPaise: 1000n },
      { account: NODAL_ACCOUNT, entryType: 'DEBIT' as const, amountPaise: 500n },
      { account: NODAL_ACCOUNT, entryType: 'CREDIT' as const, amountPaise: 300n },
    ];
    expect(computeBalance(entries)).toBe(1200n);
  });
});
