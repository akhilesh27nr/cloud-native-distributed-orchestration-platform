const crypto = require('crypto');
const path = require('path');
const { ApiError } = require('./errorHandler');

function getDefaultNamespaceId() {
  if (process.env.PLATFORM_NAMESPACE_ID) return process.env.PLATFORM_NAMESPACE_ID;
  try {
    const cfg = require(path.join(__dirname, '..', 'orchestrator-config.json'));
    if (cfg && cfg.namespaceId) return cfg.namespaceId;
  } catch (e) {}
  return 'default';
}

function requireIdempotency(db) {
  return (req, res, next) => {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Idempotency-Key header is required.', 'VALIDATION_FAILED'));
    }

    const tenantId = req.tenantId || req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
    const namespaceId = req.namespaceId || req.headers['x-namespace-id'] || getDefaultNamespaceId();
    const payloadFingerprint = crypto.createHash('sha256').update(JSON.stringify(req.body)).digest('hex');

    const existingKey = db.prepare('SELECT * FROM idempotency_keys WHERE idempotencyKey = ? AND tenantId = ? AND namespaceId = ?').get(idempotencyKey, tenantId, namespaceId);
    
    if (existingKey) {
      if (existingKey.payloadFingerprint && existingKey.payloadFingerprint !== payloadFingerprint) {
        return next(new ApiError(409, 'CONFLICT', 'Idempotency key reused with a different payload.', 'CONFLICT_ERROR'));
      }
      if (existingKey.status === 'COMPLETED' && existingKey.responseBody) {
        return res.status(200).json(JSON.parse(existingKey.responseBody));
      } else if (existingKey.status === 'FAILED') {
        return next(new ApiError(422, 'UNPROCESSABLE_ENTITY', 'Previous request failed. ' + (existingKey.failureDetails || ''), 'CHECKOUT_FAILED'));
      } else {
        return next(new ApiError(409, 'CONFLICT', 'Concurrent request in progress.', 'CONFLICT_ERROR'));
      }
    }

    // Attach fingerprint to request so the route handler can save it
    req.idempotencyPayloadFingerprint = payloadFingerprint;
    req.idempotencyKey = idempotencyKey;

    // Hook into res.json to automatically record COMPLETED status if successful
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          db.prepare(`
            UPDATE idempotency_keys
            SET status = 'COMPLETED', responseBody = ?, updatedAt = ?
            WHERE idempotencyKey = ? AND tenantId = ? AND namespaceId = ?
          `).run(JSON.stringify(body), new Date().toISOString(), idempotencyKey, tenantId, namespaceId);
        } catch (e) {
          console.error('[Idempotency] Failed to update key status:', e.message);
        }
      }
      return originalJson(body);
    };

    next();
  };
}

module.exports = { requireIdempotency };
