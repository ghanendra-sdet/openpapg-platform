import { prisma } from '../../db.js';
import { getMerchantById } from '../merchants/merchant.service.js';
import { canAcceptPayments } from '../merchants/activation-rules.js';
import { InvalidTransitionError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { processPayment } from './payment-processing.service.js';
import type { InitiatePaymentInput } from './payment.schema.js';

/**
 * Creates a payment (INITIATED) and, as of Phase 4, immediately drives it
 * through the simulated bank adapter to its resolved state - see
 * payment-processing.service.ts for why this is synchronous here even
 * though a real bank round-trip is asynchronous.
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

  const created = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        orderId: input.orderId,
        merchantId,
        amountPaise: BigInt(input.amountPaise),
        currency: input.currency,
        method: input.method,
        vpa: input.method === 'upi' ? input.vpa : null,
        status: 'INITIATED',
      },
    });

    await tx.paymentEvent.create({
      data: {
        paymentId: payment.id,
        fromStatus: 'CREATED',
        toStatus: 'INITIATED',
        source: 'api',
      },
    });

    return payment;
  });

  return processPayment(created.id);
}

export async function getPaymentById(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new NotFoundError(`Payment ${paymentId} not found.`);
  }
  return payment;
}
