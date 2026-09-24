// Shared setup for every k6 script in this directory - guide Part 14.
// Each scenario needs a real ACTIVE merchant + live API key to actually
// exercise POST /payments, so this drives the exact same onboarding ->
// KYC upload -> KYC verify -> activate -> create-API-key flow a real
// integration would go through (Phases 2/3), using the OPS_ADMIN user
// `prisma/seed.ts` creates. Run `npm run prisma:seed` before any of these
// scripts, or setup() will fail at the login step.

import http from 'k6/http';
import { check, fail } from 'k6';

const OPS_ADMIN_EMAIL = 'ops-admin@openpapg.local';
const OPS_ADMIN_PASSWORD = 'ChangeMe123!';

export function setupActiveMerchantAndApiKey(baseUrl) {
  const login = http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email: OPS_ADMIN_EMAIL, password: OPS_ADMIN_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (login.status !== 200) {
    fail(`Setup failed: could not log in as seeded OPS_ADMIN (${OPS_ADMIN_EMAIL}) - did you run "npm run prisma:seed"?`);
  }
  const opsToken = login.json('token');

  const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  const onboard = http.post(
    `${baseUrl}/merchants`,
    JSON.stringify({
      name: `Load Test Merchant ${suffix}`,
      panNumber: `LOAD${suffix}`.slice(0, 10).toUpperCase(),
      adminEmail: `loadtest-${suffix}@example.com`,
      adminPassword: 'LoadTestPass123!',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(onboard, { 'merchant onboarded': (r) => r.status === 201 });
  const merchantId = onboard.json('id');

  const opsHeaders = { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opsToken}` } };

  const panDoc = http.post(
    `${baseUrl}/merchants/${merchantId}/documents`,
    JSON.stringify({ type: 'PAN', fileReference: 'ref://loadtest-pan.pdf' }),
    opsHeaders,
  );
  const bankDoc = http.post(
    `${baseUrl}/merchants/${merchantId}/documents`,
    JSON.stringify({ type: 'BANK_PROOF', fileReference: 'ref://loadtest-bank.pdf' }),
    opsHeaders,
  );

  http.patch(
    `${baseUrl}/merchants/${merchantId}/documents/${panDoc.json('id')}/status`,
    JSON.stringify({ status: 'VERIFIED' }),
    opsHeaders,
  );
  http.patch(
    `${baseUrl}/merchants/${merchantId}/documents/${bankDoc.json('id')}/status`,
    JSON.stringify({ status: 'VERIFIED' }),
    opsHeaders,
  );

  const activate = http.patch(
    `${baseUrl}/merchants/${merchantId}/status`,
    JSON.stringify({ status: 'ACTIVE' }),
    opsHeaders,
  );
  check(activate, { 'merchant activated': (r) => r.status === 200 });

  const apiKeyRes = http.post(`${baseUrl}/merchants/${merchantId}/api-keys`, null, opsHeaders);
  const apiKey = apiKeyRes.json('plaintext');

  return { merchantId, apiKey };
}

export function makePaymentPayload(vuId, iteration) {
  return JSON.stringify({
    orderId: `loadtest_${vuId}_${iteration}_${Date.now()}`,
    amountPaise: 10000 + Math.floor(Math.random() * 90000), // ₹100 - ₹1000, illustrative
    currency: 'INR',
    method: 'upi',
    vpa: `loadtest${vuId}@oksbi`, // deliberately avoids magic fail/pending words - see adapters/upi.adapter.ts
  });
}
