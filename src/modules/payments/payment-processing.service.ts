import { prisma } from '../../db.js';
import { NotFoundError, InvalidTransitionError } from '../../lib/errors.js';
import { isValidPaymentTransition, type PaymentStatus } from './payment-state.js';
import { simulateUpiAuthorization, type AdapterResult } from './adapters/upi.adapter.js';
import { simulateGenericAuthorization } from './adapters/generic.adapter.js';
import { dispatchWebhook } from '../webhooks/webhook.service.js';
import { recordPaymentSuccess } from '../ledger/ledger.service.js';

/**
 * Drives a payment from INITIATED through PROCESSING to a terminal (or
 * PENDING) state, via a simulated bank adapter - see guide Part 4/5.
 *
 * Scope simplification, stated honestly: in a real system the bank's
 * response arrives asynchronously, sometimes much later, which is exactly
 * why Part 4 spends so much time on PENDING/timeout/webhook handling. This
 * implementation resolves synchronously within one function call, since
 * there is no real bank to actually wait on - but it still produces every
 * one of those same terminal states (including PENDING, via the magic
 * "timeout"/"pending" VPAs) so the rest of the system, and its tests,
 * exercise the real state machine rather than a shortcut around it.
 */
export async function processPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new NotFoundError(`Payment ${paymentId} not found.`);
  }
  if (payment.status !== 'INITIATED') {
    throw new InvalidTransitionError(
      `Payment ${paymentId} cannot be processed from status ${payment.status} - only INITIATED payments can be processed.`,
    );
  }

  await transitionPayment(paymentId, 'INITIATED', 'PROCESSING', 'processor');

  const result: AdapterResult =
    payment.method === 'upi' && payment.vpa
      ? simulateUpiAuthorization(payment.vpa)
      : simulateGenericAuthorization(payment.amountPaise);

  await transitionPayment(paymentId, 'PROCESSING', result.outcome, 'processor', result);

  // Ledger entries are written exactly once, only on a genuine SUCCESS -
  // guide Part 21/5: no money moved for FAILED or PENDING, so no ledger
  // entry should exist for them either. If PENDING later resolves to
  // SUCCESS (a real bank's delayed confirmation - Part 4.3), that
  // resolution path is responsible for calling this exactly once too; see
  // Phase 6+ for where a PENDING payment gets its outcome finalized.
  if (result.outcome === 'SUCCESS') {
    await recordPaymentSuccess(paymentId, payment.merchantId, payment.amountPaise);
  }

  const updated = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });

  await dispatchWebhook(payment.merchantId, paymentId, `payment.${result.outcome.toLowerCase()}`, {
    id: updated.id,
    orderId: updated.orderId,
    status: updated.status,
    amountPaise: updated.amountPaise.toString(),
    currency: updated.currency,
    method: updated.method,
    reason: result.reason ?? null,
    bankReference: result.bankReference ?? null,
  });

  return updated;
}

/**
 * Exported for reuse by modules/refunds (Phase 6) - refunds need the exact
 * same "validate the transition, update status, write the audit event"
 * logic the processor uses, not a parallel reimplementation of it.
 */
export async function transitionPayment(
  paymentId: string,
  from: PaymentStatus,
  to: PaymentStatus,
  source: string,
  result?: AdapterResult,
) {
  if (!isValidPaymentTransition(from, to)) {
    throw new InvalidTransitionError(`Cannot transition payment ${paymentId} from ${from} to ${to}.`);
  }

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: to,
        bankReference: result?.bankReference ?? undefined,
        failureReason: to === 'FAILED' ? (result?.reason ?? null) : undefined,
      },
    }),
    prisma.paymentEvent.create({
      data: { paymentId, fromStatus: from, toStatus: to, source },
    }),
  ]);
}
