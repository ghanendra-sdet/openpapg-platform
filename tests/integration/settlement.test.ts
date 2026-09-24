// Requires a live Postgres AND Redis - see README.md's "Running Locally".
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, resetRedis, createActiveMerchantWithApiKey, createOpsAdmin } from './helpers.js';
import { getAccountBalance, getMerchantPayableBalance, getPaRevenueBalance } from '../../src/modules/ledger/ledger.service.js';
import { NODAL_ACCOUNT } from '../../src/modules/ledger/ledger-math.js';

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

describe('POST /merchants/:id/settlements', () => {
  it('rejects a settlement run with no eligible payments', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const res = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());

    expect(res.status).toBe(422);
  });

  it('settles a single successful payment, clearing the merchant payable and paying out net-of-fee', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-settle-1')
      .send({ orderId: 'order_settle_1', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());

    expect(res.status).toBe(201);
    expect(res.body.grossAmountPaise).toBe('100000');
    expect(res.body.feeAmountPaise).toBe('2000'); // default 200 bps = 2%
    expect(res.body.netAmountPaise).toBe('98000');

    const merchantBalance = await getMerchantPayableBalance(merchant.id);
    expect(merchantBalance).toBe(0n); // fully cleared

    const nodalBalance = await getAccountBalance(NODAL_ACCOUNT);
    expect(nodalBalance).toBe(0n); // 100000 in, 98000 + 2000 out = fully drained

    const revenue = await getPaRevenueBalance();
    expect(revenue).toBe(-2000n); // see ledger-math.ts's CREDIT-only sign convention note
  });

  it('never settles the same payment twice, even if the settlement endpoint is called again for an overlapping period', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-settle-2')
      .send({ orderId: 'order_settle_2', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'priya@okhdfc' });

    const first = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());
    expect(first.status).toBe(201);

    // Same period again - the payment is now claimed, so there's nothing left to settle.
    const second = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());
    expect(second.status).toBe(422);
  });

  it('a merchant admin (not OPS_ADMIN) cannot trigger a settlement run', async () => {
    const { merchant } = await createActiveMerchantWithApiKey();

    const merchantUser = await import('../../src/db.js').then(({ prisma }) =>
      prisma.user.findFirstOrThrow({ where: { merchantId: merchant.id, role: 'MERCHANT_ADMIN' } }),
    );
    const { signAuthToken } = await import('../../src/lib/jwt.js');
    const token = signAuthToken({ userId: merchantUser.id, role: 'MERCHANT_ADMIN', merchantId: merchant.id });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());

    expect(res.status).toBe(403);
  });

  it('nets out a partial refund before settling', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();
    const { token } = await createOpsAdmin();

    const payment = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-settle-refund-1')
      .send({ orderId: 'order_settle_refund', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'amit@okaxis' });

    await request(app)
      .post(`/payments/${payment.body.id}/refund`)
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-settle-refund-2')
      .send({ amountPaise: 30000 });

    const res = await request(app)
      .post(`/merchants/${merchant.id}/settlements`)
      .set('Authorization', `Bearer ${token}`)
      .send(widePeriod());

    expect(res.status).toBe(201);
    expect(res.body.grossAmountPaise).toBe('100000');
    expect(res.body.refundedAmountPaise).toBe('30000');
    // fee still calculated on the original 100000 gross (documented design choice)
    expect(res.body.feeAmountPaise).toBe('2000');
    // net = (100000 - 30000) - 2000
    expect(res.body.netAmountPaise).toBe('68000');
  });
});
