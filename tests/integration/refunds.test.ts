// Requires a live Postgres AND Redis - see README.md's "Running Locally".
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, resetRedis, createActiveMerchantWithApiKey } from './helpers.js';
import { getAccountBalance } from '../../src/modules/ledger/ledger.service.js';
import { NODAL_ACCOUNT } from '../../src/modules/ledger/ledger-math.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRedis();
});

async function createSuccessfulPayment(apiKey: string, orderId: string, amountPaise: number) {
  const res = await request(app)
    .post('/payments')
    .set('Authorization', `Bearer ${apiKey}`)
    .set('Idempotency-Key', `idem-${orderId}`)
    .send({ orderId, amountPaise, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });
  return res.body;
}

describe('POST /payments/:id/refund', () => {
  it('rejects a refund on a payment that never succeeded', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const failed = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-fail-then-refund')
      .send({ orderId: 'order_never_succeeded', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'x.fail@oksbi' });

    const res = await request(app)
      .post(`/payments/${failed.body.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-refund-attempt-1')
      .send({});

    expect(res.status).toBe(422);
  });

  it('a full refund (no amountPaise specified) moves the payment to REFUNDED and reverses the ledger', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const payment = await createSuccessfulPayment(apiKey, 'order_full_refund', 100000);

    const res = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-refund-full')
      .send({});

    expect(res.status).toBe(201);
    expect(res.body.amountPaise).toBe('100000');

    const statusRes = await request(app).get(`/payments/${payment.id}/status`).set('Authorization', `Bearer ${apiKey}`);
    expect(statusRes.body.status).toBe('REFUNDED');

    // Nodal account should net back to zero: +100000 on success, -100000 on refund.
    const nodalBalance = await getAccountBalance(NODAL_ACCOUNT);
    expect(nodalBalance).toBe(0n);
  });

  it('rejects a refund amount greater than the remaining refundable balance', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const payment = await createSuccessfulPayment(apiKey, 'order_over_refund', 50000);

    const res = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-over-refund')
      .send({ amountPaise: 999999 });

    expect(res.status).toBe(422);
  });

  it('two partial refunds that together equal the full amount end in REFUNDED, not stuck at PARTIALLY_REFUNDED', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const payment = await createSuccessfulPayment(apiKey, 'order_two_partials', 100000);

    const first = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-partial-1')
      .send({ amountPaise: 40000 });
    expect(first.status).toBe(201);

    const midStatus = await request(app).get(`/payments/${payment.id}/status`).set('Authorization', `Bearer ${apiKey}`);
    expect(midStatus.body.status).toBe('PARTIALLY_REFUNDED');

    const second = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-partial-2')
      .send({ amountPaise: 60000 });
    expect(second.status).toBe(201);

    const finalStatus = await request(app).get(`/payments/${payment.id}/status`).set('Authorization', `Bearer ${apiKey}`);
    expect(finalStatus.body.status).toBe('REFUNDED');

    const refunds = await request(app).get(`/payments/${payment.id}/refunds`).set('Authorization', `Bearer ${apiKey}`);
    expect(refunds.body.length).toBe(2);
  });

  it('never processes the same refund twice for the same idempotency key', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();
    const payment = await createSuccessfulPayment(apiKey, 'order_idem_refund', 100000);

    const first = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-refund-repeat')
      .send({ amountPaise: 100000 });
    const second = await request(app)
      .post(`/payments/${payment.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-refund-repeat')
      .send({ amountPaise: 100000 });

    expect(first.body.id).toBe(second.body.id);

    const refunds = await request(app).get(`/payments/${payment.id}/refunds`).set('Authorization', `Bearer ${apiKey}`);
    expect(refunds.body.length).toBe(1);
  });
});
