/**
 * routes/shipments.js
 * Internal API for worker agents to process shipments idempotently.
 */
const express = require('express');
const { v4: uuidv4 } = require('uuid');

module.exports = (db) => {
  const router = express.Router();

  router.post('/label', (req, res) => {
    const { orderId, packageId, simulateFailure } = req.body;
    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
    
    if (!orderId || !packageId) {
      return res.status(400).json({ error: 'orderId and packageId are required.' });
    }

    try {
      let result;
      db.transaction(() => {
        // Check idempotency
        const existing = db.prepare('SELECT * FROM shipment_operations WHERE orderId = ? AND packageId = ? AND operationType = ?').get(orderId, packageId, 'GENERATE_LABEL');
        
        if (existing) {
          result = {
            orderId,
            packageId,
            labelStatus: existing.status,
            trackingId: existing.trackingId,
            labelId: existing.labelId,
            labelUrl: `https://labels.shopsphere.io/${existing.labelId || existing.trackingId}.pdf`,
            carrier: 'ShopSphere Logistics',
            processedAt: existing.timestamp,
            idempotent: true
          };
          return;
        }

        if (simulateFailure) {
          throw new Error('Simulated failure communicating with carrier API');
        }

        const operationId = uuidv4();
        const trackingId = 'TRK-' + uuidv4().substring(0, 10).toUpperCase();
        const labelId = 'LBL-' + uuidv4().substring(0, 8).toUpperCase();
        const labelUrl = `https://labels.shopsphere.io/${labelId}.pdf`;
        const now = new Date().toISOString();
        const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
        const effectiveTenant = (order && order.tenantId) || tenantId;

        db.prepare(`
          INSERT INTO shipment_operations (
            operationId, tenantId, orderId, packageId, operationType,
            providerReference, trackingId, labelId, status, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          operationId, effectiveTenant, orderId, packageId, 'GENERATE_LABEL',
          'CARRIER-REF-' + uuidv4().substring(0, 6), trackingId, labelId, 'GENERATED', now
        );

        result = {
          orderId,
          packageId,
          labelStatus: 'GENERATED',
          trackingId,
          labelId,
          labelUrl,
          carrier: 'ShopSphere Logistics',
          processedAt: now,
          idempotent: false
        };
      })();

      res.json(result);
    } catch (err) {
      console.error('[Shipments] Label generation failed:', err.message);
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/dispatch', (req, res) => {
    const { orderId, packageId, trackingId, simulateFailure } = req.body;
    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
    
    if (!orderId || !packageId) {
      return res.status(400).json({ error: 'orderId and packageId are required.' });
    }

    try {
      let result;
      db.transaction(() => {
        // Check idempotency
        const existing = db.prepare('SELECT * FROM shipment_operations WHERE orderId = ? AND packageId = ? AND operationType = ?').get(orderId, packageId, 'DISPATCH');
        
        if (existing) {
          result = {
            orderId,
            packageId,
            dispatchStatus: existing.status,
            trackingId: existing.trackingId,
            processedAt: existing.timestamp,
            idempotent: true
          };
          return;
        }

        if (simulateFailure) {
          throw new Error('Simulated failure during package dispatch');
        }

        const operationId = uuidv4();
        const now = new Date().toISOString();
        const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
        const effectiveTenant = (order && order.tenantId) || tenantId;

        db.prepare(`
          INSERT INTO shipment_operations (
            operationId, tenantId, orderId, packageId, operationType,
            providerReference, trackingId, labelId, status, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          operationId, effectiveTenant, orderId, packageId, 'DISPATCH',
          'DISPATCH-REF-' + uuidv4().substring(0, 6), trackingId, null, 'DISPATCHED', now
        );

        result = {
          orderId,
          packageId,
          dispatchStatus: 'DISPATCHED',
          trackingId,
          processedAt: now,
          idempotent: false
        };
      })();

      res.json(result);
    } catch (err) {
      console.error('[Shipments] Dispatch failed:', err.message);
      res.status(400).json({ error: err.message });
    }
  });

  return router;
};
