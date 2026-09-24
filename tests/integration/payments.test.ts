// Requires a live Postgres AND Redis - see README.md's "Running Locally".
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, resetRedis, createActiveMerchantWithApiKey, createOpsAdmin } from './helpers.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRedis();
});

const validUpiPayment = {
  orderId: 'order_test_1',
  amountPaise: 250000,
  currency: 'INR',
  method: 'upi',
  vpa: 'rahul@oksbi',
};

describe('POST /payments (auth & validation)', () => {
  it('rejects a request with no API key', async () => {
    const res = await request(app).post('/payments').send(validUpiPayment);
    expect(res.status).toBe(401);
  });

  it('rejects a request missing the Idempotency-Key header', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .send(validUpiPayment);
    expect(res.status).toBe(422);
  });

  it('rejects a negative amount', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-1')
      .send({ ...validUpiPayment, amountPaise: -100 });
    expect(res.status).toBe(422);
  });

  it('rejects a UPI payment with no vpa', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-2')
      .send({ orderId: 'o1', amountPaise: 1000, currency: 'INR', method: 'upi' });
    expect(res.status).toBe(422);
  });

  it('blocks payment initiation for a merchant that is not yet ACTIVE - the core Part 7.1 QA scenario', async () => {
    const { token } = await createOpsAdmin(); // unused directly, just confirms ops exist in this test run
    void token;
    const pendingMerchant = await import('../../src/db.js').then(({ prisma }) =>
      prisma.merchant.create({ data: { name: 'Not Active Yet', panNumber: 'PEND12345X' } }),
    );
    const { generateApiKey } = await import('../../src/lib/apikey.js');
    const { plaintext, prefix, hash } = generateApiKey();
    await import('../../src/db.js').then(({ prisma }) =>
      prisma.merchantApiKey.create({ data: { merchantId: pendingMerchant.id, keyPrefix: prefix, keyHash: hash } }),
    );

    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${plaintext}`)
      .set('Idempotency-Key', 'idem-pending-merchant')
      .send(validUpiPayment);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });
});

describe('POST /payments (happy path + idempotency)', () => {
  it('resolves a default (non-magic) VPA to SUCCESS synchronously, with a bank reference', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-happy-1')
      .send(validUpiPayment);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('SUCCESS');
    expect(res.body.bankReference).toBeTruthy();
    expect(res.body.amountPaise).toBe('250000'); // BigInt serializes as a string - see lib/json-bigint.ts
  });

  it('resolves a "fail" magic VPA to FAILED, with a reason', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-magic-fail')
      .send({ ...validUpiPayment, vpa: 'rahul.fail@oksbi' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('FAILED');
    expect(res.body.failureReason).toBeTruthy();
  });

  it('resolves a "pending" magic VPA to PENDING, not a terminal state', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-magic-pending')
      .send({ ...validUpiPayment, vpa: 'rahul.pending@oksbi' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
  });

  it('resolves a non-UPI method (card) to SUCCESS via the generic adapter', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-card')
      .send({ orderId: 'order_card_1', amountPaise: 50000, currency: 'INR', method: 'card' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('SUCCESS');
  });

  it('never creates two payments for the same idempotency key - the single most important test in this repo', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    const first = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-repeat')
      .send(validUpiPayment);

    const second = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-repeat')
      .send(validUpiPayment);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.id).toBe(first.body.id);

    const { prisma } = await import('../../src/db.js');
    const count = await prisma.payment.count({ where: { orderId: validUpiPayment.orderId } });
    expect(count).toBe(1);
  });

  it('creates a genuinely separate payment for a different idempotency key', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    const first = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-a')
      .send(validUpiPayment);
    const second = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-b')
      .send(validUpiPayment);

    expect(first.body.id).not.toBe(second.body.id);
  });
});

describe('GET /payments/:id', () => {
  it('returns 403 when the payment belongs to a different merchant', async () => {
    const merchantA = await createActiveMerchantWithApiKey();
    const merchantB = await createActiveMerchantWithApiKey();

    const created = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${merchantA.apiKey}`)
      .set('Idempotency-Key', 'idem-cross-merchant')
      .send(validUpiPayment);

    const res = await request(app)
      .get(`/payments/${created.body.id}`)
      .set('Authorization', `Bearer ${merchantB.apiKey}`);

    expect(res.status).toBe(403);
  });

  it('GET /payments/:id/status returns just id and status', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const created = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-status-check')
      .send(validUpiPayment);

    const res = await request(app)
      .get(`/payments/${created.body.id}/status`)
      .set('Authorization', `Bearer ${apiKey}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: created.body.id, status: 'SUCCESS' });
  });
});

describe('Webhook dispatch on payment resolution', () => {
  it('records a webhook delivery attempt when a webhook is configured', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();
    await request(app)
      .put(`/merchants/${merchant.id}/webhook`)
      .set('Authorization', `Bearer ${token}`)
      .send({ url: 'https://example.invalid/webhook' }); // .invalid TLD guarantees a network failure - still a real delivery attempt

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-webhook-1')
      .send(validUpiPayment);

    const { prisma } = await import('../../src/db.js');
    const deliveries = await prisma.webhookDelivery.findMany({ where: { merchantId: merchant.id } });
    expect(deliveries.length).toBe(1);
    expect(deliveries[0]?.event).toBe('payment.success');
    // example.invalid can never resolve, so this proves failure is recorded, not swallowed
    expect(deliveries[0]?.status).toBe('FAILED');
  });

  it('does not fail payment initiation when no webhook is configured', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-no-webhook')
      .send(validUpiPayment);

    expect(res.status).toBe(201);
  });
});
