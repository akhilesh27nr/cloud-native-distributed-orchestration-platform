/**
 * api-read.js
 * ---------------------------------------------------------
 * Full-scale API read throughput test.
 * Simulates operators and dashboards polling the control
 * plane simultaneously under steady-state load.
 *
 * Run:
 *   k6 run tests/performance/api/api-read.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid> \
 *       -e VUS=20 \
 *       -e DURATION=2m
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate  = new Rate('k6_api_errors');
const nsLat      = new Trend('k6_ns_read_ms',        true);
const workerLat  = new Trend('k6_worker_read_ms',    true);
const taskLat    = new Trend('k6_task_read_ms',      true);
const dashLat    = new Trend('k6_dashboard_read_ms', true);

export const options = {
  scenarios: {
    steady_load: {
      executor: 'constant-vus',
      vus:      parseInt(__ENV.VUS      || '20'),
      duration:           __ENV.DURATION || '2m',
    },
  },
  thresholds: {
    http_req_failed:        ['rate<0.01'],
    http_req_duration:      ['p(95)<300', 'p(99)<600'],
    k6_api_errors:          ['rate<0.01'],
    k6_dashboard_read_ms:   ['p(95)<400'],
  },
};

const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const NAMESPACE_ID = __ENV.NAMESPACE_ID || '';

function h() {
  const hdrs = { 'Content-Type': 'application/json' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function () {
  // Rotate through endpoints to mimic real dashboard usage
  const roll = Math.random();

  if (roll < 0.30) {
    group('GET /namespaces', () => {
      const r = http.get(`${API_V1}/namespaces`, { headers: h() });
      errorRate.add(!check(r, { '200': res => res.status === 200 }));
      nsLat.add(r.timings.duration);
    });
  } else if (roll < 0.55) {
    group('GET /workers', () => {
      const r = http.get(`${API_V1}/workers`, { headers: h() });
      errorRate.add(!check(r, { '200': res => res.status === 200 }));
      workerLat.add(r.timings.duration);
    });
  } else if (roll < 0.75 && NAMESPACE_ID) {
    group('GET /tasks', () => {
      const r = http.get(`${API_V1}/tasks?namespaceId=${NAMESPACE_ID}&size=20`, { headers: h() });
      errorRate.add(!check(r, { '200': res => res.status === 200 }));
      taskLat.add(r.timings.duration);
    });
  } else if (NAMESPACE_ID) {
    group('GET /dashboard/summary', () => {
      const r = http.get(`${API_V1}/dashboard/summary?namespaceId=${NAMESPACE_ID}`, { headers: h() });
      errorRate.add(!check(r, { '200': res => res.status === 200 }));
      dashLat.add(r.timings.duration);
    });
  }

  sleep(0.5);
}
