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
  it('creates a payment in INITIATED status', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-happy-1')
      .send(validUpiPayment);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('INITIATED');
    expect(res.body.amountPaise).toBe('250000'); // BigInt serializes as a string - see lib/json-bigint.ts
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
    expect(res.body).toEqual({ id: created.body.id, status: 'INITIATED' });
  });
});
