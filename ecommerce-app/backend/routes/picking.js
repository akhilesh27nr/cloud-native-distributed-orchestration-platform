/**
 * routes/picking.js
 * API for picking tasks.
 */
const express = require('express');

module.exports = (db) => {
  const router = express.Router();

  // POST /internal/v1/fulfillment/pick
  router.post('/', (req, res) => {
    const { orderId, warehouseId, workerId, attemptNumber, durationMs, items } = req.body;

    if (!orderId || !items || !Array.isArray(items)) {
      return res.status(400).json({ error: 'orderId and items array are required.' });
    }

    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    try {
      let pickingTaskId;
      db.transaction(() => {
        const { v4: uuidv4 } = require('uuid');
        const now = new Date().toISOString();
        
        pickingTaskId = 'PICK-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
        
        try {
          db.prepare(`
            INSERT INTO picking_tasks (
              pickingTaskId, orderId, tenantId, warehouseId, workerId, attemptNumber, durationMs, status, createdAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)
          `).run(pickingTaskId, orderId, tenantId, warehouseId, workerId, attemptNumber, durationMs, now);
        } catch (insertErr) {
          if (insertErr.message.includes('UNIQUE constraint failed')) {
            const existing = db.prepare('SELECT pickingTaskId FROM picking_tasks WHERE orderId = ?').get(orderId);
            pickingTaskId = existing.pickingTaskId;
            return; // Idempotent success
          }
          throw insertErr;
        }

        const insertItem = db.prepare(`
          INSERT INTO picking_task_items (
            pickingTaskItemId, pickingTaskId, productId, variantId, sku, reservedQuantity, pickedQuantity
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        for (const item of items) {
          if (item.pickedQuantity !== item.reservedQuantity) {
            throw new Error(`Quantity mismatch for product ${item.productId}`);
          }
          const itemId = 'PKTI-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
          insertItem.run(itemId, pickingTaskId, item.productId, item.variantId, item.sku, item.reservedQuantity, item.pickedQuantity);
        }

        // Emit picking complete event
        const eventId = 'EVT-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
        db.prepare(`
          INSERT INTO customer_events (eventId, tenantId, namespaceId, eventType, timestamp, sourceApplication, orderId, businessReferenceId, payload)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          eventId, tenantId, process.env.PLATFORM_NAMESPACE_ID || '', 'PICKING_COMPLETED', now, 'WORKER_AGENT', orderId, pickingTaskId, JSON.stringify({ workerId, attemptNumber, durationMs })
        );
      })();
      
      res.json({ success: true, pickingTaskId, message: 'Picking task recorded successfully' });
    } catch (err) {
      console.error('[Picking] Picking failed:', err.message);
      res.status(409).json({ error: err.message });
    }
  });

  return router;
};
