import http from 'k6/http';
import { check } from 'k6';

export const options = {
  scenarios: {
    bulk_submit: {
      executor: 'shared-iterations',
      vus: 1000,
      iterations: 1000000,
      maxDuration: '30m',
    },
  },
};

export default function () {
  const baseUrl = __ENV.BASE_URL || 'http://localhost:8081';
  const url = `${baseUrl}/api/v1/tasks`;
  const payload = JSON.stringify({
    type: 'p2_bulk_load',
    queue: 'default',
    payload: {
      data: 'x'.repeat(256) // 256 byte payload
    },
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-ID': `tenant-${__VU}`,
    },
  };

  const res = http.post(url, payload, params);
  check(res, {
    'is status 201': (r) => r.status === 201,
  });
}
