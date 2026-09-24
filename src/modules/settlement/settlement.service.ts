import { prisma } from '../../db.js';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { calculateSettlement, type SettleablePayment } from './settlement-math.js';
import { recordEntries } from '../ledger/ledger.service.js';
import { entriesForSettlement } from '../ledger/ledger-math.js';

/**
 * Runs a settlement batch for one merchant over [periodStart, periodEnd) -
 * guide Part 16/20 Phase 7. Only payments not already claimed by a prior
 * settlement are eligible (Payment.settlementId IS NULL), so re-running
 * this for an overlapping period can never double-pay a merchant for the
 * same transaction.
 */
export async function runSettlement(merchantId: string, periodStart: Date, periodEnd: Date) {
  const merchant = await prisma.merchant.findUnique({ where: { id: merchantId } });
  if (!merchant) {
    throw new NotFoundError(`Merchant ${merchantId} not found.`);
  }
  if (periodEnd <= periodStart) {
    throw new ValidationError('periodEnd must be after periodStart.');
  }

  const eligiblePayments = await prisma.payment.findMany({
    where: {
      merchantId,
      status: { in: ['SUCCESS', 'PARTIALLY_REFUNDED'] },
      settlementId: null,
      createdAt: { gte: periodStart, lt: periodEnd },
    },
    include: { refunds: { where: { status: 'SUCCESS' } } },
  });

  if (eligiblePayments.length === 0) {
    throw new ValidationError('No eligible payments found for this merchant in the given period.');
  }

  const settleable: SettleablePayment[] = eligiblePayments.map((p) => ({
    amountPaise: p.amountPaise,
    refundedPaise: p.refunds.reduce((sum, r) => sum + r.amountPaise, 0n),
  }));

  const calc = calculateSettlement(settleable, merchant.feeBasisPoints);

  const settlement = await prisma.$transaction(async (tx) => {
    const created = await tx.settlement.create({
      data: {
        merchantId,
        periodStart,
        periodEnd,
        grossAmountPaise: calc.grossAmountPaise,
        refundedAmountPaise: calc.refundedAmountPaise,
        feeAmountPaise: calc.feeAmountPaise,
        netAmountPaise: calc.netAmountPaise,
        status: 'COMPLETED',
      },
    });

    await tx.payment.updateMany({
      where: { id: { in: eligiblePayments.map((p) => p.id) } },
      data: { settlementId: created.id },
    });

    return created;
  });

  await recordEntries(
    null,
    entriesForSettlement(merchantId, calc.clearedLiabilityPaise, calc.feeAmountPaise),
  );

  return settlement;
}

export async function getSettlementById(settlementId: string, merchantId: string) {
  const settlement = await prisma.settlement.findUnique({ where: { id: settlementId } });
  if (!settlement || settlement.merchantId !== merchantId) {
    throw new NotFoundError(`Settlement ${settlementId} not found for this merchant.`);
  }
  return settlement;
}

export async function listSettlements(merchantId: string) {
  return prisma.settlement.findMany({ where: { merchantId }, orderBy: { createdAt: 'desc' } });
}
