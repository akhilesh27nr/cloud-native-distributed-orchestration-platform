const express = require('express');

module.exports = (db) => {
  const router = express.Router();

  // GET /api/v1/search?q=XYZ&tenantId=...
  router.get('/', (req, res, next) => {
    try {
      const { q, tenantId = process.env.PLATFORM_TENANT_ID, limit = 50 } = req.query;
      if (!q) {
        return res.json({ items: [], totalItems: 0 });
      }

      const query = `%${q.toLowerCase()}%`;
      const items = [];
      const queryLimit = parseInt(limit, 10);

      // Customers
      const customers = db.prepare(`
        SELECT customerId, displayName, maskedEmail
        FROM customers
        WHERE tenantId = ? AND (LOWER(customerId) LIKE ? OR LOWER(displayName) LIKE ? OR LOWER(maskedEmail) LIKE ?)
        LIMIT ?
      `).all(tenantId, query, query, query, queryLimit);
      
      customers.forEach(c => {
        items.push({
          type: 'CUSTOMER',
          id: c.customerId,
          title: c.displayName || 'Unknown Customer',
          subtitle: c.maskedEmail || '',
          route: `/customers/${c.customerId}`
        });
      });

      // Orders
      const orders = db.prepare(`
        SELECT orderId, customerId, orderStatus, ROUND(COALESCE(totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount
        FROM orders
        WHERE tenantId = ? AND (LOWER(orderId) LIKE ? OR LOWER(COALESCE(orderNumber, '')) LIKE ?)
        LIMIT ?
      `).all(tenantId, query, query, queryLimit);

      orders.forEach(o => {
        items.push({
          type: 'ORDER',
          id: o.orderId,
          title: `Order ${o.orderId.substring(0, 8)}`,
          subtitle: `Status: ${o.orderStatus} | Total: ₹${o.totalAmount || 0}`,
          route: `/orders/${o.orderId}`
        });
      });

      // Packages
      const packages = db.prepare(`
        SELECT packageId, orderId, packageStatus AS status
        FROM packages
        WHERE tenantId = ? AND (LOWER(packageId) LIKE ? OR LOWER(orderId) LIKE ?)
        LIMIT ?
      `).all(tenantId, query, query, queryLimit);
      
      packages.forEach(p => {
        items.push({
          type: 'PACKAGE',
          id: p.packageId,
          title: `Package ${p.packageId.substring(0, 8)}`,
          subtitle: `Order: ${(p.orderId || '').substring(0, 8)} | Status: ${p.status}`,
          route: `/packages/${p.packageId}`
        });
      });

      // Deliveries
      const deliveries = db.prepare(`
        SELECT trackingId, orderId, currentStatus AS status
        FROM deliveries
        WHERE tenantId = ? AND (LOWER(trackingId) LIKE ? OR LOWER(orderId) LIKE ?)
        LIMIT ?
      `).all(tenantId, query, query, queryLimit);

      deliveries.forEach(d => {
        items.push({
          type: 'DELIVERY',
          id: d.trackingId,
          title: `Delivery ${(d.trackingId || '').substring(0, 8)}`,
          subtitle: d.trackingId ? `Tracking: ${d.trackingId} | Status: ${d.status}` : `Status: ${d.status}`,
          route: `/deliveries/${d.trackingId}`
        });
      });

      res.json({
        items,
        totalItems: items.length
      });
    } catch (e) {
      next(e);
    }
  });

  router.get('/suggestions', (req, res, next) => {
    try {
      const { q, tenantId = process.env.PLATFORM_TENANT_ID } = req.query;
      if (!q) {
        return res.json({ suggestions: [] });
      }

      const query = `${q.toLowerCase()}%`; // Prefix search for suggestions
      const suggestions = [];

      // Customers
      const customers = db.prepare(`
        SELECT customerId, displayName
        FROM customers
        WHERE tenantId = ? AND (LOWER(customerId) LIKE ? OR LOWER(displayName) LIKE ?)
        LIMIT 3
      `).all(tenantId, query, query);
      customers.forEach(c => suggestions.push({ type: 'CUSTOMER', text: c.displayName || c.customerId, id: c.customerId }));

      // Orders
      const orders = db.prepare(`
        SELECT orderId
        FROM orders
        WHERE tenantId = ? AND LOWER(orderId) LIKE ?
        LIMIT 3
      `).all(tenantId, query);
      orders.forEach(o => suggestions.push({ type: 'ORDER', text: o.orderId, id: o.orderId }));

      // Packages
      const packages = db.prepare(`
        SELECT packageId
        FROM packages
        WHERE tenantId = ? AND LOWER(packageId) LIKE ?
        LIMIT 3
      `).all(tenantId, query);
      packages.forEach(p => suggestions.push({ type: 'PACKAGE', text: p.packageId, id: p.packageId }));
      
      // Deliveries / Tracking
      const deliveries = db.prepare(`
        SELECT trackingId, orderId
        FROM deliveries
        WHERE tenantId = ? AND (LOWER(trackingId) LIKE ? OR LOWER(orderId) LIKE ?)
        LIMIT 3
      `).all(tenantId, query, query);
      deliveries.forEach(d => {
        if (d.trackingId && d.trackingId.toLowerCase().startsWith(q.toLowerCase())) {
          suggestions.push({ type: 'DELIVERY', text: d.trackingId, id: d.trackingId });
        } else {
          suggestions.push({ type: 'DELIVERY', text: d.trackingId || d.orderId, id: d.trackingId });
        }
      });

      res.json({
        suggestions: suggestions.slice(0, 8)
      });
    } catch (e) {
      next(e);
    }
  });

  return router;
};
