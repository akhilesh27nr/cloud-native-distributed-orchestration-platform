/**
 * worker-throughput.js
 * ---------------------------------------------------------
 * Measures the rate at which the worker agent can:
 *   1. Submit tasks (via control-plane API)
 *   2. Poll execution state (simulate worker claim polling)
 *   3. Report execution completion
 *
 * This simulates the internal worker lifecycle using the
 * /internal/v1 endpoints that real workers call.
 *
 * NOTE: These endpoints are unauthenticated (internal network
 * only in production). Ensure your dev stack has security
 * disabled or run this inside the same Docker network.
 *
 * Run:
 *   k6 run tests/performance/workers/worker-throughput.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid> \
 *       -e VUS=10
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const claimErrors   = new Rate('k6_worker_claim_errors');
const reportErrors  = new Rate('k6_worker_report_errors');
const claimLat      = new Trend('k6_worker_claim_ms',   true);
const reportLat     = new Trend('k6_worker_report_ms',  true);
const tasksComplete = new Counter('k6_worker_tasks_done');

export const options = {
  scenarios: {
    worker_sim: {
      executor:  'constant-vus',
      vus:       parseInt(__ENV.VUS || '10'),
      duration:  '90s',
    },
  },
  thresholds: {
    k6_worker_claim_errors:  ['rate<0.05'],
    k6_worker_report_errors: ['rate<0.05'],
    k6_worker_claim_ms:      ['p(95)<500'],
    k6_worker_report_ms:     ['p(95)<400'],
  },
};

const BASE_URL  = __ENV.BASE_URL   || 'http://localhost:8081';
const API_V1    = `${BASE_URL}/api/v1`;
const INTERNAL  = `${BASE_URL}/internal/v1`;
const TENANT_ID = __ENV.TENANT_ID  || '';
const TASK_ID   = __ENV.TASK_ID    || '';
const WORKER_ID = __ENV.WORKER_ID  || '';  // UUID of a registered worker

function apiH() {
  const h = { 'Content-Type': 'application/json' };
  if (TENANT_ID) h['X-Tenant-ID'] = TENANT_ID;
  return h;
}
const intH = { 'Content-Type': 'application/json' };

export default function () {
  if (!TASK_ID) { sleep(1); return; }

  /* ── Step 1: Submit a task ─────────────────────────────────── */
  let execId = null;
  group('Submit task', () => {
    const res = http.post(
      `${API_V1}/tasks/${TASK_ID}/executions`,
      JSON.stringify({ input: '{}' }),
      { headers: apiH() }
    );
    if (res.status === 200 || res.status === 201) {
      try { execId = res.json('executionId'); } catch (_) {}
    }
  });

  if (!execId || !WORKER_ID) {
    sleep(0.5);
    return;
  }

  /* ── Step 2: Worker claims the task ────────────────────────── */
  let claimed = false;
  group('Worker claim', () => {
    const claimRes = http.post(
      `${INTERNAL}/task-executions/${execId}/claim`,
      JSON.stringify({ workerId: WORKER_ID, leaseTokenHash: 'k6-test-hash-' + execId }),
      { headers: intH }
    );
    const ok = check(claimRes, { 'claim approved': r => {
      try { return r.json('approved') === true; } catch (_) { return false; }
    }});
    claimErrors.add(!ok);
    claimLat.add(claimRes.timings.duration);
    claimed = ok;
  });

  if (!claimed) { sleep(0.3); return; }

  /* ── Step 3: Report started + completed ───────────────────── */
  group('Report started', () => {
    http.post(`${INTERNAL}/task-executions/${execId}/started`, null, { headers: intH });
  });

  sleep(0.1); // Simulate minimal task work

  group('Report completed', () => {
    const res = http.post(
      `${INTERNAL}/task-executions/${execId}/completed`,
      JSON.stringify({ status: 'SUCCEEDED', exitCode: 0, resultData: { source: 'k6' } }),
      { headers: intH }
    );
    const ok = check(res, { 'completed 200': r => r.status === 200 });
    reportErrors.add(!ok);
    reportLat.add(res.timings.duration);
    if (ok) tasksComplete.add(1);
  });

  sleep(0.2);
}
