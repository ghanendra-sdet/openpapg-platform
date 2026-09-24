// SPIKE TEST - guide Part 14: "sudden, sharp traffic increase (e.g. a
// flash sale) - tests how gracefully the system absorbs it." Different
// from stress-test.js's gradual ramp: this jumps almost instantly from a
// quiet baseline to a large spike, then drops back - the interesting
// question is whether the system recovers cleanly afterward, not just
// whether it survives the spike itself.
//
// Run: k6 run tests/performance/spike-test.js

import { check } from 'k6';
import http from 'k6/http';
import { setupActiveMerchantAndApiKey, makePaymentPayload } from './helpers.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-vus',
      startVUs: 5,
      stages: [
        { duration: '30s', target: 5 }, // quiet baseline
        { duration: '10s', target: 150 }, // the spike - fast ramp, e.g. a flash sale opening
        { duration: '1m', target: 150 }, // hold at spike level
        { duration: '10s', target: 5 }, // sudden drop
        { duration: '30s', target: 5 }, // recovery window - does latency return to baseline?
      ],
    },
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
      'Idempotency-Key': `spiketest-${__VU}-${__ITER}-${Date.now()}`,
    },
  });

  check(res, { 'did not hang / connection-level failure': (r) => r.status !== 0 });
}
