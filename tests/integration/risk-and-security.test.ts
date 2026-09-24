// Requires a live Postgres AND Redis - see README.md's "Running Locally".
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, resetRedis, createActiveMerchantWithApiKey } from './helpers.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
  await resetRedis();
});

describe('Risk engine (Phase 10)', () => {
  it('a "risky" magic VPA is BLOCKed before the bank adapter is ever called - no ledger entry, no bank reference', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-risk-block')
      .send({ orderId: 'order_risky_1', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'risky.user@oksbi' });

    expect(res.status).toBe(201); // the HTTP call itself succeeds; the PAYMENT is what's blocked
    expect(res.body.status).toBe('FAILED');
    expect(res.body.failureReason).toContain('Blocked by risk engine');
    expect(res.body.bankReference).toBeNull(); // never reached the adapter

    const { prisma } = await import('../../src/db.js');
    const ledgerEntries = await prisma.ledgerEntry.findMany({ where: { paymentId: res.body.id } });
    expect(ledgerEntries.length).toBe(0);

    const riskAssessment = await prisma.riskAssessment.findUnique({ where: { paymentId: res.body.id } });
    expect(riskAssessment?.decision).toBe('BLOCK');
  });

  it('a "challenge" magic VPA still proceeds to normal processing (no step-up UI in this simulation)', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-risk-challenge')
      .send({ orderId: 'order_challenge_1', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'challenge.user@oksbi' });

    expect(res.body.status).toBe('SUCCESS');

    const { prisma } = await import('../../src/db.js');
    const riskAssessment = await prisma.riskAssessment.findUnique({ where: { paymentId: res.body.id } });
    expect(riskAssessment?.decision).toBe('CHALLENGE');
  });

  it('an ordinary payment is APPROVEd and has a persisted risk assessment record', async () => {
    const { apiKey } = await createActiveMerchantWithApiKey();

    const res = await request(app)
      .post('/payments')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', 'idem-risk-approve')
      .send({ orderId: 'order_normal_1', amountPaise: 50000, currency: 'INR', method: 'upi', vpa: 'rahul@oksbi' });

    const { prisma } = await import('../../src/db.js');
    const riskAssessment = await prisma.riskAssessment.findUnique({ where: { paymentId: res.body.id } });
    expect(riskAssessment?.decision).toBe('APPROVE');
  });
});

describe('Security headers and rate limiting (Phase 10)', () => {
  it('applies helmet security headers to every response', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-dns-prefetch-control']).toBeDefined();
  });

  it('rate-limits repeated login attempts from the same client', async () => {
    const attempts = Array.from({ length: 11 }, () =>
      request(app).post('/auth/login').send({ email: 'nobody@example.com', password: 'wrong' }),
    );
    const results = await Promise.all(attempts.map((p) => p.then((r) => r.status)));

    // First 10 are auth failures (401), the 11th+ should be rate-limited (429).
    expect(results.filter((s) => s === 429).length).toBeGreaterThan(0);
  });
});
