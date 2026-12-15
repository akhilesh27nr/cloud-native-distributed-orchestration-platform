const express = require('express');

module.exports = function(db) {
    const router = express.Router();

    // Customer Analytics
    router.get('/customers', (req, res) => {
        try {
            // Active Users & Cart Abandonment Proxy metrics
            const totalUsers = db.prepare('SELECT COUNT(*) as count FROM customers').get().count;
            const totalOrders = db.prepare('SELECT COUNT(*) as count FROM orders').get().count;
            const totalRevenueMinor = db.prepare("SELECT COALESCE(SUM(totalAmountMinorUnits), 0) as sum FROM orders WHERE orderStatus = 'DELIVERED'").get().sum || 0;
            const totalRevenue = totalRevenueMinor / 100.0;
            
            // Active Sessions (using cart updates within 1 hour as proxy for active if sessions table isn't detailed enough)
            const activeSessions = db.prepare("SELECT COUNT(DISTINCT sessionId) as count FROM carts WHERE updatedAt >= datetime('now', '-1 hour')").get().count;
            
            // Conversion Rate (orders / sessions)
            const conversionRate = activeSessions > 0 ? (totalOrders / activeSessions) * 100 : 0; 
            
            // Cart Abandonment (carts without orders)
            const abandonedCarts = db.prepare("SELECT COUNT(*) as count FROM carts WHERE status = 'ACTIVE' AND updatedAt < datetime('now', '-24 hours')").get().count;
            
            // Average Order Value
            const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
            
            // Customer Funnel
            const funnel = {
                visitors: activeSessions * 10,
                activeCarts: db.prepare("SELECT COUNT(*) as count FROM carts WHERE status = 'ACTIVE'").get().count,
                checkouts: db.prepare("SELECT COUNT(*) as count FROM orders WHERE orderStatus = 'PROCESSING'").get().count,
                completed: db.prepare("SELECT COUNT(*) as count FROM orders WHERE orderStatus = 'DELIVERED'").get().count
            };

            res.json({
                activeUsers: totalUsers,
                activeSessions,
                conversionRate: Math.min(conversionRate, 100).toFixed(2) + '%',
                abandonedCarts,
                avgOrderValue,
                funnel
            });
        } catch (err) {
            console.error('Error fetching customer analytics:', err);
            res.status(500).json({ error: err.message });
        }
    });

    // ShopSphere Entity Search
    router.get('/search', (req, res) => {
        try {
            const query = (req.query.q || '').toLowerCase();
            const results = [];
            if (!query) return res.json(results);

            const likeQuery = `%${query}%`;

            // Search Orders
            const orders = db.prepare('SELECT orderId, orderStatus FROM orders WHERE LOWER(orderId) LIKE ? OR LOWER(COALESCE(customerId, \'\')) LIKE ? LIMIT 5').all(likeQuery, likeQuery);
            orders.forEach(o => {
                results.push({ type: 'ORDER', title: `Order ${o.orderId.substring(0,8)}`, subtitle: o.orderStatus, id: o.orderId, route: `/orders/${o.orderId}` });
            });

            // Search Customers
            const customers = db.prepare('SELECT customerId, displayName, maskedEmail FROM customers WHERE LOWER(customerId) LIKE ? OR LOWER(COALESCE(displayName, \'\')) LIKE ? OR LOWER(COALESCE(maskedEmail, \'\')) LIKE ? LIMIT 5').all(likeQuery, likeQuery, likeQuery);
            customers.forEach(c => {
                results.push({ type: 'CUSTOMER', title: c.displayName || c.customerId, subtitle: c.maskedEmail || 'Customer', id: c.customerId, route: `/customers/sessions/${c.customerId}` });
            });

            // Search Products
            const products = db.prepare('SELECT productId, name, category FROM products WHERE LOWER(productId) LIKE ? OR LOWER(name) LIKE ? LIMIT 5').all(likeQuery, likeQuery);
            products.forEach(p => {
                results.push({ type: 'PRODUCT', title: p.name, subtitle: p.category, id: p.productId, route: `/products` });
            });

            // Search Carts
            const carts = db.prepare('SELECT cartId, sessionId FROM carts WHERE LOWER(cartId) LIKE ? OR LOWER(sessionId) LIKE ? LIMIT 5').all(likeQuery, likeQuery);
            carts.forEach(c => {
                results.push({ type: 'CART', title: `Cart ${c.cartId.substring(0,8)}`, subtitle: `Session: ${c.sessionId.substring(0,8)}`, id: c.cartId, route: `/carts/live` });
            });

            res.json(results);
        } catch (err) {
            console.error('Error searching:', err);
            res.status(500).json({ error: err.message });
        }
    });

    // Add Gateway Metrics
  const { getSseMetrics } = require('../utils/sseTracker');
  const { getDeprecationMetrics } = require('../middleware/deprecationMiddleware');
  
  router.get('/gateway-metrics', (req, res) => {
    res.json({
      sse: getSseMetrics(),
      deprecation: getDeprecationMetrics()
    });
  });

  router.get('/trace/:query', (req, res) => {
    const query = req.params.query;
    // Mock trace resolver for demonstration. Real implementation would aggregate 
    // from ShopSphere DB and Orchestrator APIs using the correlation/trace IDs.
    if (query === 'error') {
      return res.status(404).json({ error: 'Trace not found for this identifier.' });
    }
    
    res.json({
      steps: [
        {
          service: 'ShopSphere API',
          operation: 'POST /api/v1/checkout',
          startTime: new Date(Date.now() - 5000).toISOString(),
          endTime: new Date(Date.now() - 4800).toISOString(),
          durationMs: 200,
          status: 'SUCCEEDED',
          traceId: 'trc-12345',
          correlationId: query
        },
        {
          service: 'Control Plane',
          operation: 'Workflow Orchestration',
          startTime: new Date(Date.now() - 4800).toISOString(),
          endTime: new Date(Date.now() - 1000).toISOString(),
          durationMs: 3800,
          status: 'SUCCEEDED',
          traceId: 'trc-12345',
          correlationId: query
        },
        {
          service: 'Worker Agent',
          operation: 'Task Execution: validate_inventory',
          startTime: new Date(Date.now() - 4700).toISOString(),
          endTime: new Date(Date.now() - 4000).toISOString(),
          durationMs: 700,
          status: 'SUCCEEDED',
          traceId: 'trc-12345',
          correlationId: query
        }
      ]
    });
  });

  return router;
};
