/**
 * api-read-baseline.js  (Phase A — Baseline Verification)
 * ---------------------------------------------------------
 * Measures raw read-path latency and throughput on the
 * control-plane API before any hyperscale changes.
 *
 * Endpoints exercised:
 *   GET /api/v1/namespaces
 *   GET /api/v1/workers
 *   GET /api/v1/dashboard/summary?namespaceId=<id>
 *
 * Run:
 *   k6 run tests/performance/baseline/api-read-baseline.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid>
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/* ── Custom metrics ─────────────────────────────────────── */
const errorRate   = new Rate('k6_api_read_errors');
const nsLatency   = new Trend('k6_namespaces_latency',   true);
const workerLat   = new Trend('k6_workers_latency',      true);
const dashLat     = new Trend('k6_dashboard_latency',    true);

/* ── Test options ───────────────────────────────────────── */
export const options = {
  // Ramping profile: warm-up → steady → ramp-down
  stages: [
    { duration: '10s', target: 5  },
    { duration: '30s', target: 10 },
    { duration: '10s', target: 0  },
  ],
  thresholds: {
    http_req_failed:        ['rate<0.02'],        // <2 % error rate
    http_req_duration:      ['p(95)<250', 'p(99)<500'],
    k6_api_read_errors:     ['rate<0.02'],
    k6_namespaces_latency:  ['p(95)<200'],
    k6_dashboard_latency:   ['p(95)<300'],
  },
};

/* ── Config ─────────────────────────────────────────────── */
const BASE_URL    = __ENV.BASE_URL    || 'http://localhost:8081';
const API_V1      = `${BASE_URL}/api/v1`;
const TENANT_ID   = __ENV.TENANT_ID  || '';
const NAMESPACE_ID = __ENV.NAMESPACE_ID || '';

function headers() {
  const h = { 'Content-Type': 'application/json' };
  if (TENANT_ID) h['X-Tenant-ID'] = TENANT_ID;
  return h;
}

/* ── Main VU loop ───────────────────────────────────────── */
export default function () {
  group('GET /namespaces', () => {
    const res = http.get(`${API_V1}/namespaces`, { headers: headers() });
    const ok  = check(res, { 'namespaces 200': r => r.status === 200 });
    errorRate.add(!ok);
    nsLatency.add(res.timings.duration);
    sleep(0.2);
  });

  group('GET /workers', () => {
    const res = http.get(`${API_V1}/workers`, { headers: headers() });
    const ok  = check(res, { 'workers 200': r => r.status === 200 });
    errorRate.add(!ok);
    workerLat.add(res.timings.duration);
    sleep(0.2);
  });

  if (NAMESPACE_ID) {
    group('GET /dashboard/summary', () => {
      const res = http.get(`${API_V1}/dashboard/summary?namespaceId=${NAMESPACE_ID}`, { headers: headers() });
      const ok  = check(res, { 'dashboard 200': r => r.status === 200 });
      errorRate.add(!ok);
      dashLat.add(res.timings.duration);
      sleep(0.2);
    });
  }

  sleep(0.4);
}
