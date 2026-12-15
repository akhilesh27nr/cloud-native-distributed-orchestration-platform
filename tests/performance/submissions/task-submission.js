/**
 * task-submission.js
 * ---------------------------------------------------------
 * Standard task-submission k6 test (non-baseline, full profile).
 * Submits hello-task executions with ramping load and
 * measures end-to-end submission latency.
 *
 * Run:
 *   k6 run tests/performance/submissions/task-submission.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e TASK_ID=<uuid>
 *
 * Or with VU/Duration overrides:
 *   VUS=20 DURATION=2m k6 run submissions/task-submission.js
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate  = new Rate('k6_submit_errors');
const submitLat  = new Trend('k6_submit_latency_ms', true);
const submitted  = new Counter('k6_total_submitted');

export const options = {
  stages: [
    { duration: '10s', target: parseInt(__ENV.VUS || '5')  },
    { duration: parseInt(__ENV.DURATION_S || '20') + 's', target: parseInt(__ENV.VUS || '5') },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed:    ['rate<0.01'],
    http_req_duration:  ['p(95)<500', 'p(99)<1000'],
    k6_submit_errors:   ['rate<0.01'],
    k6_submit_latency_ms: ['p(95)<500'],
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
  if (!TASK_ID) {
    console.error('Set TASK_ID env var to the target task definition UUID');
    sleep(1);
    return;
  }

  group('POST /tasks/{taskId}/executions', () => {
    const payload = JSON.stringify({
      input: JSON.stringify({ source: 'k6', ts: Date.now(), vu: __VU }),
    });

    const res = http.post(`${API_V1}/tasks/${TASK_ID}/executions`, payload, { headers: h() });

    const ok = check(res, {
      'submitted 200 or 201': r => r.status === 200 || r.status === 201,
    });

    errorRate.add(!ok);
    submitLat.add(res.timings.duration);
    if (ok) submitted.add(1);
  });

  sleep(1);
}
