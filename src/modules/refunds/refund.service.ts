import { prisma } from '../../db.js';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { isRefundable, type PaymentStatus } from '../payments/payment-state.js';
import { transitionPayment } from '../payments/payment-processing.service.js';
import { recordRefund } from '../ledger/ledger.service.js';
import { dispatchWebhook } from '../webhooks/webhook.service.js';
import { computeRemainingRefundable, decideRefundOutcome } from './refund-math.js';
import type { InitiateRefundInput } from './refund.schema.js';

/**
 * Full or partial refund of a SUCCESS or PARTIALLY_REFUNDED payment - see
 * guide Part 4.3/7.6. Simulated bank behaviour note: unlike payment
 * authorization (which can realistically fail), a refund of money the PA
 * is already holding essentially always succeeds in this simulation - real
 * refund failure modes (e.g. the original account being closed) exist but
 * are out of this phase's scope.
 */
export async function initiateRefund(paymentId: string, merchantId: string, input: InitiateRefundInput) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.merchantId !== merchantId) {
    throw new NotFoundError(`Payment ${paymentId} not found for this merchant.`);
  }

  if (!isRefundable(payment.status as PaymentStatus)) {
    throw new ValidationError(`Payment ${paymentId} cannot be refunded from status ${payment.status}.`);
  }

  const alreadyRefunded = await prisma.refund.aggregate({
    where: { paymentId, status: 'SUCCESS' },
    _sum: { amountPaise: true },
  });
  const remaining = computeRemainingRefundable(payment.amountPaise, alreadyRefunded._sum.amountPaise ?? 0n);
  const requested = input.amountPaise !== undefined ? BigInt(input.amountPaise) : remaining;

  if (requested <= 0n) {
    throw new ValidationError('Refund amount must be greater than zero.');
  }
  if (requested > remaining) {
    throw new ValidationError(
      `Refund amount (${requested}) exceeds the remaining refundable balance (${remaining}).`,
    );
  }

  const decision = decideRefundOutcome(payment.status as PaymentStatus, remaining, requested);

  const refund = await prisma.refund.create({
    data: { paymentId, amountPaise: requested, status: 'SUCCESS' },
  });

  await recordRefund(paymentId, merchantId, requested);

  if (decision.newStatus) {
    await transitionPayment(paymentId, payment.status as PaymentStatus, decision.newStatus, 'refund');
  }

  await dispatchWebhook(merchantId, paymentId, 'refund.success', {
    refundId: refund.id,
    paymentId,
    amountPaise: requested.toString(),
    remainingRefundablePaise: decision.newRemainingAfterRefund.toString(),
  });

  return refund;
}

export async function listRefunds(paymentId: string, merchantId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.merchantId !== merchantId) {
    throw new NotFoundError(`Payment ${paymentId} not found for this merchant.`);
  }
  return prisma.refund.findMany({ where: { paymentId }, orderBy: { createdAt: 'desc' } });
}
