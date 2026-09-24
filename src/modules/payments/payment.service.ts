import { prisma } from '../../db.js';
import { getMerchantById } from '../merchants/merchant.service.js';
import { canAcceptPayments } from '../merchants/activation-rules.js';
import { InvalidTransitionError, NotFoundError, ValidationError } from '../../lib/errors.js';
import type { InitiatePaymentInput } from './payment.schema.js';

/**
 * Phase 3: create a payment record and its first state-transition event.
 * Deliberately stops at INITIATED - actually talking to a (simulated) bank
 * and moving the payment toward a terminal state is Phase 4's job. This
 * split mirrors the guide's own Part 20 roadmap description of Phase 3 as
 * "the API contract layer... before full processing logic exists".
 */
export async function initiatePayment(merchantId: string, input: InitiatePaymentInput) {
  const merchant = await getMerchantById(merchantId);

  if (!canAcceptPayments(merchant)) {
    throw new InvalidTransitionError(
      `Merchant ${merchantId} cannot accept payments while status is ${merchant.status}. It must be ACTIVE.`,
    );
  }

  if (input.method === 'upi' && !input.vpa) {
    throw new ValidationError('vpa is required when method is "upi".');
  }

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        orderId: input.orderId,
        merchantId,
        amountPaise: BigInt(input.amountPaise),
        currency: input.currency,
        method: input.method,
        status: 'INITIATED',
      },
    });

    await tx.paymentEvent.create({
      data: {
        paymentId: created.id,
        fromStatus: 'CREATED',
        toStatus: 'INITIATED',
        source: 'api',
      },
    });

    return created;
  });

  return payment;
}

export async function getPaymentById(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new NotFoundError(`Payment ${paymentId} not found.`);
  }
  return payment;
}
