/**
 * middleware/sessionValidator.js
 * Validates session ownership, checks expiration, and updates idle states.
 */
const { ApiError } = require('./errorHandler');
const { closeConnectionsForSession } = require('../utils/sseTracker');

const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const EXPIRE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

module.exports = (db) => {
  return (req, res, next) => {
    // We expect x-session-id for customers. Operators might just use JWT.
    const sessionId = req.headers['x-session-id'] || req.query.sessionId;
    const authHeader = req.headers['authorization'];
    const tenantId = req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';

    req.tenantId = tenantId;

    if (!sessionId) {
      // If there's no sessionId (e.g. Dashboard without session), we allow it if they have a valid JWT.
      // But for this requirement, we focus on customer_sessions.
      return next(); 
    }

    const session = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);

    if (!session) {
      return next(new ApiError(404, 'NOT_FOUND', 'Session not found.', 'RESOURCE_NOT_FOUND'));
    }

    if (session.sessionStatus === 'LOGGED_OUT') {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Session is logged out.', 'UNAUTHORIZED'));
    }

    if (session.sessionStatus === 'EXPIRED') {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Session has expired.', 'UNAUTHORIZED'));
    }

    const nowMs = Date.now();
    const lastActivityMs = new Date(session.lastActivityAt).getTime();
    const ageMs = nowMs - lastActivityMs;

    // Check expiration
    if (ageMs > EXPIRE_TIMEOUT_MS) {
      db.prepare("UPDATE customer_sessions SET sessionStatus = 'EXPIRED' WHERE sessionId = ?").run(sessionId);
      closeConnectionsForSession(sessionId);
      return next(new ApiError(401, 'UNAUTHORIZED', 'Session has expired due to inactivity.', 'UNAUTHORIZED'));
    }

    // Check idle
    if (ageMs > IDLE_TIMEOUT_MS && session.sessionStatus !== 'IDLE') {
      db.prepare("UPDATE customer_sessions SET sessionStatus = 'IDLE' WHERE sessionId = ?").run(sessionId);
    }

    // Transition back to ACTIVE if it was IDLE (this will be committed later in the request lifecycle or next activity, but we can do it here)
    if (ageMs <= IDLE_TIMEOUT_MS && session.sessionStatus === 'IDLE') {
      db.prepare("UPDATE customer_sessions SET sessionStatus = 'ACTIVE', lastActivityAt = ? WHERE sessionId = ?").run(new Date().toISOString(), sessionId);
    }

    // Ownership Validation:
    // Decode JWT from Authorization header to find customerId
    let reqCustomerId = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const payloadBase64 = token.split('.')[1];
        const payloadStr = Buffer.from(payloadBase64, 'base64').toString('utf8');
        const payload = JSON.parse(payloadStr);
        reqCustomerId = payload.sub;
      } catch (e) {
        console.warn('Failed to parse JWT in sessionValidator');
      }
    }

    if (reqCustomerId && session.customerId && session.customerId !== reqCustomerId) {
      return next(new ApiError(403, 'FORBIDDEN', 'Session ownership mismatch.', 'ACCESS_DENIED'));
    }

    req.session = session;
    next();
  };
};
