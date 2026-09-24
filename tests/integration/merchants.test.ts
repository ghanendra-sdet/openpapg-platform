// Requires a live Postgres - see README.md's "Running Locally" section.
// Run with: npm run test:integration
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase, createOpsAdmin } from './helpers.js';

const app = createApp();

const validOnboardingPayload = {
  name: 'Rahul Textiles',
  panNumber: 'ABCDE1234F',
  adminEmail: 'admin@rahultextiles.example',
  adminPassword: 'MerchantPass123!',
};

beforeEach(async () => {
  await resetDatabase();
});

describe('POST /merchants (onboarding)', () => {
  it('creates a PENDING merchant with its first MERCHANT_ADMIN user', async () => {
    const res = await request(app).post('/merchants').send(validOnboardingPayload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.name).toBe('Rahul Textiles');
  });

  it('rejects an invalid PAN format before touching the database', async () => {
    const res = await request(app)
      .post('/merchants')
      .send({ ...validOnboardingPayload, panNumber: 'not-a-pan' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a duplicate PAN with 409, not a generic 500', async () => {
    await request(app).post('/merchants').send(validOnboardingPayload);
    const res = await request(app)
      .post('/merchants')
      .send({ ...validOnboardingPayload, adminEmail: 'someoneelse@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });
});

describe('GET /merchants/:id (RBAC)', () => {
  it('returns 401 with no auth token', async () => {
    const onboarded = await request(app).post('/merchants').send(validOnboardingPayload);
    const res = await request(app).get(`/merchants/${onboarded.body.id}`);
    expect(res.status).toBe(401);
  });

  it('lets an OPS_ADMIN (internal) view any merchant', async () => {
    const onboarded = await request(app).post('/merchants').send(validOnboardingPayload);
    const { token } = await createOpsAdmin();

    const res = await request(app)
      .get(`/merchants/${onboarded.body.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });

  it('blocks a merchant user from viewing a different merchant - the core RBAC scenario', async () => {
    const merchantA = await request(app).post('/merchants').send(validOnboardingPayload);
    const merchantB = await request(app).post('/merchants').send({
      ...validOnboardingPayload,
      name: 'Second Merchant',
      panNumber: 'ZYXWV9876G',
      adminEmail: 'admin@second.example',
    });

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: 'admin@rahultextiles.example', password: 'MerchantPass123!' });

    const res = await request(app)
      .get(`/merchants/${merchantB.body.id}`)
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(res.status).toBe(403);
    void merchantA; // referenced only to make the two-merchant setup explicit
  });
});

describe('Merchant activation flow', () => {
  it('rejects activation until PAN and bank proof documents are verified', async () => {
    const onboarded = await request(app).post('/merchants').send(validOnboardingPayload);
    const { token } = await createOpsAdmin();

    const res = await request(app)
      .patch(`/merchants/${onboarded.body.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ACTIVE' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('activates a merchant once required documents are verified, and blocks non-OPS_ADMIN from trying', async () => {
    const onboarded = await request(app).post('/merchants').send(validOnboardingPayload);
    const { token: opsToken } = await createOpsAdmin();
    const merchantId = onboarded.body.id;

    const panDoc = await request(app)
      .post(`/merchants/${merchantId}/documents`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ type: 'PAN', fileReference: 'ref://pan.pdf' });
    const bankDoc = await request(app)
      .post(`/merchants/${merchantId}/documents`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ type: 'BANK_PROOF', fileReference: 'ref://bank.pdf' });

    await request(app)
      .patch(`/merchants/${merchantId}/documents/${panDoc.body.id}/status`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ status: 'VERIFIED' });
    await request(app)
      .patch(`/merchants/${merchantId}/documents/${bankDoc.body.id}/status`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ status: 'VERIFIED' });

    // A merchant-side admin must not be able to self-activate.
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: validOnboardingPayload.adminEmail, password: validOnboardingPayload.adminPassword });
    const selfActivateAttempt = await request(app)
      .patch(`/merchants/${merchantId}/status`)
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .send({ status: 'ACTIVE' });
    expect(selfActivateAttempt.status).toBe(403);

    const activateRes = await request(app)
      .patch(`/merchants/${merchantId}/status`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ status: 'ACTIVE' });

    expect(activateRes.status).toBe(200);
    expect(activateRes.body.status).toBe('ACTIVE');
  });
});
