const request = require('supertest');
const express = require('express');

// Mock out dependencies
jest.mock('jose', () => ({}));
jest.mock('jwks-rsa', () => () => ({ getSigningKey: jest.fn() }));

// We'll mock the database so we can test the idempotency logic natively
const mockDb = {
  prepare: jest.fn()
};

// Simple proxy app to test our idempotency middleware
const app = express();
app.use(express.json());

const { requireIdempotency } = require('../middleware/idempotencyMiddleware');
const { isValidTransition } = require('../utils/orderStateMachine');

app.post('/api/v1/checkout', requireIdempotency(mockDb), (req, res) => {
  res.status(200).json({ success: true, orderId: 'test-order-123' });
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ error: err.errorType || err.message });
});

describe('Phase 14: Enterprise Data Integrity', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Order State Machine', () => {
    it('should reject invalid transitions (e.g. DELIVERED -> PAYMENT_PENDING)', () => {
      expect(isValidTransition('DELIVERED', 'PAYMENT_PENDING')).toBe(false);
    });

    it('should allow valid transitions (e.g. ORDER_CREATED -> VALIDATING)', () => {
      expect(isValidTransition('ORDER_CREATED', 'VALIDATING')).toBe(true);
    });
  });

  describe('Idempotency Middleware', () => {
    it('should reject requests without Idempotency-Key header', async () => {
      const res = await request(app).post('/api/v1/checkout').send({ items: [] });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('Idempotency-Key header is required.');
    });

    it('should allow request and return response if no existing key found', async () => {
      // Return null to simulate no existing key
      mockDb.prepare.mockReturnValue({ get: jest.fn().mockReturnValue(null), run: jest.fn() });

      const res = await request(app)
        .post('/api/v1/checkout')
        .set('Idempotency-Key', 'test-key')
        .send({ amount: 100 });
      
      expect(res.statusCode).toBe(200);
      expect(res.body.orderId).toBe('test-order-123');
    });

    it('should return cached response if key is already COMPLETED', async () => {
      const cachedResponse = { success: true, orderId: 'cached-order-999' };
      
      mockDb.prepare.mockReturnValue({
        get: jest.fn().mockReturnValue({
          status: 'COMPLETED',
          responseBody: JSON.stringify(cachedResponse),
          // We must match payload fingerprint to avoid conflict
          payloadFingerprint: require('crypto').createHash('sha256').update(JSON.stringify({ amount: 100 })).digest('hex')
        })
      });

      const res = await request(app)
        .post('/api/v1/checkout')
        .set('Idempotency-Key', 'completed-key')
        .send({ amount: 100 });

      expect(res.statusCode).toBe(200);
      expect(res.body.orderId).toBe('cached-order-999');
    });
    
    it('should reject if payload changes for same key', async () => {
      mockDb.prepare.mockReturnValue({
        get: jest.fn().mockReturnValue({
          status: 'COMPLETED',
          payloadFingerprint: 'different-fingerprint'
        })
      });

      const res = await request(app)
        .post('/api/v1/checkout')
        .set('Idempotency-Key', 'conflict-key')
        .send({ amount: 500 });

      expect(res.statusCode).toBe(409); // CONFLICT
    });
  });
});
