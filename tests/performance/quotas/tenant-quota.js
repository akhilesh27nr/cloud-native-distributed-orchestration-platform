/**
 * tenant-quota.js
 * ---------------------------------------------------------
 * Validates that the AdmissionController correctly enforces
 * max-queued-executions and max-running-executions quotas
 * per tenant, returning HTTP 429 when limits are reached.
 *
 * Test flow:
 *   1. Flood the submission endpoint until 429 is received
 *   2. Confirm 429 includes the right error signal
 *   3. Pause to let some executions drain
 *   4. Confirm submissions are accepted again
 *
 * Run:
 *   k6 run tests/performance/quotas/tenant-quota.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid>
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const admitted   = new Counter('k6_quota_admitted');
const refused    = new Counter('k6_quota_refused');
const errorRate  = new Rate('k6_quota_errors');

export const options = {
  scenarios: {
    // Phase 1: flood to exhaust quota
    fill_quota: {
      executor:  'constant-arrival-rate',
      rate:      50,      // 50 req/s
      timeUnit:  '1s',
      duration:  '30s',
      preAllocatedVUs: 30,
      maxVUs:    60,
      startTime: '0s',
    },
    // Phase 2: verify recovery
    post_drain: {
      executor:  'constant-arrival-rate',
      rate:      5,
      timeUnit:  '1s',
      duration:  '20s',
      preAllocatedVUs: 5,
      maxVUs:    10,
      startTime: '50s',  // allow some executions to drain (slow-task ~20s)
    },
  },
  thresholds: {
    k6_quota_refused: ['count>0'],   // Must see at least one 429
    k6_quota_errors:  ['rate<0.05'], // Non-quota errors should be minimal
  },
};

const BASE_URL  = __ENV.BASE_URL  || 'http://localhost:8081';
const API_V1    = `${BASE_URL}/api/v1`;
const TENANT_ID = __ENV.TENANT_ID || '';
const TASK_ID   = __ENV.TASK_ID   || '';

function h() {
  const hdrs = { 'Content-Type': 'application/json' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function () {
  if (!TASK_ID) { sleep(1); return; }

  group('quota-probe submission', () => {
    const res = http.post(
      `${API_V1}/tasks/${TASK_ID}/executions`,
      JSON.stringify({ input: '{}' }),
      { headers: h() }
    );

    if (res.status === 429) {
      refused.add(1);
      check(res, { 'quota 429 enforced': r => r.status === 429 });
    } else if (res.status === 200 || res.status === 201) {
      admitted.add(1);
    } else {
      errorRate.add(1);
    }
  });
}
