const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { ApiError } = require('../middleware/errorHandler');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const { maskEmail, maskPhone } = require('../utils/privacy');
const {
  touchCustomerSession,
  publishToControlPlaneSse,
  PLATFORM_NAMESPACE_ID,
} = require('../utils/liveTelemetry');

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const CUSTOMER_JWT_SECRET = process.env.CUSTOMER_JWT_SECRET || 'shopsphere-customer-dev-secret-change-in-prod';

const failedAttempts = new Map();

function getClientIp(req) {
  return req.headers['x-forwarded-for'] || req.socket.remoteAddress;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const keyBuf = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function signCustomerToken(customer) {
  return jwt.sign(
    {
      sub: customer.customerId,
      customerId: customer.customerId,
      email: customer.email,
      name: customer.displayName,
      role: 'CUSTOMER',
      tenantId: customer.tenantId,
    },
    CUSTOMER_JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function verifyCustomerToken(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, CUSTOMER_JWT_SECRET);
    if (decoded && decoded.role === 'CUSTOMER' && decoded.customerId) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}

function extractCustomerFromRequest(req) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return verifyCustomerToken(auth.slice(7).trim());
}

function emitSecurityEvent(db, eventType, tenantId, payload, customerId = null, sessionId = null) {
  const eventId = uuidv4();
  const now = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO customer_events (
        eventId, eventType, tenantId, sourceApplication, sessionId, customerId, timestamp, payload
      ) VALUES (?, ?, ?, 'SHOPSPHERE', ?, ?, ?, ?)
    `).run(eventId, eventType, tenantId, sessionId, customerId, now, JSON.stringify(payload));
  } catch (e) {
    console.warn('[Auth] Failed inserting customer_events:', e.message);
  }

  publishToControlPlaneSse({
    eventId,
    eventType,
    tenantId,
    namespaceId: PLATFORM_NAMESPACE_ID,
    sourceApplication: 'SHOPSPHERE',
    sessionId,
    customerId,
    timestamp: now,
    status: eventType === 'AUTH_SUCCESS' ? 'SUCCEEDED' : 'ALERT',
    metadata: payload,
  }, payload?.correlationId || 'N/A');
}

function bindCustomerSession(db, sessionId, tenantId, customerId, req = null, action = 'Signed In') {
  if (!sessionId || !customerId) return;
  touchCustomerSession(db, {
    sessionId,
    tenantId,
    customerId,
    currentAction: action,
    authenticationMethod: 'CUSTOMER_PASSWORD',
    req,
  });
}

function formatCustomerDto(row) {
  return {
    customerId: row.customerId,
    fullName: row.displayName,
    email: row.email || row.maskedEmail,
    phone: row.phone || row.maskedPhone || '',
    accountType: row.accountType,
    createdAt: row.createdAt,
    lastLoginAt: row.lastLoginAt,
  };
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone) {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

module.exports = (db) => {
  const router = express.Router();

  function requireCustomer(req, res, next) {
    const decoded = extractCustomerFromRequest(req);
    if (!decoded) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Please sign in to your customer account.', 'UNAUTHORIZED'));
    }
    const customer = db.prepare('SELECT * FROM customers WHERE customerId = ?').get(decoded.customerId);
    if (!customer) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Customer account not found.', 'UNAUTHORIZED'));
    }
    req.customer = customer;
    next();
  }

  // POST /api/v1/auth/register
  router.post('/register', (req, res, next) => {
    const { fullName = '', email = '', phone = '', password = '' } = req.body || {};
    const tenantId = req.headers['x-tenant-id'] || PLATFORM_TENANT_ID;
    const sessionId = req.headers['x-session-id'] || null;

    if (String(fullName).trim().length < 2) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Full name must be at least 2 characters.', 'VALIDATION_FAILED'));
    }
    if (!isValidEmail(email)) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Please provide a valid email address.', 'VALIDATION_FAILED'));
    }
    if (!isValidPhone(phone)) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Please provide a valid 10-digit phone number.', 'VALIDATION_FAILED'));
    }
    if (typeof password !== 'string' || password.length < 6) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Password must be at least 6 characters long.', 'VALIDATION_FAILED'));
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = String(fullName).trim();
    const cleanPhone = String(phone).trim();

    const existing = db.prepare(
      'SELECT customerId FROM customers WHERE LOWER(email) = ? AND tenantId = ?'
    ).get(cleanEmail, tenantId);
    if (existing) {
      return next(new ApiError(409, 'CONFLICT', 'An account with this email already exists.', 'CONFLICT_ERROR'));
    }

    const customerId = uuidv4();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO customers (
        customerId, tenantId, displayName, email, phone, maskedEmail, maskedPhone,
        passwordHash, accountType, createdAt, updatedAt, lastLoginAt, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'REGISTERED', ?, ?, ?, 'ACTIVE')
    `).run(
      customerId,
      tenantId,
      cleanName,
      cleanEmail,
      cleanPhone,
      maskEmail(cleanEmail),
      maskPhone(cleanPhone),
      passwordHash,
      now,
      now,
      now
    );

    bindCustomerSession(db, sessionId, tenantId, customerId, req, 'Created Account');
    const customer = db.prepare('SELECT * FROM customers WHERE customerId = ?').get(customerId);
    const token = signCustomerToken(customer);

    emitSecurityEvent(db, 'AUTH_SUCCESS', tenantId, {
      action: 'Customer Registered',
      email: maskEmail(cleanEmail),
      ipAddress: getClientIp(req),
    }, customerId, sessionId);

    res.status(201).json({
      status: 'success',
      token,
      username: customer.displayName,
      customer: formatCustomerDto(customer),
    });
  });

  // POST /api/v1/auth/login
  router.post('/login', (req, res, next) => {
    const { email, username, password } = req.body || {};
    const identifier = String(email || username || '').trim().toLowerCase();
    const ip = getClientIp(req);
    const tenantId = req.headers['x-tenant-id'] || PLATFORM_TENANT_ID;
    const sessionId = req.headers['x-session-id'] || null;

    if (!identifier || !password) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Email and password are required.', 'VALIDATION_FAILED'));
    }

    const attemptKey = `${tenantId}:${ip}:${identifier}`;
    const attempts = failedAttempts.get(attemptKey) || { count: 0, firstAttempt: Date.now() };
    if (Date.now() - attempts.firstAttempt > 15 * 60 * 1000) {
      attempts.count = 0;
      attempts.firstAttempt = Date.now();
    }

    if (attempts.count >= 5) {
      emitSecurityEvent(db, 'SECURITY_INCIDENT', tenantId, {
        action: 'Login Burst Detected',
        username: maskEmail(identifier),
        ipAddress: ip,
        reason: 'Too many failed login attempts',
      }, null, sessionId);
      return next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many failed login attempts. Please try again later.', 'RATE_LIMITED'));
    }

    const customer = db.prepare(
      'SELECT * FROM customers WHERE LOWER(email) = ? AND tenantId = ? AND passwordHash IS NOT NULL'
    ).get(identifier, tenantId);

    if (!customer || !verifyPassword(password, customer.passwordHash)) {
      attempts.count++;
      failedAttempts.set(attemptKey, attempts);
      emitSecurityEvent(db, 'AUTH_FAILURE', tenantId, {
        action: 'Failed Login',
        username: maskEmail(identifier),
        ipAddress: ip,
        reason: 'Invalid Credentials',
        attemptCount: attempts.count,
      }, customer ? customer.customerId : null, sessionId);
      return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password.', 'UNAUTHORIZED'));
    }

    failedAttempts.delete(attemptKey);
    const now = new Date().toISOString();
    db.prepare('UPDATE customers SET lastLoginAt = ?, updatedAt = ? WHERE customerId = ?').run(now, now, customer.customerId);
    bindCustomerSession(db, sessionId, tenantId, customer.customerId, req, 'Signed In');

    const updated = db.prepare('SELECT * FROM customers WHERE customerId = ?').get(customer.customerId);
    const token = signCustomerToken(updated);

    emitSecurityEvent(db, 'AUTH_SUCCESS', tenantId, {
      action: 'Successful Login',
      email: maskEmail(updated.email),
      ipAddress: ip,
    }, updated.customerId, sessionId);

    res.json({
      status: 'success',
      token,
      username: updated.displayName,
      customer: formatCustomerDto(updated),
    });
  });

  // GET /api/v1/auth/me
  router.get('/me', requireCustomer, (req, res) => {
    res.json({ customer: formatCustomerDto(req.customer) });
  });

  // PATCH /api/v1/auth/profile
  router.patch('/profile', requireCustomer, (req, res, next) => {
    const { fullName, phone } = req.body || {};
    const cleanName = fullName !== undefined ? String(fullName).trim() : req.customer.displayName;
    const cleanPhone = phone !== undefined ? String(phone).trim() : (req.customer.phone || '');

    if (cleanName.length < 2) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Full name must be at least 2 characters.', 'VALIDATION_FAILED'));
    }
    if (!isValidPhone(cleanPhone)) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Please provide a valid 10-digit phone number.', 'VALIDATION_FAILED'));
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE customers
      SET displayName = ?, phone = ?, maskedPhone = ?, updatedAt = ?
      WHERE customerId = ?
    `).run(cleanName, cleanPhone, maskPhone(cleanPhone), now, req.customer.customerId);

    const updated = db.prepare('SELECT * FROM customers WHERE customerId = ?').get(req.customer.customerId);
    res.json({ customer: formatCustomerDto(updated) });
  });

  // GET /api/v1/auth/addresses
  router.get('/addresses', requireCustomer, (req, res) => {
    const addresses = db.prepare(
      'SELECT * FROM customer_addresses WHERE customerId = ? ORDER BY isDefault DESC, updatedAt DESC'
    ).all(req.customer.customerId);
    res.json({ items: addresses });
  });

  // POST /api/v1/auth/addresses
  router.post('/addresses', requireCustomer, (req, res, next) => {
    const {
      fullName = '',
      phone = '',
      addressLine1 = '',
      addressLine2 = '',
      city = '',
      state = '',
      pinCode = '',
      label = 'Home',
      isDefault = false,
    } = req.body || {};

    if (String(fullName).trim().length < 2 || !isValidPhone(phone) || String(addressLine1).trim().length < 5 || !String(city).trim() || !String(state).trim() || !/^\d{5,6}$/.test(String(pinCode).trim())) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Please fill out all address fields validly (including a 5-6 digit PIN code and 10-digit phone).', 'VALIDATION_FAILED'));
    }

    const addressId = uuidv4();
    const now = new Date().toISOString();
    db.transaction(() => {
      if (isDefault) {
        db.prepare('UPDATE customer_addresses SET isDefault = 0 WHERE customerId = ?').run(req.customer.customerId);
      }
      db.prepare(`
        INSERT INTO customer_addresses (
          addressId, customerId, fullName, phone, addressLine1, addressLine2, city, state, pinCode, label, isDefault, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        addressId,
        req.customer.customerId,
        String(fullName).trim(),
        String(phone).trim(),
        String(addressLine1).trim(),
        String(addressLine2 || '').trim(),
        String(city).trim(),
        String(state).trim(),
        String(pinCode).trim(),
        String(label || 'Home').trim(),
        isDefault ? 1 : 0,
        now,
        now
      );
    })();

    const created = db.prepare('SELECT * FROM customer_addresses WHERE addressId = ?').get(addressId);
    res.status(201).json({ address: created });
  });

  // DELETE /api/v1/auth/addresses/:addressId
  router.delete('/addresses/:addressId', requireCustomer, (req, res, next) => {
    const resDel = db.prepare('DELETE FROM customer_addresses WHERE addressId = ? AND customerId = ?').run(
      req.params.addressId,
      req.customer.customerId
    );
    if (resDel.changes === 0) {
      return next(new ApiError(404, 'NOT_FOUND', 'Address not found.', 'RESOURCE_NOT_FOUND'));
    }
    res.json({ deleted: true });
  });

  return router;
};

module.exports.extractCustomerFromRequest = extractCustomerFromRequest;
