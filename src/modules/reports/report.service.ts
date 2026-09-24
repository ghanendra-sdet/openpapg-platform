import { prisma } from '../../db.js';
import { NotFoundError } from '../../lib/errors.js';
import { toCsv } from './csv.js';
import type { TransactionReportQuery, SummaryReportQuery } from './report.schema.js';

const TRANSACTION_CSV_COLUMNS = ['id', 'orderId', 'status', 'method', 'amountPaise', 'bankReference', 'createdAt'];

/**
 * Guide Part 7.13: date-range filtering, optional status filter, and
 * export as CSV or JSON. Merchant-scoped - see the route layer's
 * canAccessMerchant check for who's allowed to pull this.
 */
export async function getTransactionReport(merchantId: string, query: TransactionReportQuery) {
  const merchant = await prisma.merchant.findUnique({ where: { id: merchantId } });
  if (!merchant) {
    throw new NotFoundError(`Merchant ${merchantId} not found.`);
  }

  const payments = await prisma.payment.findMany({
    where: {
      merchantId,
      createdAt: { gte: new Date(query.from), lt: new Date(query.to) },
      ...(query.status ? { status: query.status } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });

  if (query.format === 'csv') {
    const rows = payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      status: p.status,
      method: p.method,
      amountPaise: p.amountPaise.toString(),
      bankReference: p.bankReference ?? '',
      createdAt: p.createdAt.toISOString(),
    }));
    return { format: 'csv' as const, body: toCsv(rows, TRANSACTION_CSV_COLUMNS) };
  }

  return { format: 'json' as const, body: payments };
}

/**
 * A single at-a-glance summary - the numbers a merchant or internal ops
 * dashboard would show first (guide Part 7.13/17's "what to monitor").
 */
export async function getSummaryReport(merchantId: string, query: SummaryReportQuery) {
  const merchant = await prisma.merchant.findUnique({ where: { id: merchantId } });
  if (!merchant) {
    throw new NotFoundError(`Merchant ${merchantId} not found.`);
  }

  const from = new Date(query.from);
  const to = new Date(query.to);

  const payments = await prisma.payment.findMany({
    where: { merchantId, createdAt: { gte: from, lt: to } },
    select: { status: true, amountPaise: true },
  });

  const counts: Record<string, number> = {};
  let successGrossPaise = 0n;

  for (const payment of payments) {
    counts[payment.status] = (counts[payment.status] ?? 0) + 1;
    if (payment.status === 'SUCCESS' || payment.status === 'PARTIALLY_REFUNDED' || payment.status === 'REFUNDED') {
      successGrossPaise += payment.amountPaise;
    }
  }

  const totalCount = payments.length;
  const successCount = (counts.SUCCESS ?? 0) + (counts.PARTIALLY_REFUNDED ?? 0) + (counts.REFUNDED ?? 0);
  const successRate = totalCount === 0 ? 0 : Math.round((successCount / totalCount) * 10000) / 100; // percentage, 2 dp

  return {
    periodStart: from.toISOString(),
    periodEnd: to.toISOString(),
    totalCount,
    successCount,
    successRate,
    grossSuccessAmountPaise: successGrossPaise.toString(),
    countsByStatus: counts,
  };
}
