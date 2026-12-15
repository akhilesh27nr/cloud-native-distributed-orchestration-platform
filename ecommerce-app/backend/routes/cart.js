/**
 * routes/cart.js
 * Backend-authoritative cart management.
 *
 * Endpoints:
 *   GET    /api/cart/:sessionId                     — get cart
 *   POST   /api/cart/:sessionId/items               — add item (rich data)
 *   POST   /api/cart/:sessionId/add                 — legacy alias for add
 *   PATCH  /api/cart/:sessionId/items/:productId    — update quantity
 *   DELETE /api/cart/:sessionId/items/:productId    — remove item
 *   DELETE /api/cart/:sessionId                     — clear cart
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const sessionValidator = require('../middleware/sessionValidator');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const ORCHESTRATOR_TENANT_ID = process.env.PLATFORM_TENANT_ID || process.env.ORCHESTRATOR_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const MAX_QUANTITY_PER_ITEM = 50;
const GLOBAL_MAX_QUANTITY_PER_ORDER = 100;

function getOrchestratorConfig() {
  try {
    const configPath = path.join(__dirname, '..', 'orchestrator-config.json');
    delete require.cache[require.resolve(configPath)];
    return require(configPath);
  } catch (e) {
    return {};
  }
}

module.exports = (db) => {
  const router = express.Router();

  // ─── Helper: recalculate cart totals ─────────────────────────────────────
  function recalcCart(sessionId) {
    const items = db.prepare('SELECT * FROM cart_items WHERE sessionId = ?').all(sessionId);
    const cart = db.prepare('SELECT appliedCouponCode FROM carts WHERE sessionId = ?').get(sessionId) || {};
    
    let subtotal = 0;
    for (const item of items) {
      const unitPrice = item.unitPrice || 0;
      const productDiscount = item.discount || 0;
      subtotal += (unitPrice - productDiscount) * item.quantity;
    }
    
    let couponDiscount = 0;
    if (cart.appliedCouponCode) {
      const coupon = db.prepare('SELECT * FROM coupons WHERE couponCode = ? AND active = 1').get(cart.appliedCouponCode);
      if (coupon && subtotal >= (coupon.minCartValue || 0)) {
        if (coupon.discountType === 'PERCENTAGE') {
          couponDiscount = subtotal * (coupon.discountValue / 100);
        } else {
          couponDiscount = coupon.discountValue;
        }
        if (coupon.maxDiscount && couponDiscount > coupon.maxDiscount) {
          couponDiscount = coupon.maxDiscount;
        }
      }
    }
    
    const taxableAmount = Math.max(0, subtotal - couponDiscount);
    const tax = taxableAmount * 0.18;
    const deliveryFee = taxableAmount > 499 ? 0 : 50;
    const total = taxableAmount + tax + deliveryFee;
    
    return { subtotal, discount: couponDiscount, tax, deliveryFee, total, items };
  }

  // ─── Helper: get or create cart ──────────────────────────────────────────
  function getOrCreateCart(sessionId, tenantId) {
    const now = new Date().toISOString();
    let cart = db.prepare('SELECT * FROM carts WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
    if (!cart) {
      const cartId = uuidv4();
      const namespaceId = process.env.PLATFORM_NAMESPACE_ID || 'default';
      db.prepare(`
        INSERT INTO carts (cartId, sessionId, tenantId, namespaceId, status, version, currency, subtotal, discount, tax, deliveryFee, total, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, 'ACTIVE', 1, 'INR', 0, 0, 0, 0, 0, ?, ?)
      `).run(cartId, sessionId, tenantId, namespaceId, now, now);
      cart = db.prepare('SELECT * FROM carts WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
    }
    return cart;
  }

  // ─── Helper: update cart totals in carts table ───────────────────────────
  function updateCartTotals(sessionId, tenantId) {
    const now = new Date().toISOString();
    const { subtotal, discount, tax, deliveryFee, total } = recalcCart(sessionId);
    
    // Optimistic locking update
    const result = db.prepare(`
      UPDATE carts 
      SET subtotal = ?, discount = ?, tax = ?, deliveryFee = ?, total = ?, updatedAt = ?, version = version + 1
      WHERE sessionId = ? AND tenantId = ?
    `).run(subtotal, discount, tax, deliveryFee, total, now, sessionId, tenantId);
    
    if (result.changes === 0) {
      console.warn(`[Cart] Failed to update cart totals for session ${sessionId} (might not exist)`);
    }
  }

  // ─── Helper: build cart response ─────────────────────────────────────────
  function buildCartResponse(sessionId, tenantId) {
    const cart = db.prepare('SELECT * FROM carts WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
    const items = db.prepare('SELECT * FROM cart_items WHERE sessionId = ?').all(sessionId);
    return { ...cart, items };
  }

const {
  deriveActionLabel,
  touchCustomerSession,
  publishToControlPlaneSse,
  PLATFORM_NAMESPACE_ID,
} = require('../utils/liveTelemetry');

// ─── Helper: emit analytics event (fire-and-forget) ──────────────────────
  function emitBackendCartEvent(eventType, req, cartId, sessionId, tenantId, metadata = {}) {
    const event = {
      eventId: uuidv4(),
      eventType,
      tenantId: tenantId,
      namespaceId: process.env.PLATFORM_NAMESPACE_ID || 'default',
      sourceApplication: 'SHOPSPHERE',
      sessionId,
      customerId: req.customerId || null,
      timestamp: new Date().toISOString(),
      metadata
    };

    const payload = JSON.stringify(metadata);

    // Persist event locally
    try {
      db.prepare(`
        INSERT OR IGNORE INTO customer_events (eventId, eventType, tenantId, sourceApplication, sessionId, customerId, timestamp, payload)
        VALUES (?, ?, ?, 'SHOPSPHERE', ?, ?, ?, ?)
      `).run(event.eventId, eventType, tenantId, sessionId, event.customerId, event.timestamp, payload);
      touchCustomerSession(db, {
        sessionId,
        tenantId,
        customerId: event.customerId || null,
        currentAction: deriveActionLabel(eventType, metadata),
        req,
      });
    } catch (e) { /* ignore */ }

    publishToControlPlaneSse(event, req.correlationId || 'N/A');
  }

  router.use('/:sessionId', sessionValidator(db));

  // ─── GET /api/cart/:sessionId ─────────────────────────────────────────────
  router.get('/:sessionId', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;
    const cart = getOrCreateCart(sessionId, tenantId);
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }
    res.json(buildCartResponse(sessionId, tenantId));
  });

  // ─── POST /api/cart/:sessionId/checkout-start ────────────────────────────
  router.post('/:sessionId/checkout-start', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;
    getOrCreateCart(sessionId, tenantId);
    
    // Using backend calculated totals
    const cartResp = buildCartResponse(sessionId, tenantId);

    emitBackendCartEvent('CHECKOUT_STARTED', req, cartResp.cartId, sessionId, tenantId, {
      cartId: cartResp.cartId,
      itemCount: cartResp.items.length,
      subtotal: cartResp.subtotal,
      discount: cartResp.discount,
      tax: cartResp.tax,
      deliveryFee: cartResp.deliveryFee,
      total: cartResp.total,
      currency: cartResp.currency
    });

    res.json({ status: 'ok' });
  });

  // ─── POST /api/cart/:sessionId/items (and legacy /add) ───────────────────
  const addItemHandler = (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;
    const { productId, variantId, warehouseId, quantity } = req.body;

    // Validate input
    if (!productId) return next(new ApiError(400, 'BAD_REQUEST', 'productId is required.', 'VALIDATION_FAILED'));
    if (!variantId) return next(new ApiError(400, 'BAD_REQUEST', 'variantId is required.', 'VALIDATION_FAILED'));
    if (!warehouseId) return next(new ApiError(400, 'BAD_REQUEST', 'warehouseId is required.', 'VALIDATION_FAILED'));
    
    const cart = getOrCreateCart(sessionId, tenantId);
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }
    
    const clientVersion = req.body.cartVersion || req.headers['x-cart-version'] || req.query.cartVersion;
    if (clientVersion && parseInt(clientVersion, 10) !== cart.version) {
      return res.status(409).json({ error: 'VERSION_CONFLICT', message: 'Stale cart version.', cart: buildCartResponse(sessionId, tenantId) });
    }
    
    const qty = parseInt(quantity);
    if (!Number.isInteger(qty)) {
      return next(new ApiError(400, 'BAD_REQUEST', 'quantity must be a positive integer.', 'VALIDATION_FAILED'));
    }

    const product = db.prepare('SELECT * FROM products WHERE productId = ?').get(productId);
    if (!product) return next(new ApiError(404, 'NOT_FOUND', `Product ${productId} not found.`, 'RESOURCE_NOT_FOUND'));

    const variant = db.prepare('SELECT * FROM product_variants WHERE variantId = ? AND productId = ?').get(variantId, productId);
    if (!variant) return next(new ApiError(404, 'NOT_FOUND', `Variant ${variantId} not found.`, 'RESOURCE_NOT_FOUND'));

    const minQty = product.minQuantity || variant.minQuantity || 1;
    const maxQty = product.maxQuantity || variant.maxQuantity || MAX_QUANTITY_PER_ITEM;
    const maxRestricted = product.restricted ? 2 : maxQty;
    const finalMax = Math.min(maxQty, maxRestricted);

    const existing = db.prepare(
      'SELECT * FROM cart_items WHERE sessionId = ? AND productId = ? AND variantId = ? AND warehouseId = ?'
    ).get(sessionId, productId, variantId, warehouseId);

    const targetQty = existing ? existing.quantity + qty : qty;

    if (targetQty < minQty) {
      return next(new ApiError(400, 'BAD_REQUEST', `Minimum quantity allowed is ${minQty}.`, 'VALIDATION_FAILED'));
    }
    if (targetQty > finalMax) {
      return next(new ApiError(400, 'BAD_REQUEST', `Maximum quantity allowed is ${finalMax}.`, 'VALIDATION_FAILED'));
    }
    
    const currentCartQuantity = db.prepare('SELECT SUM(quantity) as sum FROM cart_items WHERE sessionId = ?').get(sessionId).sum || 0;
    if (currentCartQuantity + qty > GLOBAL_MAX_QUANTITY_PER_ORDER) {
      return next(new ApiError(400, 'BAD_REQUEST', `Maximum quantity per order is ${GLOBAL_MAX_QUANTITY_PER_ORDER}.`, 'VALIDATION_FAILED'));
    }

    // Wait, earlier validations checked existence, we can proceed.

    const stock = db.prepare('SELECT * FROM warehouse_stock WHERE productId = ? AND variantId = ? AND warehouseId = ?').get(productId, variantId, warehouseId);
    if (!stock || stock.availableQuantity < targetQty) {
      return next(new ApiError(409, 'CONFLICT', `Insufficient stock for product ${productId} variant ${variantId} at warehouse ${warehouseId}.`, 'CONFLICT_ERROR'));
    }

    const now = new Date().toISOString();
    const unitPrice = variant.price;
    const discount = product.discountPercentage > 0 ? (unitPrice * product.discountPercentage / 100) : 0;
    const tax = unitPrice * 0.18;
    const lineTotal = (unitPrice - discount + tax) * qty;

    if (existing) {
      db.prepare(`
        UPDATE cart_items SET quantity = ?, lineTotal = ?, updatedAt = ?, version = version + 1 WHERE cartItemId = ?
      `).run(targetQty, (unitPrice - discount + tax) * targetQty, now, existing.cartItemId);
    } else {
      let fallbackImage = '/fallback.png';
      try {
        const parsedImages = product.images ? JSON.parse(product.images) : [];
        if (parsedImages.length > 0) fallbackImage = parsedImages[0];
      } catch (e) {}

      db.prepare(`
        INSERT INTO cart_items (cartItemId, cartId, sessionId, productId, sku, productNameSnapshot, productImageSnapshot, brandSnapshot, variantSnapshot, variantId, quantity, unitPrice, discount, tax, lineTotal, warehouseId, stockStatus, addedAt, updatedAt, lengthMillimeters, widthMillimeters, heightMillimeters, fragile, restricted, currency, version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IN_STOCK', ?, ?, ?, ?, ?, ?, ?, 'INR', 1)
      `).run(
        uuidv4(),
        cart.cartId,
        sessionId,
        productId,
        variant.sku,
        product.name,
        product.imageUrl || fallbackImage,
        product.brand,
        variant.variantName,
        variant.variantId,
        qty,
        unitPrice,
        discount,
        tax,
        lineTotal,
        warehouseId,
        now,
        now,
        product.lengthMillimeters || 0,
        product.widthMillimeters || 0,
        product.heightMillimeters || 0,
        product.fragile || 0,
        product.restricted || 0
      );
    }

    updateCartTotals(sessionId, tenantId);

    emitBackendCartEvent('PRODUCT_ADDED_TO_CART', req, cart.cartId, sessionId, tenantId, {
      cartId: cart.cartId,
      productId: product.productId,
      sku: variant.sku,
      productName: product.name,
      selectedVariant: variant.variantName,
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
      warehouseId
    });

    res.json(buildCartResponse(sessionId, tenantId));
  };

  router.post('/:sessionId/items', addItemHandler);
  router.post('/:sessionId/add', addItemHandler); // legacy alias

  // ─── PATCH /api/cart/:sessionId/items/:productId ─────────────────────────
  router.patch('/:sessionId/items/:productId', (req, res, next) => {
    const { sessionId, productId } = req.params;
    const tenantId = req.tenantId;
    const { quantity } = req.body;
    const qty = parseInt(quantity);
    if (!Number.isInteger(qty)) {
      return next(new ApiError(400, 'BAD_REQUEST', 'quantity must be a positive integer.', 'VALIDATION_FAILED'))
    }

    const cart = getOrCreateCart(sessionId, tenantId);
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }

    const clientVersion = req.body.cartVersion || req.headers['x-cart-version'] || req.query.cartVersion;
    if (clientVersion && parseInt(clientVersion, 10) !== cart.version) {
      return res.status(409).json({ error: 'VERSION_CONFLICT', message: 'Stale cart version.', cart: buildCartResponse(sessionId, tenantId) });
    }

    const product = db.prepare('SELECT * FROM products WHERE productId = ?').get(productId);
    if (!product) return next(new ApiError(404, 'NOT_FOUND', `Product ${productId} not found.`, 'RESOURCE_NOT_FOUND'));

    const existing = db.prepare('SELECT * FROM cart_items WHERE sessionId = ? AND productId = ?').get(sessionId, productId);
    if (!existing) return next(new ApiError(404, 'NOT_FOUND', 'Cart item not found.', 'RESOURCE_NOT_FOUND'));

    const variant = db.prepare('SELECT * FROM product_variants WHERE variantId = ? AND productId = ?').get(existing.variantId, productId);
    const minQty = product.minQuantity || (variant && variant.minQuantity) || 1;
    const maxQty = product.maxQuantity || (variant && variant.maxQuantity) || MAX_QUANTITY_PER_ITEM;
    const maxRestricted = product.restricted ? 2 : maxQty;
    const finalMax = Math.min(maxQty, maxRestricted);

    if (qty < minQty) {
      return next(new ApiError(400, 'BAD_REQUEST', `Minimum quantity allowed is ${minQty}.`, 'VALIDATION_FAILED'));
    }
    if (qty > finalMax) {
      return next(new ApiError(400, 'BAD_REQUEST', `Maximum quantity allowed is ${finalMax}.`, 'VALIDATION_FAILED'));
    }

    const currentCartQuantity = db.prepare('SELECT SUM(quantity) as sum FROM cart_items WHERE sessionId = ?').get(sessionId).sum || 0;
    const newCartQuantity = currentCartQuantity - existing.quantity + qty;
    if (newCartQuantity > GLOBAL_MAX_QUANTITY_PER_ORDER) {
      return next(new ApiError(400, 'BAD_REQUEST', `Maximum quantity per order is ${GLOBAL_MAX_QUANTITY_PER_ORDER}.`, 'VALIDATION_FAILED'));
    }

    // Fetched product earlier

    const stock = db.prepare('SELECT * FROM warehouse_stock WHERE productId = ? AND variantId = ? AND warehouseId = ?').get(productId, existing.variantId, existing.warehouseId);
    if (!stock || stock.availableQuantity < qty) {
      return next(new ApiError(409, 'CONFLICT', 'Insufficient stock.', 'CONFLICT_ERROR'));
    }

    const previousQuantity = existing.quantity;
    const unitPrice = existing.unitPrice;
    const discount = existing.discount;
    const tax = existing.tax / (previousQuantity || 1);
    const lineTotal = (unitPrice - discount + tax) * qty;

    db.prepare(`
      UPDATE cart_items SET quantity = ?, lineTotal = ?, updatedAt = ?, version = version + 1 WHERE sessionId = ? AND productId = ?
    `).run(qty, lineTotal, new Date().toISOString(), sessionId, productId);
    
    updateCartTotals(sessionId, tenantId);
    const cartResp = buildCartResponse(sessionId, tenantId);

    emitBackendCartEvent('CART_QUANTITY_UPDATED', req, existing.cartId, sessionId, tenantId, {
      cartId: existing.cartId,
      productId: existing.productId,
      sku: existing.sku,
      previousQuantity,
      newQuantity: qty,
      updatedLineTotal: lineTotal,
      updatedCartTotal: cartResp.total,
      stockStatus: existing.stockStatus
    });

    res.json(cartResp);
  });


  // ─── DELETE /api/cart/:sessionId/items/:productId ────────────────────────
  router.delete('/:sessionId/items/:productId', (req, res, next) => {
    const { sessionId, productId } = req.params;
    const tenantId = req.tenantId;
    
    const existing = db.prepare('SELECT * FROM cart_items WHERE sessionId = ? AND productId = ?').get(sessionId, productId);
    if (!existing) {
      return res.json(buildCartResponse(sessionId, tenantId)); // Already removed
    }

    const cart = getOrCreateCart(sessionId, tenantId);
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }

    const clientVersion = req.body.cartVersion || req.headers['x-cart-version'] || req.query.cartVersion;
    if (clientVersion && parseInt(clientVersion, 10) !== cart.version) {
      return res.status(409).json({ error: 'VERSION_CONFLICT', message: 'Stale cart version.', cart: buildCartResponse(sessionId, tenantId) });
    }

    db.prepare('DELETE FROM cart_items WHERE sessionId = ? AND productId = ?').run(sessionId, productId);
    updateCartTotals(sessionId, tenantId);
    const cartResp = buildCartResponse(sessionId, tenantId);

    emitBackendCartEvent('PRODUCT_REMOVED_FROM_CART', req, existing.cartId, sessionId, tenantId, {
      cartId: existing.cartId,
      productId: existing.productId,
      sku: existing.sku,
      removedQuantity: existing.quantity,
      previousLineTotal: existing.lineTotal,
      updatedCartItemCount: cartResp.items.length,
      updatedCartTotal: cartResp.total
    });

    res.json(cartResp);
  });

  // ─── DELETE /api/cart/:sessionId ─────────────────────────────────────────
  router.delete('/:sessionId', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;

    const cart = getOrCreateCart(sessionId, tenantId);
    if (cart.namespaceId && cart.namespaceId !== (process.env.PLATFORM_NAMESPACE_ID || 'default')) {
      return next(new ApiError(403, 'FORBIDDEN', 'Cart belongs to another namespace.', 'ACCESS_DENIED'));
    }

    const clientVersion = req.body.cartVersion || req.headers['x-cart-version'] || req.query.cartVersion;
    if (clientVersion && parseInt(clientVersion, 10) !== cart.version) {
      return res.status(409).json({ error: 'VERSION_CONFLICT', message: 'Stale cart version.', cart: buildCartResponse(sessionId, tenantId) });
    }

    db.prepare('DELETE FROM cart_items WHERE sessionId = ?').run(sessionId);
    updateCartTotals(sessionId, tenantId);
    emitBackendCartEvent('CART_CLEARED', req, cart.cartId, sessionId, tenantId, { cartId: cart.cartId });
    res.json(buildCartResponse(sessionId, tenantId));
  });

  // ─── POST /api/cart/:sessionId/coupon ────────────────────────────────────
  router.post('/:sessionId/coupon', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;
    const { code } = req.body;
    if (!code) return next(new ApiError(400, 'BAD_REQUEST', 'Coupon code is required.', 'VALIDATION_FAILED'));

    const cart = getOrCreateCart(sessionId, tenantId);
    
    const coupon = db.prepare('SELECT * FROM coupons WHERE couponCode = ? AND tenantId = ? AND active = 1').get(code, tenantId);
    
    if (!coupon) return next(new ApiError(404, 'NOT_FOUND', 'Invalid or inactive coupon.', 'RESOURCE_NOT_FOUND'));
    
    const now = new Date().toISOString();
    if (coupon.startDate && now < coupon.startDate) return next(new ApiError(400, 'BAD_REQUEST', 'Coupon is not yet active.', 'VALIDATION_FAILED'));
    if (coupon.endDate && now > coupon.endDate) return next(new ApiError(400, 'BAD_REQUEST', 'Coupon has expired.', 'VALIDATION_FAILED'));
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) return next(new ApiError(400, 'BAD_REQUEST', 'Coupon usage limit reached.', 'VALIDATION_FAILED'));

    const { subtotal } = recalcCart(sessionId);
    if (coupon.minCartValue && subtotal < coupon.minCartValue) {
       return next(new ApiError(400, 'BAD_REQUEST', `Minimum cart value of ${coupon.minCartValue} required.`, 'VALIDATION_FAILED'));
    }

    db.prepare('UPDATE carts SET appliedCouponCode = ?, version = version + 1 WHERE sessionId = ? AND tenantId = ?').run(code, sessionId, tenantId);
    updateCartTotals(sessionId, tenantId);
    res.json(buildCartResponse(sessionId, tenantId));
  });

  // ─── DELETE /api/cart/:sessionId/coupon ──────────────────────────────────
  router.delete('/:sessionId/coupon', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId;
    db.prepare('UPDATE carts SET appliedCouponCode = NULL, version = version + 1 WHERE sessionId = ? AND tenantId = ?').run(sessionId, tenantId);
    updateCartTotals(sessionId, tenantId);
    res.json(buildCartResponse(sessionId, tenantId));
  });

  return router;
};
