import { prisma } from '../../db.js';
import { NotFoundError } from '../../lib/errors.js';
import { reconcile, type InternalRecord, type BankRecord } from './reconciliation-math.js';
import type { RunReconciliationInput } from './reconciliation.schema.js';

/**
 * Runs a reconciliation for one merchant/period against a supplied
 * (simulated) bank statement - see guide Part 15. Every internal payment
 * that reached a bank in this period (SUCCESS, PARTIALLY_REFUNDED, or
 * REFUNDED - all three genuinely had a bank interaction, so all three are
 * reconcilable) is compared against the statement.
 */
export async function runReconciliation(merchantId: string, input: RunReconciliationInput) {
  const merchant = await prisma.merchant.findUnique({ where: { id: merchantId } });
  if (!merchant) {
    throw new NotFoundError(`Merchant ${merchantId} not found.`);
  }

  const periodStart = new Date(input.periodStart);
  const periodEnd = new Date(input.periodEnd);

  const payments = await prisma.payment.findMany({
    where: {
      merchantId,
      status: { in: ['SUCCESS', 'PARTIALLY_REFUNDED', 'REFUNDED'] },
      bankReference: { not: null },
      createdAt: { gte: periodStart, lt: periodEnd },
    },
  });

  const internalRecords: InternalRecord[] = payments.map((p) => ({
    paymentId: p.id,
    bankReference: p.bankReference!,
    amountPaise: p.amountPaise,
  }));

  const bankRecords: BankRecord[] = input.bankRecords.map((r) => ({
    bankReference: r.bankReference,
    amountPaise: BigInt(r.amountPaise),
  }));

  const result = reconcile(internalRecords, bankRecords);

  const run = await prisma.$transaction(async (tx) => {
    const created = await tx.reconciliationRun.create({
      data: {
        merchantId,
        periodStart,
        periodEnd,
        totalInternal: internalRecords.length,
        totalBank: bankRecords.length,
        matchedCount: result.matchedCount,
        mismatchCount: result.mismatches.length,
      },
    });

    if (result.mismatches.length > 0) {
      await tx.reconciliationMismatch.createMany({
        data: result.mismatches.map((m) => ({
          runId: created.id,
          type: m.type,
          paymentId: m.paymentId ?? null,
          bankReference: m.bankReference ?? null,
          internalAmountPaise: m.internalAmountPaise ?? null,
          bankAmountPaise: m.bankAmountPaise ?? null,
        })),
      });
    }

    return created;
  });

  return run;
}

export async function getReconciliationRun(runId: string, merchantId: string) {
  const run = await prisma.reconciliationRun.findUnique({ where: { id: runId } });
  if (!run || run.merchantId !== merchantId) {
    throw new NotFoundError(`Reconciliation run ${runId} not found for this merchant.`);
  }
  return run;
}

export async function listReconciliationRuns(merchantId: string) {
  return prisma.reconciliationRun.findMany({ where: { merchantId }, orderBy: { createdAt: 'desc' } });
}

export async function listMismatches(runId: string, merchantId: string) {
  await getReconciliationRun(runId, merchantId); // 404s if the run doesn't belong to this merchant
  return prisma.reconciliationMismatch.findMany({ where: { runId }, orderBy: { createdAt: 'asc' } });
}

export async function resolveMismatch(mismatchId: string) {
  const mismatch = await prisma.reconciliationMismatch.findUnique({ where: { id: mismatchId } });
  if (!mismatch) {
    throw new NotFoundError(`Mismatch ${mismatchId} not found.`);
  }
  return prisma.reconciliationMismatch.update({ where: { id: mismatchId }, data: { status: 'RESOLVED' } });
}
