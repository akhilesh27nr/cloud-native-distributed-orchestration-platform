/**
 * routes/deliveries.js
 * Delivery tracking API.
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const ORCHESTRATOR_BASE_URL = (process.env.CONTROL_PLANE_URL || process.env.ORCHESTRATOR_URL || 'http://localhost:8081').replace(/\/api\/v1\/?$/, '');
const WORKER_SECRET = process.env.WORKER_SECRET || 'default-secret-key-that-is-at-least-32-bytes-long';

module.exports = (db) => {
  const router = express.Router();

  // ─── POST /api/v1/deliveries ───────────────────────────────────────────────
  router.post('/', (req, res, next) => {
    const { orderId, packageId, tenantId, destinationCity, destinationRegion } = req.body;
    
    if (!orderId || !packageId) return next(new ApiError(400, 'BAD_REQUEST', 'orderId and packageId are required', 'VALIDATION_FAILED'))

    const trackingId = req.body.trackingId || ('TRK-' + require('crypto').randomUUID().substring(0, 10).toUpperCase());
    const now = new Date().toISOString();

    try {
      db.transaction(() => {
        const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
        const effectiveTenant = (order && order.tenantId) || tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
        db.prepare(`
          INSERT INTO deliveries (trackingId, orderId, packageId, tenantId, currentStatus, dispatchedAt, version)
          VALUES (?, ?, ?, ?, 'AWAITING_DISPATCH', ?, 1)
        `).run(trackingId, orderId, packageId, effectiveTenant, now);
      })();
      res.json({ success: true, trackingId });
    } catch (err) {
      console.error('[Deliveries] Error creating delivery:', err);
      next(new ApiError(500, 'INTERNAL_ERROR', 'Failed to create delivery.'));
    }
  });

  // ─── GET /api/v1/deliveries/active ─────────────────────────────────────────
  router.get('/active', (req, res, next) => {
    const tenantId = req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    let query = `
      SELECT d.*, o.customerPhone
      FROM deliveries d
      LEFT JOIN orders o ON d.orderId = o.orderId
      WHERE (d.tenantId = ? OR d.tenantId = '00000000-0000-0000-0000-000000000001' OR d.tenantId = '11111111-1111-1111-1111-111111111111') AND d.currentStatus NOT IN ('DELIVERED', 'FAILED_ATTEMPT', 'RETURNED')
      ORDER BY d.dispatchedAt DESC LIMIT 200
    `;
    
    const deliveries = db.prepare(query).all(tenantId);

    res.json({
      items: deliveries,
      totalItems: deliveries.length
    });
  });

  // ─── GET /api/v1/deliveries ────────────────────────────────────────────────
  router.get('/', (req, res, next) => {
    const { status, page = 0, size = 50 } = req.query;
    const offset = parseInt(page) * parseInt(size);

    let query = 'SELECT * FROM deliveries WHERE 1=1';
    const params = [];

    if (status) {
      query += ' AND currentStatus = ?';
      params.push(status);
    }

    query += ' ORDER BY dispatchedAt DESC LIMIT ? OFFSET ?';
    params.push(parseInt(size), offset);

    const deliveries = db.prepare(query).all(...params);

    // Count total items
    let countQuery = 'SELECT COUNT(*) as total FROM deliveries WHERE 1=1';
    if (status) countQuery += ' AND currentStatus = ?';
    const totalItems = db.prepare(countQuery).get(...params.slice(0, params.length - 2)).total;
    const totalPages = Math.ceil(totalItems / parseInt(size));
    const hasNext = parseInt(page) < totalPages - 1;

    res.json({
      items: deliveries,
      page: parseInt(page),
      size: parseInt(size),
      totalItems,
      totalPages,
      hasNext,
      hasPrevious: parseInt(page) > 0
    });
  });

  // ─── GET /api/v1/deliveries/:trackingId ────────────────────────────────────
  router.get('/:trackingId', (req, res, next) => {
    const { trackingId } = req.params;

    const delivery = db.prepare('SELECT * FROM deliveries WHERE trackingId = ?').get(trackingId);
    if (!delivery) return next(new ApiError(404, 'NOT_FOUND', 'Delivery not found.', 'RESOURCE_NOT_FOUND'))

    const events = db.prepare('SELECT * FROM delivery_events WHERE trackingId = ? ORDER BY timestamp ASC').all(trackingId);

    res.json({ ...delivery, timeline: events });
  });

  // ─── POST /api/v1/deliveries/:trackingId/update ────────────────────────────
  // Normally called by the simulated driver app / worker agent
  router.post('/:trackingId/update', (req, res, next) => {
    const { trackingId } = req.params;
    const { status, latitude, longitude, locationName, notes, source } = req.body;

    const delivery = db.prepare('SELECT * FROM deliveries WHERE trackingId = ?').get(trackingId);
    if (!delivery) return next(new ApiError(404, 'NOT_FOUND', 'Delivery not found.', 'RESOURCE_NOT_FOUND'))

    const currentVersion = req.body.version || delivery.version || 1;
    const now = new Date().toISOString();

    try {
      db.transaction(() => {
        const updateRes = db.prepare(`
          UPDATE deliveries
          SET currentStatus = ?, currentLatitude = ?, currentLongitude = ?, lastLocationAt = ?, version = version + 1
          WHERE trackingId = ? AND version = ?
        `).run(status, latitude, longitude, now, trackingId, currentVersion);

        if (updateRes.changes === 0) {
          throw new Error('VERSION_CONFLICT');
        }

        if (status === 'DELIVERED') {
          db.prepare('UPDATE deliveries SET deliveredAt = ? WHERE trackingId = ?').run(now, trackingId);
        }

        const eventId = 'DEV-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
        db.prepare(`
          INSERT INTO delivery_events (deliveryEventId, trackingId, status, locationName, latitude, longitude, source, notes, timestamp)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(eventId, trackingId, status, locationName || '', latitude || 0.0, longitude || 0.0, source || 'SYSTEM', notes || '', now);

        // Sync with order customer events
        if (delivery.orderId) {
           const custEventId = 'EVT-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
           db.prepare(`
            INSERT INTO customer_events (eventId, tenantId, namespaceId, eventType, timestamp, sourceApplication, orderId, businessReferenceId, payload)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            custEventId,
            delivery.tenantId,
            process.env.PLATFORM_NAMESPACE_ID,
            'DELIVERY_' + status,
            now,
            source || 'LOGISTICS_SYSTEM',
            delivery.orderId,
            trackingId,
            JSON.stringify({ status, locationName, notes })
          );
        }
      })();
      res.json({ success: true, trackingId, status });
    } catch (err) {
      if (err.message === 'VERSION_CONFLICT') {
        return next(new ApiError(409, 'CONFLICT', 'Delivery was modified concurrently.', 'VERSION_CONFLICT'));
      }
      console.error('[Deliveries] Error updating delivery:', err);
      return next(new ApiError(500, 'INTERNAL_ERROR', 'Failed to update delivery.'));
    }

    // Trigger workflow engine resume if terminal state and executionId exists
    if (delivery.workflowExecutionId && (status === 'DELIVERED' || status === 'FAILED_ATTEMPT' || status === 'RETURNED')) {
       const resumePayload = {
         status: status === 'DELIVERED' ? 'SUCCEEDED' : 'FAILED',
         attemptNumber: 1,
         resultData: { status, trackingId, orderId: delivery.orderId, locationName: locationName || '' },
         failureMessage: status === 'DELIVERED' ? null : `Delivery ended in terminal status: ${status}`
       };
       let workerAuthHeaders = { 'X-Tenant-ID': delivery.tenantId || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111' };
       try {
         const workerToken = jwt.sign({ role: 'WORKER' }, WORKER_SECRET, { subject: 'shopsphere-webhook', expiresIn: '5m' });
         workerAuthHeaders.Authorization = `Bearer ${workerToken}`;
       } catch (e) {}
       axios.post(`${ORCHESTRATOR_BASE_URL}/internal/v1/task-executions/${delivery.workflowExecutionId}/completed`, resumePayload, {
         headers: workerAuthHeaders
       }).catch(err => console.error(`[Webhook] Failed to resume execution ${delivery.workflowExecutionId}:`, err.message));
    }
  });

  // ─── POST /api/v1/deliveries/:trackingId/wait ────────────────────────────
  // Called by the TrackDeliveryHandler to register the waiting execution
  router.post('/:trackingId/wait', (req, res, next) => {
    const { trackingId } = req.params;
    const { executionId } = req.body;

    if (!executionId) return next(new ApiError(400, 'BAD_REQUEST', 'executionId is required', 'VALIDATION_FAILED'));

    const delivery = db.prepare('SELECT * FROM deliveries WHERE trackingId = ?').get(trackingId);
    if (!delivery) return next(new ApiError(404, 'NOT_FOUND', 'Delivery not found.', 'RESOURCE_NOT_FOUND'));

    const currentVersion = req.body.version || delivery.version || 1;

    const updateRes = db.prepare('UPDATE deliveries SET workflowExecutionId = ?, version = version + 1 WHERE trackingId = ? AND version = ?').run(executionId, trackingId, currentVersion);
    if (updateRes.changes === 0) {
      return next(new ApiError(409, 'CONFLICT', 'Delivery was modified concurrently.', 'VERSION_CONFLICT'));
    }
    res.json({ success: true, trackingId, executionId });
  });

  return router;
};
