import { describe, it, expect } from 'vitest';
import { reconcile } from '../../src/modules/reconciliation/reconciliation-math.js';

describe('reconcile', () => {
  it('matches identical internal and bank records', () => {
    const result = reconcile(
      [{ paymentId: 'pay_1', bankReference: 'UTR001', amountPaise: 100000n }],
      [{ bankReference: 'UTR001', amountPaise: 100000n }],
    );
    expect(result.matchedCount).toBe(1);
    expect(result.mismatches).toEqual([]);
  });

  it('detects an AMOUNT_MISMATCH when the same reference has a different amount', () => {
    const result = reconcile(
      [{ paymentId: 'pay_1', bankReference: 'UTR001', amountPaise: 100000n }],
      [{ bankReference: 'UTR001', amountPaise: 99000n }],
    );
    expect(result.matchedCount).toBe(0);
    expect(result.mismatches).toEqual([
      { type: 'AMOUNT_MISMATCH', paymentId: 'pay_1', bankReference: 'UTR001', internalAmountPaise: 100000n, bankAmountPaise: 99000n },
    ]);
  });

  it('detects BANK_ONLY - the dangerous "customer debited but we never recorded it" case (guide Part 8 scenario 7)', () => {
    const result = reconcile(
      [], // we have no record of this transaction at all
      [{ bankReference: 'UTR999', amountPaise: 50000n }],
    );
    expect(result.mismatches).toEqual([{ type: 'BANK_ONLY', bankReference: 'UTR999', bankAmountPaise: 50000n }]);
  });

  it('detects INTERNAL_ONLY - we have a record the bank statement does not confirm', () => {
    const result = reconcile(
      [{ paymentId: 'pay_2', bankReference: 'UTR002', amountPaise: 25000n }],
      [],
    );
    expect(result.mismatches).toEqual([
      { type: 'INTERNAL_ONLY', paymentId: 'pay_2', bankReference: 'UTR002', internalAmountPaise: 25000n },
    ]);
  });

  it('detects DUPLICATE_IN_BANK_FILE when the same reference appears twice in the statement', () => {
    const result = reconcile(
      [{ paymentId: 'pay_3', bankReference: 'UTR003', amountPaise: 10000n }],
      [
        { bankReference: 'UTR003', amountPaise: 10000n },
        { bankReference: 'UTR003', amountPaise: 10000n },
      ],
    );
    expect(result.mismatches.some((m) => m.type === 'DUPLICATE_IN_BANK_FILE')).toBe(true);
  });

  it('handles a realistic mixed batch correctly - some matched, some not, independently', () => {
    const internal = [
      { paymentId: 'pay_ok', bankReference: 'UTR_OK', amountPaise: 1000n },
      { paymentId: 'pay_wrong_amount', bankReference: 'UTR_WRONG', amountPaise: 2000n },
      { paymentId: 'pay_missing_in_bank', bankReference: 'UTR_MISSING', amountPaise: 3000n },
    ];
    const bank = [
      { bankReference: 'UTR_OK', amountPaise: 1000n },
      { bankReference: 'UTR_WRONG', amountPaise: 2500n },
      { bankReference: 'UTR_EXTRA', amountPaise: 4000n }, // bank-only
    ];

    const result = reconcile(internal, bank);
    expect(result.matchedCount).toBe(1);
    const types = result.mismatches.map((m) => m.type).sort();
    expect(types).toEqual(['AMOUNT_MISMATCH', 'BANK_ONLY', 'INTERNAL_ONLY']);
  });
});
