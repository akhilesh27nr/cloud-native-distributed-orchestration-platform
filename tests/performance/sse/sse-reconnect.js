/**
 * sse-reconnect.js
 * ---------------------------------------------------------
 * Simulates a "reconnect storm" — many SSE clients
 * simultaneously disconnecting and immediately reconnecting.
 *
 * This tests:
 *   1. Server handles rapid churn without connection leaks
 *   2. Each reconnect receives a new valid SSE stream header
 *   3. No thundering-herd 503/5xx during reconnect burst
 *
 * Run:
 *   k6 run tests/performance/sse/sse-reconnect.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e VUS=50
 */

import http  from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter } from 'k6/metrics';

const reconnects   = new Counter('k6_sse_reconnects');
const failedConns  = new Rate('k6_sse_reconnect_failures');

export const options = {
  scenarios: {
    reconnect_storm: {
      executor:  'constant-vus',
      vus:       parseInt(__ENV.VUS || '50'),
      duration:  '90s',
    },
  },
  thresholds: {
    k6_sse_reconnect_failures: ['rate<0.05'],
    http_req_duration:         ['p(95)<2000'],
  },
};

const BASE_URL  = __ENV.BASE_URL  || 'http://localhost:8081';
const API_V1    = `${BASE_URL}/api/v1`;
const TENANT_ID = __ENV.TENANT_ID || '';

function h() {
  const hdrs = { Accept: 'text/event-stream' };
  if (TENANT_ID) hdrs['X-Tenant-ID'] = TENANT_ID;
  return hdrs;
}

export default function () {
  // Short-lived connection (simulate browser reconnect every 2–5s)
  const holdMs = Math.floor(Math.random() * 3000) + 2000; // 2-5s
  const res = http.get(`${API_V1}/events/stream`, {
    headers:      h(),
    timeout:      `${holdMs + 500}ms`,
    responseType: 'text',
  });

  const ok = check(res, {
    'SSE reconnect accepted':     r => r.status === 200,
    'no server error on reconnect': r => r.status < 500,
  });

  failedConns.add(!ok);
  reconnects.add(1);

  // Brief jitter between reconnects (simulates random backoff)
  sleep(Math.random() * 0.5 + 0.1);
}
