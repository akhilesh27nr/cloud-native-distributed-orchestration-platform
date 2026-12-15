/**
 * bulk-submission.js
 * ---------------------------------------------------------
 * High-throughput bulk task submission test.
 * Simulates a burst of task submissions arriving from
 * multiple clients simultaneously (CI/CD pipelines, batch
 * triggers, scheduled jobs).
 *
 * Run:
 *   k6 run tests/performance/submissions/bulk-submission.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid>       \
 *       -e VUS=30
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate  = new Rate('k6_bulk_errors');
const submitLat  = new Trend('k6_bulk_submit_ms', true);
const submitted  = new Counter('k6_bulk_submitted');
const rejected   = new Counter('k6_bulk_rejected');

export const options = {
  scenarios: {
    ramp_burst: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '15s', target: parseInt(__ENV.VUS || '30') },
        { duration: '60s', target: parseInt(__ENV.VUS || '30') },
        { duration: '15s', target: 0  },
      ],
    },
  },
  thresholds: {
    http_req_failed:   ['rate<0.03'],
    http_req_duration: ['p(95)<800', 'p(99)<1500'],
    k6_bulk_errors:    ['rate<0.03'],
  },
};

const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const TASK_ID     = __ENV.TASK_ID    || '';

// Cycle through several task types if TASK_ID not provided
const TASK_KEYS   = (__ENV.TASK_KEYS || 'hello-task,progress-task,cpu-demo-task').split(',');

function h() {
  const hdrs = { 'Content-Type': 'application/json' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function (data) {
  const taskId = TASK_ID || (data && data.taskIds && data.taskIds[TASK_KEYS[__VU % TASK_KEYS.length]]);

  if (!taskId) {
    console.warn('No TASK_ID available — skipping VU iteration');
    sleep(1);
    return;
  }

  group('POST task execution (bulk)', () => {
    const payload = JSON.stringify({
      input: JSON.stringify({
        source:    'k6-bulk',
        vuId:      __VU,
        iteration: __ITER,
        ts:        Date.now(),
      }),
    });

    const res = http.post(`${API_V1}/tasks/${taskId}/executions`, payload, { headers: h() });
    const ok  = check(res, {
      'submitted 200/201': r => r.status === 200 || r.status === 201,
      'not throttled':     r => r.status !== 429,
    });

    errorRate.add(!ok);
    submitLat.add(res.timings.duration);

    if (res.status === 200 || res.status === 201) {
      submitted.add(1);
    } else {
      rejected.add(1);
    }
  });

  // No sleep — maximise throughput measurement
  sleep(0.1);
}
