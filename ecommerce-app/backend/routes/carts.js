const express = require('express');
const { ApiError } = require('../middleware/errorHandler');

module.exports = (db) => {
  const router = express.Router();

  // ─── GET /api/v1/carts/active ─────────────────────────────────────────────
  router.get('/active', (req, res, next) => {
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
    const { namespaceId } = req.query;

    let query = `
      SELECT c.*, s.customerId, cu.displayName 
      FROM carts c
      LEFT JOIN customer_sessions s ON c.sessionId = s.sessionId
      LEFT JOIN customers cu ON s.customerId = cu.customerId
      WHERE c.tenantId = ? AND c.status = 'ACTIVE'
    `;
    const params = [tenantId];

    if (namespaceId) {
      query += ` AND c.namespaceId = ?`;
      params.push(namespaceId);
    }
    
    query += ` ORDER BY c.updatedAt DESC LIMIT 100`;

    const carts = db.prepare(query).all(...params);
    
    // Enrich with items
    const enrichedCarts = carts.map(cart => {
      const items = db.prepare('SELECT * FROM cart_items WHERE cartId = ?').all(cart.cartId);
      return {
        ...cart,
        items
      };
    });

    res.json({
      items: enrichedCarts,
      totalItems: enrichedCarts.length
    });
  });

  // ─── GET /api/v1/carts/:cartId/totals ──────────────────────────────────────
  router.get('/:cartId/totals', (req, res, next) => {
    const { cartId } = req.params;
    
    // We optionally validate tenant ownership if needed, but since it's just totals by cartId,
    // let's ensure the cart belongs to the current tenant.
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';

    const cart = db.prepare('SELECT * FROM carts WHERE cartId = ? AND tenantId = ?').get(cartId, tenantId);
    
    if (!cart) {
      return next(new ApiError(404, 'NOT_FOUND', 'Cart not found.', 'RESOURCE_NOT_FOUND'));
    }

    // Check namespace
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }

    // Ownership via Authorization token (optional, but good for security)
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const payloadBase64 = token.split('.')[1];
        const payloadStr = Buffer.from(payloadBase64, 'base64').toString('utf8');
        const payload = JSON.parse(payloadStr);
        const reqCustomerId = payload.sub;
        if (reqCustomerId && cart.customerId && cart.customerId !== reqCustomerId) {
          return next(new ApiError(403, 'FORBIDDEN', 'Cart ownership mismatch.', 'ACCESS_DENIED'));
        }
      } catch (e) {
        // ignore invalid token for this public-ish API, or fail strictly
      }
    }

    const items = db.prepare('SELECT * FROM cart_items WHERE cartId = ?').all(cartId);
    
    let itemCount = items.length;
    let totalQuantity = 0;
    let productDiscount = 0;

    for (const item of items) {
      totalQuantity += item.quantity;
      productDiscount += (item.discount || 0) * item.quantity; // Depending on how discount is saved (per item or total)
    }

    // Convert floats to integer paise safely
    const toPaise = (val) => Math.round((val || 0) * 100);

    res.json({
      subtotal: toPaise(cart.subtotal),
      productDiscount: toPaise(productDiscount),
      couponDiscount: toPaise(cart.discount), // Assuming cart.discount represents coupon discount
      tax: toPaise(cart.tax),
      deliveryFee: toPaise(cart.deliveryFee),
      grandTotal: toPaise(cart.total),
      currency: cart.currency || 'INR',
      itemCount,
      totalQuantity,
      cartVersion: cart.version || 1
    });
  });

  return router;
};
