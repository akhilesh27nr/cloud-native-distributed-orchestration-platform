/**
 * routes/sessions.js
 * Customer session management routes.
 *
 * Endpoints:
 *   POST   /api/sessions                    — create or upsert a session
 *   PATCH  /api/sessions/:sessionId         — update activity / status
 *   GET    /api/v1/sessions/active          — list active sessions
 *   GET    /api/v1/sessions/:sessionId      — get session by ID
 *   GET    /api/v1/sessions/:sessionId/activity — session event history
 *   GET    /api/v1/customers/active         — list customers with active sessions
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const { v4: uuidv4 } = require('uuid');
const sessionValidator = require('../middleware/sessionValidator');
const axios = require('axios');
const { requireAuth, enforceTenantBoundary } = require('../middleware/authValidator');
const { getClientMeta, publishToControlPlaneSse, PLATFORM_NAMESPACE_ID } = require('../utils/liveTelemetry');
const TENANT_ID = process.env.PLATFORM_TENANT_ID || process.env.ORCHESTRATOR_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';

function emitSessionEvent(db, eventType, sessionInfo) {
  const eventId = require('crypto').randomUUID();
  const now = new Date().toISOString();
  
  const metadata = {
    authenticationMethod: sessionInfo.authenticationMethod || 'GUEST',
    deviceType: sessionInfo.deviceType || 'UNKNOWN',
    operatingSystem: sessionInfo.operatingSystem || 'Unknown',
    browser: sessionInfo.browser || 'Unknown',
    coarseRegion: sessionInfo.coarseRegion || 'Unknown',
    currentPage: sessionInfo.currentPage || null,
    currentAction: sessionInfo.currentAction || null,
  };
  const payloadStr = JSON.stringify(metadata);

  db.prepare(`
    INSERT INTO customer_events (
      eventId, eventType, tenantId, sourceApplication, sessionId, customerId, timestamp, payload
    ) VALUES (?, ?, ?, 'SHOPSPHERE', ?, ?, ?, ?)
  `).run(eventId, eventType, sessionInfo.tenantId, sessionInfo.sessionId, sessionInfo.customerId || null, now, payloadStr);

  publishToControlPlaneSse({
    eventId,
    eventType,
    tenantId: sessionInfo.tenantId,
    namespaceId: PLATFORM_NAMESPACE_ID,
    sourceApplication: 'SHOPSPHERE',
    sessionId: sessionInfo.sessionId,
    customerId: sessionInfo.customerId || null,
    timestamp: now,
    status: sessionInfo.sessionStatus || 'ACTIVE',
    metadata,
  });
}

module.exports = (db) => {
  const router = express.Router();

  // Create or upsert a session record. Called by frontend on page load / login.
  router.post('/', (req, res, next) => {
    const {
      sessionId,
      customerId,
      guestIdentifier,
      coarseRegion = 'Unknown',
      authenticationMethod = 'GUEST',
      currentPage,
      currentAction,
    } = req.body || {};

    if (!sessionId) {
      return next(new ApiError(400, 'BAD_REQUEST', 'sessionId is required.', 'VALIDATION_FAILED'))
    }

    const clientMeta = getClientMeta(req, req.body || {});
    const { deviceType, browser, operatingSystem } = clientMeta;

    const now = new Date().toISOString();
    const tenantId = req.headers['x-tenant-id'] || TENANT_ID;
    const existing = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ?').get(sessionId);

    if (existing) {
      // Update activity atomically even if tenant or concurrent requests overlap
      db.prepare(`
        UPDATE customer_sessions
        SET lastActivityAt = ?,
            currentPage = COALESCE(?, currentPage),
            currentAction = COALESCE(?, currentAction),
            customerId = COALESCE(?, customerId),
            tenantId = ?,
            deviceType = CASE WHEN deviceType IS NULL OR deviceType = 'UNKNOWN' THEN ? ELSE deviceType END,
            browser = CASE WHEN browser IS NULL OR browser = 'Unknown' THEN ? ELSE browser END,
            operatingSystem = CASE WHEN operatingSystem IS NULL OR operatingSystem = 'Unknown' THEN ? ELSE operatingSystem END,
            loginTime = COALESCE(loginTime, ?),
            authenticationMethod = CASE WHEN ? != 'GUEST' THEN ? ELSE authenticationMethod END,
            sessionStatus = 'ACTIVE'
        WHERE sessionId = ?
      `).run(
        now,
        currentPage || null,
        currentAction || null,
        customerId || null,
        tenantId,
        deviceType,
        browser,
        operatingSystem,
        customerId ? now : null,
        authenticationMethod,
        authenticationMethod,
        sessionId
      );
      return res.json({ sessionId, status: 'updated' });
    }

    // Create or upsert session to avoid race-condition unique constraint errors
    db.prepare(`
      INSERT INTO customer_sessions (
        sessionId, customerId, guestIdentifier, tenantId, loginTime,
        lastActivityAt, currentPage, deviceType, browser, operatingSystem,
        coarseRegion, authenticationMethod, sessionStatus, riskStatus, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'LOW', ?)
      ON CONFLICT(sessionId) DO UPDATE SET
        customerId = COALESCE(excluded.customerId, customer_sessions.customerId),
        guestIdentifier = COALESCE(excluded.guestIdentifier, customer_sessions.guestIdentifier),
        tenantId = excluded.tenantId,
        loginTime = COALESCE(customer_sessions.loginTime, excluded.loginTime),
        lastActivityAt = excluded.lastActivityAt,
        currentPage = COALESCE(excluded.currentPage, customer_sessions.currentPage),
        authenticationMethod = CASE WHEN excluded.authenticationMethod != 'GUEST' THEN excluded.authenticationMethod ELSE customer_sessions.authenticationMethod END,
        sessionStatus = 'ACTIVE'
    `).run(
      sessionId,
      customerId || null,
      guestIdentifier || sessionId,
      tenantId,
      customerId ? now : null, // loginTime only if authenticated
      now,
      currentPage || '/',
      deviceType,
      browser,
      operatingSystem,
      coarseRegion,
      authenticationMethod,
      now
    );

    // Upsert customer record if customerId present
    if (customerId) {
      const existingCustomer = db.prepare('SELECT customerId FROM customers WHERE customerId = ? AND tenantId = ?').get(customerId, tenantId);
      if (!existingCustomer) {
        db.prepare(`
          INSERT INTO customers (customerId, tenantId, accountType, createdAt, lastLoginAt, status)
          VALUES (?, ?, 'REGISTERED', ?, ?, 'ACTIVE')
        `).run(customerId, tenantId, now, now);
      } else {
        db.prepare('UPDATE customers SET lastLoginAt = ? WHERE customerId = ? AND tenantId = ?').run(now, customerId, tenantId);
      }
      
      // Emit USER_LOGGED_IN if it's an authenticated session
      if ((!existing || !existing.customerId) && customerId) {
         emitSessionEvent(db, 'USER_LOGGED_IN', {
           sessionId,
           customerId,
           tenantId,
           authenticationMethod,
           deviceType,
           browser,
           operatingSystem,
           coarseRegion
         });
      }
    }

    res.status(201).json({ sessionId, status: 'created' });
  });

  // ─── PATCH /api/sessions/:sessionId ──────────────────────────────────────
  // Update session activity, page, action, or status.
  router.patch('/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const { currentPage, currentAction, sessionStatus, customerId } = req.body || {};
    const now = new Date().toISOString();
    const tenantId = req.headers['x-tenant-id'] || TENANT_ID;
    const { closeConnectionsForSession } = require('../utils/sseTracker');
    const clientMeta = getClientMeta(req, req.body || {});

    const session = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ?').get(sessionId);
    if (!session) {
      // Auto-create minimal session record atomically
      db.prepare(`
        INSERT INTO customer_sessions (sessionId, customerId, tenantId, lastActivityAt, currentPage, currentAction, deviceType, browser, operatingSystem, sessionStatus, riskStatus, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'LOW', ?)
        ON CONFLICT(sessionId) DO UPDATE SET
          customerId = COALESCE(excluded.customerId, customer_sessions.customerId),
          lastActivityAt = excluded.lastActivityAt,
          currentPage = COALESCE(excluded.currentPage, customer_sessions.currentPage),
          currentAction = COALESCE(excluded.currentAction, customer_sessions.currentAction),
          sessionStatus = 'ACTIVE'
      `).run(sessionId, customerId || null, tenantId, now, currentPage || '/', currentAction || null, clientMeta.deviceType, clientMeta.browser, clientMeta.operatingSystem, now);
      return res.json({ sessionId, status: 'created' });
    }

    const newStatus = sessionStatus || 'ACTIVE';
    const nextPage = currentPage || session.currentPage;
    const nextAction = currentAction || session.currentAction;
    
    let logoutTime = session.logoutTime;
    if (newStatus === 'LOGGED_OUT' && session.sessionStatus !== 'LOGGED_OUT') {
      logoutTime = now;
      closeConnectionsForSession(sessionId);
      
      emitSessionEvent(db, 'USER_LOGGED_OUT', {
        sessionId: session.sessionId,
        customerId: session.customerId,
        tenantId: session.tenantId,
        authenticationMethod: session.authenticationMethod,
        deviceType: clientMeta.deviceType || session.deviceType,
        browser: clientMeta.browser || session.browser,
        operatingSystem: clientMeta.operatingSystem || session.operatingSystem,
        coarseRegion: session.coarseRegion
      });
    }

    db.prepare(`
      UPDATE customer_sessions
      SET lastActivityAt = ?,
          customerId = COALESCE(?, customerId),
          currentPage = ?,
          currentAction = ?,
          deviceType = CASE WHEN deviceType IS NULL OR deviceType = 'UNKNOWN' THEN ? ELSE deviceType END,
          browser = CASE WHEN browser IS NULL OR browser = 'Unknown' THEN ? ELSE browser END,
          operatingSystem = CASE WHEN operatingSystem IS NULL OR operatingSystem = 'Unknown' THEN ? ELSE operatingSystem END,
          sessionStatus = ?,
          logoutTime = ?
      WHERE sessionId = ? AND tenantId = ?
    `).run(now, customerId || null, nextPage, nextAction, clientMeta.deviceType, clientMeta.browser, clientMeta.operatingSystem, newStatus, logoutTime, sessionId, tenantId);

    if (newStatus === 'ACTIVE' && (currentPage || currentAction)) {
      publishToControlPlaneSse({
        eventId: require('crypto').randomUUID(),
        eventType: 'SESSION_ACTIVITY',
        tenantId,
        namespaceId: PLATFORM_NAMESPACE_ID,
        sourceApplication: 'SHOPSPHERE',
        sessionId,
        customerId: customerId || session.customerId || null,
        status: 'ACTIVE',
        timestamp: now,
        metadata: { currentPage: nextPage, currentAction: nextAction, ...clientMeta },
      });
    }

    res.json({ sessionId, status: 'updated' });
  });

  // ─── DELETE /api/sessions/:sessionId ─────────────────────────────────────
  // Admin or user invalidating a session
  router.delete('/:sessionId', requireAuth(db), enforceTenantBoundary, (req, res, next) => {
    const { sessionId } = req.params;
    const now = new Date().toISOString();
    const tenantId = req.headers['x-tenant-id'] || TENANT_ID;
    const { closeConnectionsForSession } = require('../utils/sseTracker');

    const session = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
    if (!session) {
      return next(new ApiError(404, 'NOT_FOUND', 'Session not found.', 'RESOURCE_NOT_FOUND'));
    }

    db.prepare(`
      UPDATE customer_sessions
      SET sessionStatus = 'INVALIDATED', logoutTime = ?, riskStatus = 'HIGH'
      WHERE sessionId = ? AND tenantId = ?
    `).run(now, sessionId, tenantId);

    closeConnectionsForSession(sessionId);

    // Emit SECURITY_AUDIT event
    emitSessionEvent(db, 'SECURITY_AUDIT', {
      sessionId: session.sessionId,
      customerId: session.customerId,
      tenantId: session.tenantId,
      authenticationMethod: session.authenticationMethod,
      deviceType: session.deviceType,
      browser: session.browser,
      operatingSystem: session.operatingSystem,
      coarseRegion: session.coarseRegion
    });

    res.json({ sessionId, status: 'invalidated' });
  });

  router.use(sessionValidator(db));
  router.use(require('../middleware/authValidator').optionalAuth(db));

  function isOperator(req) {
    if (req.user) {
      const roles = req.user.realm_access?.roles || [];
      if (roles.includes('PLATFORM_ADMIN') || roles.includes('OPERATOR')) {
        return true;
      }
    }
    return false;
  }

  // ─── GET /api/v1/sessions/active ─────────────────────────────────────────
  router.get('/active', (req, res, next) => {
    const { page = 0, size = 100, namespaceId } = req.query;
    const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const tenantId = req.tenantId || TENANT_ID;

    let query = `
      SELECT s.sessionId, s.customerId, s.sessionStatus, s.lastActivityAt, s.currentPage, s.currentAction,
             s.deviceType, s.browser, s.operatingSystem, s.coarseRegion, s.riskStatus,
             c.displayName, c.maskedEmail, c.maskedPhone, c.accountType
      FROM customer_sessions s
      LEFT JOIN customers c ON s.customerId = c.customerId AND s.tenantId = c.tenantId
      WHERE s.sessionStatus = 'ACTIVE' AND s.lastActivityAt >= ? AND s.tenantId = ?
    `;
    const params = [cutoff, tenantId];

    if (namespaceId) {
      query += ` AND s.namespaceId = ?`;
      params.push(namespaceId);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as count FROM (${query})`).get(...params);
    const totalItems = countRow.count;

    const p = parseInt(page);
    const s = parseInt(size);

    query += ` ORDER BY s.lastActivityAt DESC LIMIT ? OFFSET ?`;
    params.push(s, p * s);

    const sessions = db.prepare(query).all(...params);

    // Enrich with cart items and active orders for the dashboard
    const enrichedSessions = sessions.map(session => {
      const cartItems = db.prepare(
        'SELECT productId, productNameSnapshot AS productName, quantity, ROUND(COALESCE(lineTotal, 0), 2) AS lineTotal FROM cart_items WHERE sessionId = ?'
      ).all(session.sessionId);
      const activeOrder = session.customerId
        ? db.prepare(
            'SELECT orderId, orderNumber, orderStatus, workflowStatus, packingStatus, deliveryStatus, ROUND(COALESCE(totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount FROM orders WHERE (sessionId = ? OR customerId = ?) AND tenantId = ? ORDER BY createdAt DESC LIMIT 1'
          ).get(session.sessionId, session.customerId, tenantId)
        : db.prepare(
            'SELECT orderId, orderNumber, orderStatus, workflowStatus, packingStatus, deliveryStatus, ROUND(COALESCE(totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount FROM orders WHERE sessionId = ? AND tenantId = ? ORDER BY createdAt DESC LIMIT 1'
          ).get(session.sessionId, tenantId);
      
      const cartSummary = {
        itemCount: cartItems.length,
        total: cartItems.reduce((acc, item) => acc + item.lineTotal, 0)
      };

      return {
        sessionId: session.sessionId,
        customerId: session.customerId || null,
        displayName: session.displayName || (session.customerId ? session.customerId : 'Guest User'),
        maskedEmail: session.maskedEmail || 'anonymous',
        accountType: session.accountType || (session.customerId ? 'REGISTERED' : 'GUEST'),
        sessionStatus: session.sessionStatus,
        currentAction: session.currentAction,
        lastActivityAt: session.lastActivityAt,
        currentPage: session.currentPage,
        deviceType: session.deviceType,
        browser: session.browser,
        operatingSystem: session.operatingSystem,
        cartItems,
        activeOrder: activeOrder || null,
        customer: session.displayName ? {
          displayName: session.displayName,
          email: session.maskedEmail,
          phone: session.maskedPhone,
          accountType: session.accountType
        } : null,
        status: session.sessionStatus,
        lastMeaningfulAction: session.currentAction,
        lastActivityTime: session.lastActivityAt,
        device: session.deviceType,
        coarseRegion: session.coarseRegion,
        cartSummary,
        currentOrder: activeOrder || null,
        riskStatus: session.riskStatus
      };
    });

    res.json({
      items: enrichedSessions,
      page: p,
      size: s,
      totalItems,
      totalPages: Math.ceil(totalItems / s)
    });
  });

  // ─── GET /api/v1/sessions/:sessionId ─────────────────────────────────────
  router.get('/:sessionId', (req, res, next) => {
    if (req.params.sessionId === 'active') return; // handled above
    const tenantId = req.tenantId || TENANT_ID;
    const session = db.prepare(`
      SELECT s.*, c.displayName, c.maskedEmail, c.accountType
      FROM customer_sessions s
      LEFT JOIN customers c ON s.customerId = c.customerId AND s.tenantId = c.tenantId
      WHERE s.sessionId = ? AND s.tenantId = ?
    `).get(req.params.sessionId, tenantId);
    if (!session) return next(new ApiError(404, 'NOT_FOUND', 'Session not found.', 'RESOURCE_NOT_FOUND'))
    res.json(session);
  });

  // ─── GET /api/v1/sessions/:sessionId/activity ────────────────────────────
  router.get('/:sessionId/activity', (req, res, next) => {
    if (!isOperator(req)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Operator access required to view session activity.', 'ACCESS_DENIED'));
    }

    const { eventType, startDate, endDate, page = 0, size = 100 } = req.query;
    const tenantId = req.tenantId || TENANT_ID;
    
    let query = `SELECT * FROM customer_events WHERE sessionId = ? AND tenantId = ?`;
    const params = [req.params.sessionId, tenantId];

    if (eventType) {
      query += ` AND eventType = ?`;
      params.push(eventType);
    }
    if (startDate) {
      query += ` AND timestamp >= ?`;
      params.push(startDate);
    }
    if (endDate) {
      query += ` AND timestamp <= ?`;
      params.push(endDate);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as count FROM (${query})`).get(...params);
    const totalItems = countRow.count;

    const p = parseInt(page);
    const s = parseInt(size);

    query += ` ORDER BY timestamp DESC LIMIT ? OFFSET ?`;
    params.push(s, p * s);

    const events = db.prepare(query).all(...params);

    res.json({
      items: events,
      page: p,
      size: s,
      totalItems,
      totalPages: Math.ceil(totalItems / s)
    });
  });

  return router;
};
