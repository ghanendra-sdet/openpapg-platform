// STRESS TEST - guide Part 14: "push well beyond expected traffic to find
// the actual breaking point." Ramps virtual users up in stages far past
// load-test.js's steady 20 VUs, specifically to answer the guide's own
// example questions: "What happens at 500 TPS? How do we identify the
// bottleneck?" - watch which component (DB connection pool, Redis,
// the risk-scoring path, a specific dependency) degrades first.
//
// Run: k6 run tests/performance/stress-test.js

import { check } from 'k6';
import http from 'k6/http';
import { setupActiveMerchantAndApiKey, makePaymentPayload } from './helpers.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    ramping_stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 50 },
        { duration: '2m', target: 100 },
        { duration: '2m', target: 200 },
        { duration: '1m', target: 0 }, // ramp down - watch recovery, not just the peak
      ],
    },
  },
  thresholds: {
    // Deliberately looser than load-test.js's thresholds - a stress test
    // EXPECTS some degradation as it climbs; the point is finding WHERE
    // it starts, not asserting it never happens.
    http_req_duration: ['p(95)<2000'],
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
      'Idempotency-Key': `stresstest-${__VU}-${__ITER}-${Date.now()}`,
    },
  });

  check(res, { 'status is 201 or a clear rate-limit/server response, not a hang': (r) => r.status !== 0 });
}
