// Requires a live Postgres AND Redis - see README.md's "Running Locally".
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, resetRedis, createActiveMerchantWithApiKey } from './helpers.js';
import { getAccountBalance, getMerchantPayableBalance, verifyGlobalLedgerBalance } from '../../src/modules/ledger/ledger.service.js';
import { NODAL_ACCOUNT } from '../../src/modules/ledger/ledger-math.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRedis();
});

describe('Ledger entries on payment resolution', () => {
  it('records matching ledger entries when a payment succeeds', async () => {
    const { merchant, apiKey } = await createActiveMerchantWithApiKey();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-ledger-success')
      .send({ orderId: 'order_ledger_1', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });

    const nodalBalance = await getAccountBalance(NODAL_ACCOUNT);
    const merchantBalance = await getMerchantPayableBalance(merchant.id);

    expect(nodalBalance).toBe(100000n);
    expect(merchantBalance).toBe(-100000n); // liability - see ledger-math.ts's convention note
  });

  it('records NO ledger entries when a payment fails - no money moved', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-ledger-fail')
      .send({ orderId: 'order_ledger_2', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'rahul.fail@oksbi' });

    const { prisma } = await import('../../src/db.js');
    const entries = await prisma.ledgerEntry.findMany();
    expect(entries.length).toBe(0);
  });

  it('records NO ledger entries when a payment is left PENDING', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-ledger-pending')
      .send({ orderId: 'order_ledger_3', amountPaise: 100000, currency: 'INR', method: 'upi', vpa: 'rahul.pending@oksbi' });

    const { prisma } = await import('../../src/db.js');
    const entries = await prisma.ledgerEntry.findMany();
    expect(entries.length).toBe(0);
  });

  it('keeps the global ledger balanced across many payments to different merchants', async () => {
    const merchantA = await createActiveMerchantWithApiKey();
    const merchantB = await createActiveMerchantWithApiKey();

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${merchantA.apiKey}`)
      .set('Idempotency-Key', 'idem-multi-1')
      .send({ orderId: 'o1', amountPaise: 75000, currency: 'INR', method: 'upi', vpa: 'a@okicici' });

    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${merchantB.apiKey}`)
      .set('Idempotency-Key', 'idem-multi-2')
      .send({ orderId: 'o2', amountPaise: 25000, currency: 'INR', method: 'card' });

    // One that fails should never unbalance the ledger, since it never enters it.
    await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${merchantA.apiKey}`)
      .set('Idempotency-Key', 'idem-multi-3')
      .send({ orderId: 'o3', amountPaise: 10000, currency: 'INR', method: 'upi', vpa: 'x.fail@okhdfc' });

    const result = await verifyGlobalLedgerBalance();
    expect(result.balanced).toBe(true);
    expect(result.totalDebits).toBe(100000n); // 75000 + 25000, the two that succeeded
    expect(result.totalCredits).toBe(100000n);
  });
});
