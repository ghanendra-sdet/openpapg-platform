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
    from: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
    to: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
  };
}

describe('GET /merchants/:id/reports/transactions', () => {
  it('returns JSON by default, filtered to the merchant and period', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-report-1')
      .send({ orderId: 'order_report_1', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });

    const res = await request(app)
      .get(`/merchants/${merchant.id}/reports/transactions`)
      .query(widePeriod())
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].orderId).toBe('order_report_1');
  });

  it('filters by status', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-report-2')
      .send({ orderId: 'order_report_2', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'x.fail@oksbi' });

    const res = await request(app)
      .get(`/merchants/${merchant.id}/reports/transactions`)
      .query({ ...widePeriod(), status: 'FAILED' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].status).toBe('FAILED');
  });

  it('returns CSV when format=csv is requested', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-report-3')
      .send({ orderId: 'order_report_3', amountPaise: 12345, currency: 'INR', method: 'upi', vpa: 'priya@okhdfc' });

    const res = await request(app)
      .get(`/merchants/${merchant.id}/reports/transactions`)
      .query({ ...widePeriod(), format: 'csv' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('order_report_3');
    expect(res.text).toContain('12345');
  });

  it('403s a merchant user attempting to view a different merchant\'s report', async () => {
    const merchantA = await createActiveMerchantWithApiKey();
    const merchantB = await createActiveMerchantWithApiKey();
    const bUser = await import('../../src/db.js').then(({ prisma }) =>
      prisma.user.findFirstOrThrow({ where: { merchantId: merchantB.merchant.id, role: 'MERCHANT_ADMIN' } }),
    );
    const { signAuthToken } = await import('../../src/lib/jwt.js');
    const bToken = signAuthToken({ userId: bUser.id, role: 'MERCHANT_ADMIN', merchantId: merchantB.merchant.id });

    const res = await request(app)
      .get(`/merchants/${merchantA.merchant.id}/reports/transactions`)
      .query(widePeriod())
      .set('Authorization', `Bearer ${bToken}`);

    expect(res.status).toBe(403);
  });
});

describe('GET /merchants/:id/reports/summary', () => {
  it('computes correct counts and success rate across a mixed batch', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-summary-1')
      .send({ orderId: 'o1', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'a@okicici' });
    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-summary-2')
      .send({ orderId: 'o2', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'b.fail@okicici' });

    const res = await request(app)
      .get(`/merchants/${merchant.id}/reports/summary`)
      .query(widePeriod())
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.totalCount).toBe(2);
    expect(res.body.successCount).toBe(1);
    expect(res.body.successRate).toBe(50);
    expect(res.body.grossSuccessAmountPaise).toBe('100000');
    expect(res.body.countsByStatus.SUCCESS).toBe(1);
    expect(res.body.countsByStatus.FAILED).toBe(1);
  });

  it('handles an empty period without dividing by zero', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const res = await request(app)
      .get(`/merchants/${merchant.id}/reports/summary`)
      .query(widePeriod())
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.totalCount).toBe(0);
    expect(res.body.successRate).toBe(0);
  });
});
