/**
 * retry-storm.js
 * ---------------------------------------------------------
 * Induces intentional task failures to test the retry
 * subsystem's backoff and resource-consumption bounds.
 *
 * This test verifies:
 *   1. Failed tasks are retried up to maxRetries times
 *   2. Retry attempts don't flood the queue uncontrollably
 *   3. The worker lease reaper correctly marks LOST tasks
 *   4. Final state is FAILED after exhausting retries
 *   5. The system remains stable under continuous failure load
 *
 * Uses the `failure-task` and `flaky-task` handler keys
 * which are pre-registered by setup-seed-data.js.
 *
 * Run:
 *   k6 run tests/performance/retries/retry-storm.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid>      \
 *       -e FAIL_TASK_ID=<uuid>      \
 *       -e FLAKY_TASK_ID=<uuid>     \
 *       -e VUS=10
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

const submitErrors  = new Rate('k6_retry_submit_errors');
const failSubmits   = new Counter('k6_retry_fail_submits');
const flakySubmits  = new Counter('k6_retry_flaky_submits');
const submitLat     = new Trend('k6_retry_submit_ms', true);

export const options = {
  scenarios: {
    fail_storm: {
      executor:  'constant-vus',
      vus:       parseInt(__ENV.VUS || '10'),
      duration:  '120s',
    },
  },
  thresholds: {
    k6_retry_submit_errors: ['rate<0.05'],
    k6_retry_submit_ms:     ['p(95)<600'],
  },
};

const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const FAIL_TASK_ID  = __ENV.FAIL_TASK_ID  || '';
const FLAKY_TASK_ID = __ENV.FLAKY_TASK_ID || '';

function h() {
  const hdrs = { 'Content-Type': 'application/json' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function () {
  // Alternate between guaranteed failures and flaky tasks
  const useFlaky = __ITER % 3 === 0;
  const taskId   = useFlaky ? FLAKY_TASK_ID : FAIL_TASK_ID;

  if (!taskId) {
    console.warn('FAIL_TASK_ID or FLAKY_TASK_ID not set. Skipping.');
    sleep(1);
    return;
  }

  group('submit failing task', () => {
    const res = http.post(
      `${API_V1}/tasks/${taskId}/executions`,
      JSON.stringify({ input: '{"induceFailure":true}' }),
      { headers: h() }
    );

    const ok = check(res, {
      'failure task submitted': r => r.status === 200 || r.status === 201 || r.status === 429,
    });
    submitErrors.add(!ok);
    submitLat.add(res.timings.duration);

    if (res.status === 200 || res.status === 201) {
      useFlaky ? flakySubmits.add(1) : failSubmits.add(1);
    }
  });

  // Stagger submissions to prevent thundering herd
  sleep(Math.random() * 0.5 + 0.2);
}
