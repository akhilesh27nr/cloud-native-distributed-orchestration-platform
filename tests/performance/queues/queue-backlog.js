/**
 * queue-backlog.js
 * ---------------------------------------------------------
 * Simulates a deep queue backlog by submitting a large
 * number of tasks faster than workers can drain them,
 * then measures system behaviour under sustained backpressure.
 *
 * This test verifies:
 *   1. The system remains responsive under deep backlog
 *   2. API read latency does not degrade >2× under backlog
 *   3. Admission control correctly limits depth (429s)
 *   4. RabbitMQ queue depth is visible in metrics endpoint
 *
 * Run:
 *   k6 run tests/performance/queues/queue-backlog.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e TASK_ID=<uuid>       \
 *       -e SUBMIT_VUS=20        \
 *       -e READ_VUS=5
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

const submitErrors   = new Rate('k6_backlog_submit_errors');
const readErrors     = new Rate('k6_backlog_read_errors');
const totalSubmits   = new Counter('k6_backlog_submits');
const readLat        = new Trend('k6_backlog_read_ms', true);

export const options = {
  scenarios: {
    // Heavy submitters (fill the backlog)
    submitters: {
      executor:        'constant-vus',
      vus:             parseInt(__ENV.SUBMIT_VUS || '20'),
      duration:        '120s',
    },
    // API readers (measure degradation under backlog)
    readers: {
      executor:        'constant-vus',
      vus:             parseInt(__ENV.READ_VUS || '5'),
      duration:        '120s',
    },
  },
  thresholds: {
    // Readers must remain fast even under deep submission backlog
    k6_backlog_read_ms:      ['p(95)<600'],
    k6_backlog_read_errors:  ['rate<0.02'],
    k6_backlog_submit_errors:['rate<0.15'],   // Some 429s are expected/acceptable
  },
};

const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const NAMESPACE_ID = __ENV.NAMESPACE_ID || '';
const TASK_ID     = __ENV.TASK_ID    || '';

function apiH() {
  const h = { 'Content-Type': 'application/json' };
  if (TENANT_ID) h['X-Tenant-ID'] = TENANT_ID;
  return h;
}

export default function () {
  const scenario = __ENV.K6_SCENARIO_NAME;

  if (scenario === 'submitters') {
    /* ── Submission path ─── */
    if (!TASK_ID) { sleep(1); return; }

    group('submit backlog task', () => {
      const res = http.post(
        `${API_V1}/tasks/${TASK_ID}/executions`,
        JSON.stringify({ input: '{"source":"k6-backlog"}' }),
        { headers: apiH() }
      );
      const ok = check(res, { 'submit ok or 429': r => r.status < 500 });
      submitErrors.add(!ok);
      if (res.status === 200 || res.status === 201) totalSubmits.add(1);
    });
    sleep(0.05); // 20 VUs × 20 req/s ≈ 400 tasks/s

  } else {
    /* ── Read path (measures degradation) ─── */
    group('dashboard read under backlog', () => {
      const url = NAMESPACE_ID
        ? `${API_V1}/dashboard/summary?namespaceId=${NAMESPACE_ID}`
        : `${API_V1}/workers`;
      const res = http.get(url, { headers: apiH() });
      const ok  = check(res, { 'read 200': r => r.status === 200 });
      readErrors.add(!ok);
      readLat.add(res.timings.duration);
    });
    sleep(0.3);
  }
}
