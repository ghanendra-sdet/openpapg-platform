import { randomBytes, createHmac } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { NotFoundError } from '../../lib/errors.js';

const WEBHOOK_TIMEOUT_MS = 5000;

export function signPayload(secret: string, payloadJson: string): string {
  return createHmac('sha256', secret).update(payloadJson).digest('hex');
}

/**
 * Sets (or replaces) the single webhook destination for a merchant - see
 * guide Part 7.7. Unlike an API key (which authenticates the merchant TO
 * us and is never shown again), a webhook secret authenticates US to the
 * merchant, so it's fine - expected, even - for them to be able to view it
 * again to (re)configure their own signature verification.
 */
export async function setWebhookConfig(merchantId: string, url: string) {
  const secret = randomBytes(24).toString('hex');
  return prisma.merchantWebhookConfig.upsert({
    where: { merchantId },
    update: { url, secret },
    create: { merchantId, url, secret },
  });
}

export async function getWebhookConfig(merchantId: string) {
  const config = await prisma.merchantWebhookConfig.findUnique({ where: { merchantId } });
  if (!config) {
    throw new NotFoundError(`No webhook configured for merchant ${merchantId}.`);
  }
  return config;
}

/**
 * Best-effort delivery: signs the payload and POSTs it. Failure here must
 * NEVER fail or roll back the payment itself (guide Part 7.7/8) - a
 * merchant's webhook endpoint being down is their problem to notice and
 * fix, not a reason to lose track of a payment that genuinely succeeded.
 * Every attempt (successful or not) is recorded permanently so nothing is
 * silently lost (Part 7.7's QA scenario).
 *
 * Scope note: this implementation makes exactly one delivery attempt, not
 * a full retry-with-backoff queue - see redeliverWebhook() below for the
 * manual recovery path this repo provides instead. A production system
 * would automate retries via a durable queue (Part 9.6); building that
 * queue infrastructure is out of scope for this phase.
 */
export async function dispatchWebhook(
  merchantId: string,
  paymentId: string,
  event: string,
  payload: Prisma.InputJsonValue,
): Promise<void> {
  const config = await prisma.merchantWebhookConfig.findUnique({ where: { merchantId } });
  if (!config) {
    return; // merchant hasn't configured a webhook destination - nothing to deliver
  }

  const payloadJson = JSON.stringify(payload);
  const signature = signPayload(config.secret, payloadJson);

  let httpStatus: number | undefined;
  let status: 'DELIVERED' | 'FAILED' = 'FAILED';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
    try {
      const res = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-OpenPAPG-Event': event,
          'X-OpenPAPG-Signature': signature,
        },
        body: payloadJson,
        signal: controller.signal,
      });
      httpStatus = res.status;
      status = res.status >= 200 && res.status < 300 ? 'DELIVERED' : 'FAILED';
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    status = 'FAILED'; // network error, timeout, DNS failure, etc.
  }

  await prisma.webhookDelivery.create({
    data: {
      merchantId,
      paymentId,
      event,
      payload,
      status,
      httpStatus,
      attempt: 1,
    },
  });
}

/** Manual redelivery of a previously failed attempt (see scope note above). */
export async function redeliverWebhook(deliveryId: string) {
  const original = await prisma.webhookDelivery.findUnique({ where: { id: deliveryId } });
  if (!original) {
    throw new NotFoundError(`Webhook delivery ${deliveryId} not found.`);
  }

  const config = await prisma.merchantWebhookConfig.findUnique({ where: { merchantId: original.merchantId } });
  if (!config) {
    throw new NotFoundError(`No webhook configured for merchant ${original.merchantId}.`);
  }

  const payloadJson = JSON.stringify(original.payload);
  const signature = signPayload(config.secret, payloadJson);

  let httpStatus: number | undefined;
  let status: 'DELIVERED' | 'FAILED' = 'FAILED';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
    try {
      const res = await fetch(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-OpenPAPG-Event': original.event,
          'X-OpenPAPG-Signature': signature,
        },
        body: payloadJson,
        signal: controller.signal,
      });
      httpStatus = res.status;
      status = res.status >= 200 && res.status < 300 ? 'DELIVERED' : 'FAILED';
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    status = 'FAILED';
  }

  return prisma.webhookDelivery.create({
    data: {
      merchantId: original.merchantId,
      paymentId: original.paymentId,
      event: original.event,
      payload: original.payload as Prisma.InputJsonValue,
      status,
      httpStatus,
      attempt: original.attempt + 1,
    },
  });
}
