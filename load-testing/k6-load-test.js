import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 20 }, // Ramp up to 20 users
    { duration: '15s', target: 20 }, // Hold 20 users
    { duration: '5s', target: 0 },  // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests must complete below 500ms
  },
};

const BASE_URL = __ENV.SHOPSPHERE_URL || 'http://localhost:3001';
const CONTROL_PLANE_URL = __ENV.CONTROL_PLANE_URL || 'http://localhost:8081';

export default function () {
  // 1. Browse Products
  let res = http.get(`${BASE_URL}/api/v1/products`);
  check(res, { 'status is 200': (r) => r.status === 200 });

  // 2. Checkout
  const payload = JSON.stringify({
    items: [{ productId: '1', quantity: 1 }],
    paymentMethod: 'CREDIT_CARD',
    shippingAddress: 'Load Test Ave'
  });
  
  const headers = { 'Content-Type': 'application/json', 'X-Tenant-ID': 'load-tenant' };
  
  let orderRes = http.post(`${BASE_URL}/api/v1/orders`, payload, { headers });
  check(orderRes, { 'order accepted': (r) => r.status === 202 || r.status === 201 });

  // 3. Control Plane Health
  let healthRes = http.get(`${CONTROL_PLANE_URL}/actuator/health`);
  check(healthRes, { 'control plane is up': (r) => r.status === 200 });

  sleep(1); // User think time
}
