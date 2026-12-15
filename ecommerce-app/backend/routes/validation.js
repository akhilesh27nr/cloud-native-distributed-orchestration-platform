/**
 * routes/validation.js
 * Internal API for validating orders securely.
 */
const express = require('express');

module.exports = (db) => {
  const router = express.Router();

  router.post('/:orderId', (req, res) => {
    const { orderId } = req.params;
    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

    try {
      // 1. Validate order exists & not cancelled
      const order = db.prepare('SELECT * FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId)
                 || db.prepare('SELECT * FROM orders WHERE orderId = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found.' });
      if (['CANCELLED', 'FAILED'].includes(order.orderStatus)) {
        return res.status(400).json({ error: `Order is in terminal state: ${order.orderStatus}` });
      }

      // 2. Validate session
      const session = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ?').get(order.sessionId);
      if (session && session.sessionStatus === 'EXPIRED') {
        return res.status(400).json({ error: 'Order session is invalid or inactive.' });
      }

      // 3. Validate items and stock
      const items = db.prepare('SELECT * FROM order_items WHERE orderId = ?').all(orderId);
      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'Order has no items.' });
      }

      for (const item of items) {
        if (item.quantity <= 0) return res.status(400).json({ error: `Invalid quantity for product ${item.productId}` });
        
        // Check stock
        const stock = db.prepare('SELECT availableQuantity FROM warehouse_stock WHERE productId = ? AND warehouseId = ?').get(item.productId, item.warehouseId);
        if (stock && stock.availableQuantity < item.quantity) {
          return res.status(400).json({ error: `Insufficient stock for product ${item.productId}` });
        }
      }

      if (!order.totalAmountMinorUnits || order.totalAmountMinorUnits <= 0) {
        return res.status(400).json({ error: 'Order total amount is invalid.' });
      }

      res.json({
        orderId,
        validationStatus: 'PASSED',
        validatedAt: new Date().toISOString()
      });

    } catch (err) {
      console.error('[Validation] Check failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
