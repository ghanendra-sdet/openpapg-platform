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

function widePeriod() {
  const now = Date.now();
  return {
    periodStart: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
    periodEnd: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
  };
}

describe('POST /merchants/:id/reconciliation', () => {
  it('reports a full match when the bank statement agrees with internal records', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const payment = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-recon-1')
      .send({ orderId: 'order_recon_1', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...widePeriod(),
        bankRecords: [{ bankReference: payment.body.bankReference, amountPaise: 100000 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.matchedCount).toBe(1);
    expect(res.body.mismatchCount).toBe(0);
  });

  it('flags a BANK_ONLY mismatch when the bank statement shows a transaction we have no record of - the dangerous case', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const res = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...widePeriod(), bankRecords: [{ bankReference: 'UTR_WE_NEVER_SAW', amountPaise: 50000 }] });

    expect(res.status).toBe(201);
    expect(res.body.mismatchCount).toBe(1);

    const mismatches = await request(app)
      .get(`/merchants/${merchant.id}/reconciliation/${res.body.id}/mismatches`)
      .set('Authorization', `Bearer ${token}`);
    expect(mismatches.body[0].type).toBe('BANK_ONLY');
    expect(mismatches.body[0].status).toBe('OPEN');
  });

  it('flags AMOUNT_MISMATCH when the bank statement disagrees on amount', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const payment = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-recon-2')
      .send({ orderId: 'order_recon_2', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'priya@okhdfc' });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...widePeriod(), bankRecords: [{ bankReference: payment.body.bankReference, amountPaise: 95000 }] });

    const mismatches = await request(app)
      .get(`/merchants/${merchant.id}/reconciliation/${res.body.id}/mismatches`)
      .set('Authorization', `Bearer ${token}`);
    expect(mismatches.body[0].type).toBe('AMOUNT_MISMATCH');
  });

  it('flags INTERNAL_ONLY when we have a successful payment absent from the bank statement', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-recon-3')
      .send({ orderId: 'order_recon_3', amountPaise: 30000, currency: 'INR', method: 'upi', vpa: 'amit@okaxis' });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...widePeriod(), bankRecords: [] });

    const mismatches = await request(app)
      .get(`/merchants/${merchant.id}/reconciliation/${res.body.id}/mismatches`)
      .set('Authorization', `Bearer ${token}`);
    expect(mismatches.body[0].type).toBe('INTERNAL_ONLY');
  });

  it('POST .../mismatches/:id/resolve marks a mismatch RESOLVED', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const run = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...widePeriod(), bankRecords: [{ bankReference: 'UTR_UNKNOWN', amountPaise: 1000 }] });

    const mismatches = await request(app)
      .get(`/merchants/${merchant.id}/reconciliation/${run.body.id}/mismatches`)
      .set('Authorization', `Bearer ${token}`);
    const mismatchId = mismatches.body[0].id;

    const resolveRes = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation/mismatches/${mismatchId}/resolve`)
      .set('Authorization', `Bearer ${token}`);

    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.status).toBe('RESOLVED');
  });

  it('a merchant admin cannot run reconciliation - internal-only operation', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();
    const merchantUser = await import('../../src/db.js').then(({ prisma }) =>
      prisma.user.findFirstOrThrow({ where: { merchantId: merchant.id, role: 'MERCHANT_ADMIN' } }),
    );
    const { signAuthToken } = await import('../../src/lib/jwt.js');
    const token = signAuthToken({ userId: merchantUser.id, role: 'MERCHANT_ADMIN', merchantId: merchant.id });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/reconciliation`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...widePeriod(), bankRecords: [] });

    expect(res.status).toBe(403);
  });
});
