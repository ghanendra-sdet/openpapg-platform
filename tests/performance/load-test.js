// LOAD TEST - guide Part 14: "confirm the system handles its EXPECTED
// normal traffic correctly." A steady, realistic level of virtual users
// for a sustained (but not extreme) duration - this answers "does this
// work normally," not "where does it break" (that's stress-test.js).
//
// Run: k6 run tests/performance/load-test.js
// (requires the app + Postgres + Redis running, and `npm run prisma:seed`
// already applied - see helpers.js)

import { check, sleep } from 'k6';
import http from 'k6/http';
import { setupActiveMerchantAndApiKey, makePaymentPayload } from './helpers.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    steady_load: {
      executor: 'constant-vus',
      vus: 20,
      duration: '2m',
    },
  },
  thresholds: {
    // guide Part 14: P99 matters more than average latency - a P95 target
    // is a reasonable middle ground for a "normal load" test.
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'], // under 1% error rate
  },
};

export function setup() {
  return setupActiveMerchantAndApiKey(BASE_URL);
}

export default function (data) {
  const res = http.post(`${BASE_URL}/payments`, makePaymentPayload(__VU, __ITER), {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.apiKey}`,
      'Idempotency-Key': `loadtest-${__VU}-${__ITER}-${Date.now()}`,
    },
  });

  check(res, {
    'status is 201': (r) => r.status === 201,
    'payment resolved (not stuck INITIATED)': (r) => r.json('status') !== 'INITIATED',
  });

  sleep(1); // a rough approximation of real think-time between requests
}
