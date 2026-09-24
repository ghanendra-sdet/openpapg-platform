// SOAK TEST - guide Part 14: "sustained load over a long period (hours),
// catching issues that only appear over time - memory leaks, slow
// connection-pool exhaustion." A moderate, unremarkable load level held
// for far longer than load-test.js - the interesting failure mode here is
// latency/error rate creeping up over the run, not a sudden spike.
//
// Default duration is intentionally short (10 minutes) so this is
// actually runnable as a demo; override with SOAK_DURATION for a real
// multi-hour soak, e.g.: k6 run --env SOAK_DURATION=4h tests/performance/soak-test.js

import { check, sleep } from 'k6';
import http from 'k6/http';
import { setupActiveMerchantAndApiKey, makePaymentPayload } from './helpers.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const SOAK_DURATION = __ENV.SOAK_DURATION || '10m';

export const options = {
  scenarios: {
    soak: {
      executor: 'constant-vus',
      vus: 15,
      duration: SOAK_DURATION,
    },
  },
  thresholds: {
    // If P95 in the LAST portion of the run is materially worse than
    // load-test.js's steady-state threshold, that is the "something
    // degrades over time" signal a soak test exists to catch - compare
    // this run's own trend over time in the k6 output/summary, not just
    // the final aggregate number.
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.02'],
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
      'Idempotency-Key': `soaktest-${__VU}-${__ITER}-${Date.now()}`,
    },
  });

  check(res, { 'status is 201': (r) => r.status === 201 });
  sleep(2);
}
