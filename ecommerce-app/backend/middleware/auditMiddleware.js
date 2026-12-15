const { db } = require('../db');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

function getClientIp(req) {
  return req.headers['x-forwarded-for'] || req.socket.remoteAddress;
}

/**
 * Middleware to audit high-risk or privileged actions.
 * Usage: router.post('/sensitive-action', auditMiddleware('Manual Package Approval'), handler);
 */
function auditMiddleware(actionName) {
  return (req, res, next) => {
    // We want to capture the outcome, so we hook into res.on('finish')
    res.on('finish', () => {
      const outcome = (res.statusCode >= 200 && res.statusCode < 400) ? 'SUCCESS' : 'FAILURE';
      const actor = req.user ? (req.user.sub || req.user.preferred_username || 'unknown_user') : 'anonymous';
      const tenantId = req.tenantId || PLATFORM_TENANT_ID;
      const namespaceId = req.namespaceId || 'default';
      
      const payload = {
        action: actionName,
        resource: req.originalUrl,
        method: req.method,
        actor,
        outcome,
        ipAddress: getClientIp(req),
        correlationId: req.correlationId || null,
        statusCode: res.statusCode,
      };

      const eventId = uuidv4();
      const now = new Date().toISOString();

      try {
        db.prepare(`
          INSERT INTO customer_events (
            eventId, eventType, tenantId, sourceApplication, sessionId, customerId, timestamp, payload
          ) VALUES (?, 'SECURITY_AUDIT', ?, 'SHOPSPHERE', NULL, ?, ?, ?)
        `).run(eventId, tenantId, actor, now, JSON.stringify(payload));
      } catch (err) {
        console.error('[AuditMiddleware] Failed to write audit event to sqlite', err);
      }

      // Relay to Orchestrator Trace/Event tracking if configured
      const eventPayload = {
        eventId,
        eventType: 'SECURITY_AUDIT',
        tenantId,
        namespaceId,
        sourceApplication: 'SHOPSPHERE',
        timestamp: now,
        metadata: payload
      };

      axios.post(
        `${ORCHESTRATOR_URL}/api/v1/events/track`,
        { input: JSON.stringify(eventPayload) },
        { headers: { 'X-Tenant-ID': tenantId, 'X-Correlation-ID': req.correlationId || 'N/A' }, timeout: 2000 }
      ).catch(() => {});
    });

    next();
  };
}

module.exports = { auditMiddleware };
