/**
 * execution-status-baseline.js  (Phase A — Baseline Verification)
 * ---------------------------------------------------------------
 * Measures execution-status polling latency before any
 * hyperscale changes.  Simulates operations-team operators
 * repeatedly checking execution state during a busy period.
 *
 * Endpoints exercised:
 *   GET /api/v1/task-executions?namespaceId=<id>&page=0&size=20
 *   GET /api/v1/task-executions/<id>             (individual lookup)
 *   GET /api/v1/workflow-executions?namespaceId=<id>
 *
 * Run:
 *   k6 run tests/performance/baseline/execution-status-baseline.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_ID=<uuid>
 */

import http  from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/* ── Custom metrics ─────────────────────────────────────── */
const errorRate    = new Rate('k6_status_errors');
const listLatency  = new Trend('k6_exec_list_latency',   true);
const detailLat    = new Trend('k6_exec_detail_latency', true);
const wfListLat    = new Trend('k6_wf_list_latency',     true);

/* ── Test options ───────────────────────────────────────── */
export const options = {
  stages: [
    { duration: '10s', target: 5  },
    { duration: '30s', target: 10 },
    { duration: '10s', target: 0  },
  ],
  thresholds: {
    http_req_failed:       ['rate<0.02'],
    http_req_duration:     ['p(95)<300', 'p(99)<600'],
    k6_status_errors:      ['rate<0.02'],
    k6_exec_list_latency:  ['p(95)<250'],
    k6_exec_detail_latency:['p(95)<200'],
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

/* Shared state populated on first iteration (best-effort). */
let sampleExecutionId = null;

/* ── Main VU loop ───────────────────────────────────────── */
export default function () {
  if (!NAMESPACE_ID) {
    console.error('NAMESPACE_ID env var is required.');
    sleep(1);
    return;
  }

  /* 1. List task executions (most-common operator view) */
  group('GET /task-executions list', () => {
    const res = http.get(
      `${API_V1}/task-executions?namespaceId=${NAMESPACE_ID}&page=0&size=20`,
      { headers: headers() }
    );
    const ok = check(res, { 'exec list 200': r => r.status === 200 });
    errorRate.add(!ok);
    listLatency.add(res.timings.duration);

    // Capture an ID for individual-lookup tests
    if (ok && !sampleExecutionId) {
      try {
        const content = res.json('content');
        if (content && content.length > 0) sampleExecutionId = content[0].id;
      } catch (_) { /* ignore */ }
    }
    sleep(0.3);
  });

  /* 2. Individual execution detail (only when we have a real ID) */
  if (sampleExecutionId) {
    group('GET /task-executions/{id}', () => {
      const res = http.get(
        `${API_V1}/task-executions/${sampleExecutionId}`,
        { headers: headers() }
      );
      const ok = check(res, { 'exec detail 200': r => r.status === 200 });
      errorRate.add(!ok);
      detailLat.add(res.timings.duration);
      sleep(0.3);
    });
  }

  /* 3. List workflow executions */
  group('GET /workflow-executions list', () => {
    const res = http.get(
      `${API_V1}/workflow-executions?namespaceId=${NAMESPACE_ID}&page=0&size=20`,
      { headers: headers() }
    );
    const ok = check(res, { 'wf list 200': r => r.status === 200 });
    errorRate.add(!ok);
    wfListLat.add(res.timings.duration);
    sleep(0.3);
  });

  sleep(0.5);
}
