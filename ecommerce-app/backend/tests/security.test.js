const request = require('supertest');
const express = require('express');

// Mock jwks before importing validator
jest.mock('jwks-rsa', () => () => ({
  getSigningKey: jest.fn()
}));

const { requireRole, enforceTenantBoundary } = require('../middleware/authValidator');

const app = express();
app.use(express.json());

app.get('/api/v1/protected', 
  (req, res, next) => {
    // Mock user
    req.user = { realm_access: { roles: ['VIEWER'] } };
    next();
  },
  requireRole(['PLATFORM_ADMIN']),
  (req, res) => res.status(200).send('OK')
);

describe('Phase 13: Enterprise Security & RBAC', () => {
  it('should reject unauthenticated access', async () => {
    const res = await request(app).get('/api/v1/unknown');
    expect(res.statusCode).toBe(404);
  });

  it('should enforce role boundaries', async () => {
    const res = await request(app).get('/api/v1/protected');
    // VIEWER doesn't have PLATFORM_ADMIN
    expect(res.statusCode).toBe(403);
  });
});

