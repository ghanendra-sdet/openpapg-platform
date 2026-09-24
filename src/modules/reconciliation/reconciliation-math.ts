// Pure matching-engine logic - see guide Part 15. Same "no DB dependency"
// discipline as every other *-math.ts module. There is no real bank
// sending real settlement files (guide Part 29), so this engine is
// exercised against a caller-supplied simulated bank statement - the same
// approach the guide's own Part 8 recommends for testing this exact
// class of problem ("inject a deliberately mismatched settlement file").

export interface InternalRecord {
  paymentId: string;
  bankReference: string;
  amountPaise: bigint;
}

export interface BankRecord {
  bankReference: string;
  amountPaise: bigint;
}

export type MismatchType = 'AMOUNT_MISMATCH' | 'BANK_ONLY' | 'INTERNAL_ONLY' | 'DUPLICATE_IN_BANK_FILE';

export interface Mismatch {
  type: MismatchType;
  paymentId?: string;
  bankReference?: string;
  internalAmountPaise?: bigint;
  bankAmountPaise?: bigint;
}

export interface ReconciliationResult {
  matchedCount: number;
  mismatches: Mismatch[];
}

/**
 * Compares internal payment records against a bank statement. Matching is
 * by bankReference (the simulated UTR/reference recorded when a payment
 * resolved to SUCCESS - see payment-processing.service.ts).
 *
 * Mismatch categories map directly onto guide Part 15.3:
 *   - AMOUNT_MISMATCH:        same reference, different amount
 *   - BANK_ONLY:               guide's "Missing Transaction" - the bank
 *                              shows a transaction we have no record of.
 *                              The dangerous one: this is exactly the
 *                              "customer debited but merchant not updated"
 *                              scenario from Part 8, scenario 7 - it means
 *                              a webhook or state update may have been
 *                              lost, and money the customer paid may not
 *                              be reflected anywhere in our own system.
 *   - INTERNAL_ONLY:           we have a record the bank statement doesn't
 *                              show - could mean it's just not in this
 *                              settlement file's period yet, or a genuine
 *                              discrepancy worth investigating.
 *   - DUPLICATE_IN_BANK_FILE:  the same bank reference appears more than
 *                              once in the supplied statement - guide's
 *                              "Duplicate Transaction" category.
 */
export function reconcile(internal: InternalRecord[], bank: BankRecord[]): ReconciliationResult {
  const mismatches: Mismatch[] = [];
  let matchedCount = 0;

  const bankByReference = new Map<string, BankRecord[]>();
  for (const record of bank) {
    const existing = bankByReference.get(record.bankReference);
    if (existing) {
      existing.push(record);
    } else {
      bankByReference.set(record.bankReference, [record]);
    }
  }

  for (const [bankReference, records] of bankByReference) {
    if (records.length > 1) {
      mismatches.push({ type: 'DUPLICATE_IN_BANK_FILE', bankReference, bankAmountPaise: records[0]?.amountPaise });
    }
  }

  const internalByReference = new Map(internal.map((r) => [r.bankReference, r]));

  for (const internalRecord of internal) {
    const bankMatches = bankByReference.get(internalRecord.bankReference);
    if (!bankMatches || bankMatches.length === 0) {
      mismatches.push({
        type: 'INTERNAL_ONLY',
        paymentId: internalRecord.paymentId,
        bankReference: internalRecord.bankReference,
        internalAmountPaise: internalRecord.amountPaise,
      });
      continue;
    }

    const bankRecord = bankMatches[0]!;
    if (bankRecord.amountPaise !== internalRecord.amountPaise) {
      mismatches.push({
        type: 'AMOUNT_MISMATCH',
        paymentId: internalRecord.paymentId,
        bankReference: internalRecord.bankReference,
        internalAmountPaise: internalRecord.amountPaise,
        bankAmountPaise: bankRecord.amountPaise,
      });
      continue;
    }

    matchedCount += 1;
  }

  for (const bankReference of bankByReference.keys()) {
    if (!internalByReference.has(bankReference)) {
      const bankRecord = bankByReference.get(bankReference)![0]!;
      mismatches.push({ type: 'BANK_ONLY', bankReference, bankAmountPaise: bankRecord.amountPaise });
    }
  }

  return { matchedCount, mismatches };
}
