/**
 * routes/inventory.js
 * Internal API for worker agents to reserve/release stock.
 */
const express = require('express');

module.exports = (db) => {
  const router = express.Router();

  // GET /internal/v1/inventory
  router.get('/', (req, res) => {
    try {
      const stock = db.prepare(`
        SELECT ws.*, p.name as productName 
        FROM warehouse_stock ws
        LEFT JOIN products p ON ws.productId = p.productId
      `).all();
      
      const lowStock = stock.filter(s => s.availableQuantity < 10);
      
      res.json({
        items: stock,
        totalItems: stock.length,
        lowStockItems: lowStock.length
      });
    } catch (err) {
      console.error('[Inventory] Fetch failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // POST /internal/v1/inventory/reserve
  router.post('/reserve', (req, res) => {
    const { orderId, items } = req.body;

    if (!orderId || !items || !Array.isArray(items)) {
      return res.status(400).json({ error: 'orderId and items array are required.' });
    }

    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    try {
      let reservations = [];
      db.transaction(() => {
        const { v4: uuidv4 } = require('uuid');
        const now = new Date().toISOString();
        const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
        const effectiveTenant = (order && order.tenantId) || tenantId;
        
        // Iterate through items to reserve stock
        for (const item of items) {
          const { productId, variantId, warehouseId, quantity } = item;
          if (!productId || !variantId || !warehouseId || !quantity) {
            throw new Error(`Invalid item payload for product ${productId}`);
          }
          
          let reservationId = uuidv4();
          let alreadyReserved = false;
          try {
            // Attempt to insert into inventory_reservations
            // If it already exists for this order+product+variant+warehouse, it throws a constraint error
            db.prepare(`
              INSERT INTO inventory_reservations (
                reservationId, orderId, tenantId, productId, variantId, warehouseId, quantity, createdAt
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(reservationId, orderId, effectiveTenant, productId, variantId, warehouseId, quantity, now);
          } catch (insertErr) {
            if (insertErr.message.includes('UNIQUE constraint failed')) {
              // Idempotent: already reserved
              alreadyReserved = true;
              const existing = db.prepare('SELECT reservationId FROM inventory_reservations WHERE orderId = ? AND productId = ? AND variantId = ? AND warehouseId = ?')
                                 .get(orderId, productId, variantId, warehouseId);
              if (existing) {
                reservationId = existing.reservationId;
              }
            } else {
              throw insertErr;
            }
          }

          reservations.push({ productId, variantId, warehouseId, quantity, reservationId });

          if (alreadyReserved) continue;

          const stock = db.prepare('SELECT availableQuantity, reservedQuantity FROM warehouse_stock WHERE productId = ? AND variantId = ? AND warehouseId = ?').get(productId, variantId, warehouseId);
          if (!stock) {
            throw new Error(`Stock record not found for product ${productId}, variant ${variantId}, warehouse ${warehouseId}`);
          }
          if (stock.availableQuantity < quantity) {
            throw new Error(`Insufficient stock for product ${productId}, variant ${variantId}, warehouse ${warehouseId}`);
          }

          db.prepare(`
            UPDATE warehouse_stock
            SET availableQuantity = availableQuantity - ?,
                reservedQuantity = reservedQuantity + ?
            WHERE productId = ? AND variantId = ? AND warehouseId = ?
          `).run(quantity, quantity, productId, variantId, warehouseId);
        }
      })();
      
      res.json({ success: true, message: 'Inventory reserved successfully', reservations });
    } catch (err) {
      console.error('[Inventory] Reservation failed:', err.message);
      res.status(409).json({ error: err.message });
    }
  });

  // POST /internal/v1/inventory/release
  router.post('/release', (req, res) => {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'orderId is required.' });
    }

    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    try {
      db.transaction(() => {
        // Find all reservations for this order
        const reservations = db.prepare('SELECT * FROM inventory_reservations WHERE orderId = ?').all(orderId);
        
        for (const resv of reservations) {
          // Release stock
          db.prepare(`
            UPDATE warehouse_stock
            SET availableQuantity = availableQuantity + ?,
                reservedQuantity = reservedQuantity - ?
            WHERE productId = ? AND variantId = ? AND warehouseId = ?
          `).run(resv.quantity, resv.quantity, resv.productId, resv.variantId, resv.warehouseId);
        }

        // Delete the reservations
        db.prepare('DELETE FROM inventory_reservations WHERE orderId = ?').run(orderId);
      })();
      
      res.json({ success: true, message: 'Inventory released successfully', status: 'RELEASED' });
    } catch (err) {
      console.error('[Inventory] Release failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
