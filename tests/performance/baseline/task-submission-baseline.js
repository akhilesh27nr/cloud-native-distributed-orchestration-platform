/**
 * task-submission-baseline.js  (Phase A — Baseline Verification)
 * ---------------------------------------------------------------
 * Measures task-submission throughput and latency before
 * any hyperscale changes.
 *
 * Requires the target task definition to already exist.
 * Pass NAMESPACE_ID and TASK_ID via environment variables,
 * or run scripts/setup-seed-data.js first.
 *
 * Run:
 *   k6 run tests/performance/baseline/task-submission-baseline.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid>
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

/* ── Custom metrics ─────────────────────────────────────── */
const errorRate   = new Rate('k6_submission_errors');
const submitLat   = new Trend('k6_submission_latency',  true);
const totalSubs   = new Counter('k6_total_submissions');

/* ── Test options ───────────────────────────────────────── */
export const options = {
  stages: [
    { duration: '10s', target: 5  },
    { duration: '40s', target: 10 },
    { duration: '10s', target: 0  },
  ],
  thresholds: {
    http_req_failed:        ['rate<0.02'],
    http_req_duration:      ['p(95)<500', 'p(99)<1000'],
    k6_submission_errors:   ['rate<0.02'],
    k6_submission_latency:  ['p(95)<500'],
  },
};

/* ── Config ─────────────────────────────────────────────── */
const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const NAMESPACE_ID = __ENV.NAMESPACE_ID || '';
const TASK_ID     = __ENV.TASK_ID    || '';

function headers() {
  const h = { 'Content-Type': 'application/json' };
  if (TENANT_ID) h['X-Tenant-ID'] = TENANT_ID;
  return h;
}

/* ── Main VU loop ───────────────────────────────────────── */
export default function () {
  if (!TASK_ID) {
    console.error('TASK_ID env var is required. Run setup-seed-data.js first.');
    sleep(1);
    return;
  }

  group('POST /tasks/{taskId}/executions', () => {
    const payload = JSON.stringify({ input: JSON.stringify({ source: 'k6-baseline', ts: Date.now() }) });
    const res     = http.post(`${API_V1}/tasks/${TASK_ID}/executions`, payload, { headers: headers() });

    const ok = check(res, {
      'submitted 200/201': r => r.status === 200 || r.status === 201,
    });

    errorRate.add(!ok);
    submitLat.add(res.timings.duration);
    totalSubs.add(1);
  });

  sleep(1);
}
