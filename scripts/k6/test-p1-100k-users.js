import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    constant_request_rate: {
      executor: 'constant-arrival-rate',
      rate: 10000,
      timeUnit: '1s', // 10,000 requests per second
      duration: '5m',
      preAllocatedVUs: 20000,
      maxVUs: 100000,
    },
  },
};

export default function () {
  const baseUrl = __ENV.BASE_URL || 'http://localhost:8081';
  const url = `${baseUrl}/api/v1/tasks`;
  const payload = JSON.stringify({
    type: 'p1_load_test',
    queue: 'default',
    payload: {
      timestamp: new Date().toISOString()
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
