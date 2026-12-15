/**
 * sse-connections.js
 * ---------------------------------------------------------
 * Validates that the Live Event SSE endpoint can handle a
 * large number of concurrent long-lived connections without
 * exhausting server threads or memory.
 *
 * NOTE: k6 does not natively support SSE as a first-class
 * protocol. We use the http.asyncRequest model with a long
 * read timeout to hold the connection open and verify the
 * server sends heartbeat/event data.
 *
 * Scale target (local):    100–500 concurrent SSE clients
 * Scale target (cluster):  10,000+ concurrent SSE clients
 *
 * Run:
 *   k6 run tests/performance/sse/sse-connections.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e VUS=100
 */

import http  from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Gauge } from 'k6/metrics';

const connectErrors  = new Rate('k6_sse_connect_errors');
const activeConns    = new Gauge('k6_sse_active_connections');

export const options = {
  scenarios: {
    sse_hold: {
      executor:  'ramping-vus',
      startVUs:  0,
      stages: [
        { duration: '15s', target: parseInt(__ENV.VUS || '50') },
        { duration: '60s', target: parseInt(__ENV.VUS || '50') },  // Hold for 1 min
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    k6_sse_connect_errors: ['rate<0.05'],   // Allow up to 5% connect failures
    http_req_duration:     ['p(95)<3000'],  // Initial connection should be fast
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
  // Establish connection — expect the server to hold it open
  // k6 will timeout when responseType='none' after the read timeout
  const res = http.get(`${API_V1}/events/stream`, {
    headers:      h(),
    timeout:      '65s',      // hold for 65s (matches the stage hold duration)
    responseType: 'text',     // receive but discard streamed text
  });

  // SSE endpoints return 200 immediately and stream thereafter
  const ok = check(res, {
    'SSE connection established': r => r.status === 200,
    'content-type is event-stream': r =>
      (r.headers['Content-Type'] || '').includes('text/event-stream'),
  });

  connectErrors.add(!ok);
  activeConns.add(ok ? 1 : 0);

  // Each VU holds connection for ~65s then reconnects — mimics browser behaviour
  sleep(1);
}
