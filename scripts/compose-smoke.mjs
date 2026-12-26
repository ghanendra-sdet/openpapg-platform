// Smoke test for the running compose stack (`docker compose up --build --wait`).
// Proves the wiring, not the business rules (those are in tests/ and in the
// separate Playwright API suite): migrate ran, seed ran, app reaches Postgres
// and Redis, auth + API keys + payments + idempotency work end to end.
//
//   node scripts/compose-smoke.mjs            (BASE_URL defaults to http://localhost:3000)
import { randomUUID } from 'node:crypto';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
let failures = 0;

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
  if (!ok) failures += 1;
}

async function call(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: res.status, json };
}

const health = await call('GET', '/health');
check('GET /health is 200', health.status === 200, `got ${health.status}`);

const ready = await call('GET', '/ready');
check(
  'GET /ready is 200 with database and redis connected',
  ready.status === 200 && ready.json?.dependencies?.database === 'connected' && ready.json?.dependencies?.redis === 'connected',
  JSON.stringify(ready.json),
);

const ops = await call('POST', '/auth/login', { body: { email: 'ops-admin@example.com', password: 'ChangeMe123!' } });
check('seeded OPS_ADMIN can log in (seed ran)', ops.status === 200 && typeof ops.json?.token === 'string', `got ${ops.status}`);

const merchantLogin = await call('POST', '/auth/login', {
  body: { email: 'demo-merchant@example.com', password: 'DemoMerchant123!' },
});
check('seeded demo merchant can log in', merchantLogin.status === 200, `got ${merchantLogin.status}`);

// The JWT payload is base64url JSON; it carries the merchantId.
const merchantId = merchantLogin.json?.token
  ? JSON.parse(Buffer.from(merchantLogin.json.token.split('.')[1], 'base64url').toString()).merchantId
  : undefined;
const key = await call('POST', `/merchants/${merchantId}/api-keys`, { token: merchantLogin.json?.token });
check('demo merchant can create an API key', key.status === 201 && typeof key.json?.plaintext === 'string', `got ${key.status}`);

const idem = randomUUID();
const body = { orderId: `smoke-${idem}`, amountPaise: 12345, method: 'upi', vpa: `smoke.${idem.slice(0, 8)}@demo` };
const first = await call('POST', '/payments', { token: key.json?.plaintext, body, headers: { 'Idempotency-Key': idem } });
check('payment is created and succeeds', first.status === 201 && first.json?.status === 'SUCCESS', JSON.stringify(first.json));

const replay = await call('POST', '/payments', { token: key.json?.plaintext, body, headers: { 'Idempotency-Key': idem } });
check('same Idempotency-Key returns the same payment', replay.status === 201 && replay.json?.id === first.json?.id, JSON.stringify(replay.json));

const noKey = await call('POST', '/payments', { body, headers: { 'Idempotency-Key': randomUUID() } });
check('payment without an API key is 401', noKey.status === 401, `got ${noKey.status}`);

console.log(failures === 0 ? '\nSmoke test passed.' : `\nSmoke test FAILED: ${failures} check(s).`);
process.exit(failures === 0 ? 0 : 1);
