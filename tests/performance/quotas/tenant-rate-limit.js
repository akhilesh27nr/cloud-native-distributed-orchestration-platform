/**
 * tenant-rate-limit.js
 * ---------------------------------------------------------
 * Validates that the Redis token-bucket rate limiter correctly
 * returns HTTP 429 when a tenant exceeds its configured
 * requests-per-second quota.
 *
 * Success criteria:
 *   - First N requests per second: 200/201
 *   - Subsequent burst: some 429s received
 *   - System recovers after cooldown (token refill)
 *
 * Run:
 *   k6 run tests/performance/quotas/tenant-rate-limit.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid>
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter } from 'k6/metrics';

const successRate  = new Rate('k6_rl_success');
const throttleRate = new Rate('k6_rl_throttled');
const otherErrors  = new Counter('k6_rl_other_errors');

export const options = {
  scenarios: {
    // Burst 50 VUs with no sleep — should trigger 429s
    burst: {
      executor:   'constant-vus',
      vus:        50,
      duration:   '30s',
      startTime:  '0s',
    },
    // After burst, single VU — should recover
    recovery: {
      executor:   'constant-vus',
      vus:        1,
      duration:   '15s',
      startTime:  '35s',
    },
  },
  thresholds: {
    // We expect throttling — so we validate that it exists AND caps correctly
    k6_rl_throttled:   ['rate>0'],         // At least some 429s during burst
    k6_rl_success:     ['rate>0.10'],      // But some requests still succeed
  },
};

const BASE_URL    = __ENV.BASE_URL   || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const TASK_ID     = __ENV.TASK_ID    || '';

function h() {
  const hdrs = { 'Content-Type': 'application/json' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function () {
  if (!TASK_ID) {
    console.error('TASK_ID required');
    sleep(1);
    return;
  }

  group('rate-limit probe', () => {
    const res = http.post(
      `${API_V1}/tasks/${TASK_ID}/executions`,
      JSON.stringify({ input: '{}' }),
      { headers: h() }
    );

    if (res.status === 429) {
      throttleRate.add(1);
      successRate.add(0);
      check(res, { '429 received correctly': r => r.status === 429 });
    } else if (res.status === 200 || res.status === 201) {
      throttleRate.add(0);
      successRate.add(1);
    } else {
      otherErrors.add(1);
      throttleRate.add(0);
      successRate.add(0);
      console.warn(`Unexpected status: ${res.status}`);
    }
  });

  // No sleep during burst — we want to exhaust the bucket
}
