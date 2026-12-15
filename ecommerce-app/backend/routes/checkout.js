/**
 * routes/checkout.js
 * Checkout endpoint — idempotent order creation + workflow execution.
 *
 * POST /api/checkout/:sessionId
 *   Requires: Idempotency-Key header
 *   Persists a full order with lifecycle fields and starts the shopsphere-order-v2 workflow.
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { maskEmail, maskPhone } = require('../utils/privacy');
const sessionValidator = require('../middleware/sessionValidator');
const { extractCustomerFromRequest } = require('./auth');

const ALLOWED_PAYMENT_METHODS = new Set(['UPI', 'Credit/Debit Card', 'Net Banking', 'Cash on Delivery']);

function validateCheckoutDetails(body) {
  const errors = {};
  const {
    customerName = '',
    customerEmail = '',
    customerPhone = '',
    shippingAddress = null,
    paymentMethod = '',
    paymentDetails = null,
  } = body || {};

  if (typeof customerName !== 'string' || customerName.trim().length < 2) {
    errors.customerName = 'Full name is required (at least 2 characters).';
  }
  if (typeof customerEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
    errors.customerEmail = 'A valid email address is required.';
  }
  const phoneDigits = typeof customerPhone === 'string' ? customerPhone.replace(/\D/g, '') : '';
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.customerPhone = 'A valid 10-digit phone number is required.';
  }

  if (!shippingAddress || typeof shippingAddress !== 'object') {
    errors.shippingAddress = 'Complete shipping address is required.';
  } else {
    if (typeof shippingAddress.line1 !== 'string' || shippingAddress.line1.trim().length < 5) {
      errors.line1 = 'Address line 1 is required (at least 5 characters).';
    }
    if (typeof shippingAddress.city !== 'string' || shippingAddress.city.trim().length < 2) {
      errors.city = 'City is required.';
    }
    if (typeof shippingAddress.state !== 'string' || shippingAddress.state.trim().length < 2) {
      errors.state = 'State is required.';
    }
    if (typeof shippingAddress.pin !== 'string' || !/^\d{5,6}$/.test(shippingAddress.pin.trim())) {
      errors.pin = 'A valid 5 or 6 digit PIN code is required.';
    }
  }

  if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    errors.paymentMethod = 'Please select a valid payment method.';
  } else if (paymentMethod === 'UPI') {
    const upiId = paymentDetails?.upiId;
    if (typeof upiId !== 'string' || !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) {
      errors.upiId = 'A valid UPI ID (e.g., name@upi) is required.';
    }
  } else if (paymentMethod === 'Credit/Debit Card') {
    const num = String(paymentDetails?.cardNumber || '').replace(/\s+/g, '');
    const exp = String(paymentDetails?.cardExpiry || '').trim();
    const cvv = String(paymentDetails?.cardCvv || '').trim();
    if (!/^\d{13,19}$/.test(num)) {
      errors.cardNumber = 'A valid 13-19 digit card number is required.';
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(exp)) {
      errors.cardExpiry = 'Card expiry in MM/YY format is required.';
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      errors.cardCvv = 'A valid 3 or 4 digit CVV is required.';
    }
  } else if (paymentMethod === 'Net Banking') {
    if (typeof paymentDetails?.bankName !== 'string' || paymentDetails.bankName.trim().length < 2) {
      errors.bankName = 'Please select a bank for Net Banking.';
    }
  }

  return errors;
}

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';

function getOrchestratorConfig() {
  try {
    const configPath = path.join(__dirname, '..', 'orchestrator-config.json');
    delete require.cache[require.resolve(configPath)];
    return require(configPath);
  } catch (e) {
    console.warn('[Checkout] Could not load orchestrator-config.json');
    return {};
  }
}

const { requireIdempotency } = require('../middleware/idempotencyMiddleware');

module.exports = (db) => {
  const router = express.Router();
  router.use(sessionValidator(db));
  
  // Use idempotency for checkout
  const idempotencyMw = requireIdempotency(db);

  router.post('/:sessionId', idempotencyMw, async (req, res, next) => {
    const { sessionId } = req.params;
    const { tenantId } = req;
    const idempotencyKey = req.headers['idempotency-key'];

    if (!idempotencyKey) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Idempotency-Key header is required.', 'VALIDATION_FAILED'))
    }

    const {
      customerName = '',
      customerEmail = '',
      customerPhone = '',
      shippingAddress = null,
      paymentMethod = '',
      paymentDetails = null,
      customerId = null,
      simulatePaymentFailure = false,
      simulateInventoryFailure = false,
      simulateEmailFailure = false,
    } = req.body || {};

    const validationErrors = validateCheckoutDetails(req.body);
    if (Object.keys(validationErrors).length > 0) {
      const firstError = Object.values(validationErrors)[0];
      return next(new ApiError(400, 'BAD_REQUEST', firstError, 'VALIDATION_FAILED', { errors: validationErrors }));
    }

    const config = getOrchestratorConfig();
    const namespaceId = config.namespaceId || process.env.PLATFORM_NAMESPACE_ID || 'default';
    const workflowId = config.orderWorkflowV2Id || config.checkoutWorkflowId;
    if (!workflowId) {
      return next(new ApiError(503, 'SERVICE_UNAVAILABLE', 'Orchestrator workflow is not configured.', 'SERVICE_UNAVAILABLE'))
    }

    const crypto = require('crypto');
    const payloadFingerprint = req.idempotencyPayloadFingerprint;

    // ─── Resolve Customer ID from Auth Token or Session ─────────────────────
    const authCustomer = extractCustomerFromRequest(req);
    let resolvedCustomerId = authCustomer?.customerId || customerId;
    if (!resolvedCustomerId) {
      const sessionRec = db.prepare('SELECT customerId FROM customer_sessions WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
      if (sessionRec && sessionRec.customerId) {
        resolvedCustomerId = sessionRec.customerId;
      }
    }

    // ─── Validate cart items ───────────────────────────────────────────────
    const cartItems = db.prepare('SELECT * FROM cart_items WHERE sessionId = ?').all(sessionId);

    if (cartItems.length === 0) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Cart is empty. Add items before checking out.', 'VALIDATION_FAILED'))
    }

    for (const item of cartItems) {
      if (!item.productId || !item.variantId || !item.warehouseId || !item.quantity || item.quantity <= 0) {
        return next(new ApiError(400, 'BAD_REQUEST', 'Invalid cart items.', 'VALIDATION_FAILED'));
      }
    }

    // ─── Resolve items from backend catalogue ───────────────────────────────
    const resolvedItems = [];
    let hasRestrictedItems = false;
    let hasFragileItems = false;
    
    for (const item of cartItems) {
      const productId = item.productId || item.id;
      const variantId = item.variantId;
      const warehouseId = item.warehouseId;
      
      const product = db.prepare('SELECT * FROM products WHERE productId = ?').get(productId);
      if (!product) return next(new ApiError(400, 'BAD_REQUEST', `Product ${productId} not found.`, 'VALIDATION_FAILED'));

      const variant = db.prepare('SELECT * FROM product_variants WHERE variantId = ? AND productId = ?').get(variantId, productId);
      if (!variant) return next(new ApiError(400, 'BAD_REQUEST', `Variant ${variantId} not found.`, 'VALIDATION_FAILED'));

      const stock = db.prepare('SELECT * FROM warehouse_stock WHERE productId = ? AND variantId = ? AND warehouseId = ?').get(productId, variantId, warehouseId);
      if (!stock || stock.availableQuantity < item.quantity) {
        return next(new ApiError(409, 'CONFLICT', `Insufficient stock for product ${productId}.`, 'CONFLICT_ERROR'));
      }

      const unitPrice = variant.price;
      const discount = product.discountPercentage ? (unitPrice * (product.discountPercentage / 100)) : 0;
      const tax = unitPrice * 0.18;
      const lineTotal = (unitPrice + tax) * item.quantity;
      
      let fallbackImage = '/fallback.png';
      try {
        const parsedImages = product.images ? JSON.parse(product.images) : [];
        if (parsedImages.length > 0) fallbackImage = parsedImages[0];
      } catch (e) {}

      if (product.restricted) hasRestrictedItems = true;
      if (product.fragile) hasFragileItems = true;

      resolvedItems.push({
        productId: product.productId,
        variantId: variant.variantId,
        sku: variant.sku,
        productNameSnapshot: product.name,
        imageSnapshot: product.imageUrl || fallbackImage,
        brandSnapshot: product.brand,
        variantSnapshot: variant.variantName,
        quantity: item.quantity,
        unitPrice,
        discount,
        tax: Math.round(tax * 100) / 100,
        lineTotal: Math.round(lineTotal * 100) / 100,
        warehouseId: warehouseId,
        lengthMillimeters: product.lengthMillimeters || 0,
        widthMillimeters: product.widthMillimeters || 0,
        heightMillimeters: product.heightMillimeters || 0,
        weightGrams: variant.weightGrams || 500,
        fragile: product.fragile || 0,
        restricted: product.restricted || 0,
      });
    }

    const subtotal = resolvedItems.reduce((s, i) => s + (i.unitPrice * i.quantity), 0);
    const cartRec = db.prepare('SELECT * FROM carts WHERE sessionId = ? AND tenantId = ?').get(sessionId, tenantId);
    let discount = 0;
    if (cartRec && cartRec.appliedCouponCode) {
      const coupon = db.prepare('SELECT * FROM coupons WHERE couponCode = ? AND active = 1').get(cartRec.appliedCouponCode);
      if (coupon && subtotal >= (coupon.minCartValue || 0)) {
        discount = coupon.discountType === 'PERCENTAGE' ? subtotal * (coupon.discountValue / 100) : coupon.discountValue;
        if (coupon.maxDiscount && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
      }
    }
    
    const taxableAmount = Math.max(0, subtotal - discount);
    const tax = taxableAmount * 0.18;
    const deliveryFee = taxableAmount > 499 ? 0 : 50;
    const totalAmount = taxableAmount + tax + deliveryFee;

    if (totalAmount <= 0) return next(new ApiError(400, 'BAD_REQUEST', 'Order total must be greater than zero.', 'VALIDATION_FAILED'));

    const orderId = uuidv4();
    const orderNumber = `ORD-2026-${uuidv4().substring(0, 6).toUpperCase()}`;
    const now = new Date().toISOString();

    // ─── Transactional DB Persistence (Order + Idempotency Key) ───────────
    try {
      const persistOrderTx = db.transaction(() => {
        // Insert idempotency key as PENDING
        db.prepare(`
          INSERT INTO idempotency_keys (idempotencyKey, tenantId, namespaceId, sessionId, customerId, orderId, payloadFingerprint, status, createdAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
        `).run(idempotencyKey, tenantId, namespaceId, sessionId, resolvedCustomerId || null, orderId, payloadFingerprint, now);

        const formattedAddressJson = JSON.stringify({
          fullName: String(customerName).trim(),
          addressLine1: String(shippingAddress.line1).trim(),
          city: String(shippingAddress.city).trim(),
          state: String(shippingAddress.state).trim(),
          pinCode: String(shippingAddress.pin).trim(),
          mobile: String(customerPhone).trim(),
        });

        // Insert order as ORDER_CREATED
        db.prepare(`
          INSERT INTO orders (
            orderId, tenantId, namespaceId, customerId, sessionId,
            idempotencyKey, sourceApplication,
            orderStatus, paymentStatus, inventoryStatus, pickingStatus,
            packingStatus, approvalStatus, dispatchStatus, deliveryStatus,
            currency, subtotalMinorUnits, discountMinorUnits, taxMinorUnits, deliveryFeeMinorUnits,
            totalAmountMinorUnits, customerName, customerEmail, customerPhone, shippingAddressJson, paymentMethod,
            appliedCouponCode, createdAt, updatedAt, orderNumber, businessReferenceId
          ) VALUES (
            ?, ?, ?, ?, ?,
            ?, 'SHOPSPHERE',
            'ORDER_CREATED', 'PENDING', 'PENDING', 'PENDING',
            'PENDING', 'PENDING', 'PENDING', 'PENDING',
            'INR', ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?
          )
        `).run(
          orderId, tenantId, namespaceId, resolvedCustomerId || null, sessionId,
          idempotencyKey,
          Math.round(subtotal * 100), Math.round(discount * 100), Math.round(tax * 100), Math.round(deliveryFee * 100),
          Math.round(totalAmount * 100), String(customerName).trim(), String(customerEmail).trim(), String(customerPhone).trim(),
          formattedAddressJson, paymentMethod,
          cartRec ? cartRec.appliedCouponCode : null, now, now, orderNumber, orderNumber
        );

        // Insert initial order status history
        db.prepare(`
          INSERT INTO order_status_history (
            historyId, orderId, tenantId, previousStatus, newStatus,
            reason, sourceApplication, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(uuidv4(), orderId, tenantId, null, 'ORDER_CREATED', null, 'SHOPSPHERE', now);

        // Insert items
        const insertItem = db.prepare(`
          INSERT INTO order_items (
            orderItemId, orderId, productId, sku, productNameSnapshot, imageSnapshot,
            brandSnapshot, variantSnapshot, quantity, unitPriceMinorUnits, discountMinorUnits, taxMinorUnits,
            lineTotalMinorUnits, warehouseId, lengthMillimeters, widthMillimeters, heightMillimeters,
            weightGrams, fragile, restricted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const item of resolvedItems) {
          insertItem.run(
            uuidv4(), orderId,
            item.productId, item.sku, item.productNameSnapshot, item.imageSnapshot,
            item.brandSnapshot, item.variantSnapshot, item.quantity, Math.round(item.unitPrice * 100),
            Math.round(item.discount * 100), Math.round(item.tax * 100), Math.round(item.lineTotal * 100), item.warehouseId,
            item.lengthMillimeters, item.widthMillimeters, item.heightMillimeters,
            item.weightGrams, item.fragile, item.restricted
          );
        }

        // Clear cart
        db.prepare('DELETE FROM cart_items WHERE sessionId = ?').run(sessionId);
        db.prepare('DELETE FROM carts WHERE sessionId = ? AND tenantId = ?').run(sessionId, tenantId);
      });
      persistOrderTx();
    } catch (e) {
      if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return next(new ApiError(409, 'CONFLICT', 'Concurrent request in progress.', 'CONFLICT_ERROR'));
      }
      console.error('[Checkout] DB persistence error:', e.message);
      return next(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Failed to save order to database.', 'INTERNAL_ERROR'));
    }

    // ─── Build structured workflow input ──────────────────────────────────
    const workflowInput = JSON.stringify({
      orderId,
      sessionId,
      customerId: resolvedCustomerId || null,
      customerEmail: maskEmail(customerEmail),
      customerPhone: maskPhone(customerPhone),
      tenantId: tenantId,
      namespaceId,
      items: resolvedItems,
      subtotal: Math.round(subtotal * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      deliveryFee: Math.round(deliveryFee * 100) / 100,
      discount: Math.round(discount * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
      currency: 'INR',
      sourceApplication: 'SHOPSPHERE',
      businessReferenceType: 'ORDER',
      businessReferenceId: orderNumber,
      orderNumber: orderNumber,
      requestedAt: now,
      simulatePaymentFailure,
      simulateInventoryFailure,
      simulateEmailFailure,
      hasRestrictedItems,
      hasFragileItems,
    });

    // ─── Submit workflow to control-plane ─────────────────────────────────
    let workflowExecutionId = null;
    let workflowStatus = 'UNKNOWN';

    try {
      const resp = await axios.post(
        `${ORCHESTRATOR_URL}/api/v1/workflows/${workflowId}/executions`,
        {
          input: workflowInput,
          requestedBy: resolvedCustomerId || sessionId,
          idempotencyKey,
        },
        {
          headers: {
            'X-Tenant-ID': tenantId,
            'Content-Type': 'application/json',
            'X-Correlation-ID': req.correlationId || (req.headers && req.headers['x-correlation-id'])
          },
          timeout: 15000,
        }
      );
      workflowExecutionId = resp.data.executionId || resp.data.id;
      workflowStatus = resp.data.status || 'CREATED';
      console.log(`[Checkout] Workflow dispatched. Order: ${orderId}, Execution: ${workflowExecutionId}`);
      
      // Update order and idempotency key on success
      const responseBody = {
        orderId,
        orderNumber,
        workflowExecutionId,
        orderStatus: 'PROCESSING',
        workflowStatus,
        message: 'Order placed successfully.',
      };

      try {
        db.transaction(() => {
          const updateRes = db.prepare(`UPDATE orders SET orderStatus = 'PROCESSING', workflowExecutionId = ?, workflowStatus = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND tenantId = ? AND version = 1`)
            .run(workflowExecutionId, workflowStatus, new Date().toISOString(), orderId, tenantId);
          
          if (updateRes.changes === 0) {
            throw new Error('VERSION_CONFLICT');
          }

          db.prepare(`
            INSERT INTO order_status_history (
              historyId, orderId, tenantId, previousStatus, newStatus,
              reason, sourceApplication, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(uuidv4(), orderId, tenantId, 'ORDER_CREATED', 'PROCESSING', null, 'SHOPSPHERE', new Date().toISOString());
          
          db.prepare(`UPDATE idempotency_keys SET status = 'COMPLETED', workflowExecutionId = ?, responseBody = ? WHERE idempotencyKey = ? AND tenantId = ?`)
            .run(workflowExecutionId, JSON.stringify(responseBody), idempotencyKey, tenantId);
        })();
      } catch (err) {
        if (err.message === 'VERSION_CONFLICT') {
           console.warn(`[Checkout] Version conflict updating order ${orderId} to PROCESSING.`);
           return next(new ApiError(409, 'CONFLICT', 'Order was modified concurrently.', 'VERSION_CONFLICT'));
        }
        throw err;
      }

const { touchCustomerSession, publishToControlPlaneSse } = require('../utils/liveTelemetry');
      // Emit ORDER_PROCESSING event
      const eventId = uuidv4();
      const correlationId = req.correlationId || (req.headers && req.headers['x-correlation-id']) || null;
      const metadata = { totalAmount, currency: 'INR', itemCount: resolvedItems.length };

      db.prepare(`
        INSERT OR IGNORE INTO customer_events (
          eventId, eventType, tenantId, namespaceId, sourceApplication,
          sessionId, customerId, orderId, workflowExecutionId,
          businessReferenceType, businessReferenceId,
          severity, payload, timestamp, correlationId
        ) VALUES (?, 'ORDER_PROCESSING', ?, ?, 'SHOPSPHERE', ?, ?, ?, ?, 'ORDER', ?, 'INFO', ?, ?, ?)
      `).run(eventId, tenantId, namespaceId, sessionId, resolvedCustomerId || null, orderId, workflowExecutionId, orderId, JSON.stringify(metadata), now, correlationId);

      const eventPayload = {
        eventId, eventType: 'ORDER_PROCESSING', tenantId, namespaceId, sourceApplication: 'SHOPSPHERE',
        sessionId, customerId: resolvedCustomerId || null, orderId, workflowExecutionId,
        businessReferenceType: 'ORDER', businessReferenceId: orderId, timestamp: now, correlationId, metadata
      };

      touchCustomerSession(db, {
        sessionId,
        tenantId,
        customerId: resolvedCustomerId || null,
        currentPage: `/order-success/${orderId}`,
        currentAction: `Placed Order ${orderNumber}`,
        req,
      });
      publishToControlPlaneSse(eventPayload, correlationId || 'N/A');

      return res.json(responseBody);
    } catch (e) {
      console.error('[Checkout] Failed to dispatch workflow:', e.message);
      const failureReason = e.response ? JSON.stringify(e.response.data) : e.message;

      // Update order and idempotency key on failure
      try {
        db.transaction(() => {
          const updateRes = db.prepare(`UPDATE orders SET orderStatus = 'FAILED', failureReason = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND tenantId = ? AND version = 1`)
            .run(failureReason, new Date().toISOString(), orderId, tenantId);

          if (updateRes.changes === 0) {
            throw new Error('VERSION_CONFLICT');
          }

          db.prepare(`
            INSERT INTO order_status_history (
              historyId, orderId, tenantId, previousStatus, newStatus,
              reason, sourceApplication, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(uuidv4(), orderId, tenantId, 'ORDER_CREATED', 'FAILED', failureReason, 'SHOPSPHERE', new Date().toISOString());
          
          db.prepare(`UPDATE idempotency_keys SET status = 'FAILED', failureDetails = ? WHERE idempotencyKey = ? AND tenantId = ?`)
            .run(failureReason, idempotencyKey, tenantId);
        })();
      } catch (err) {
        if (err.message === 'VERSION_CONFLICT') {
           console.warn(`[Checkout] Version conflict updating order ${orderId} to FAILED.`);
           // We might still want to return 502 for the caller
        } else {
           throw err;
        }
      }

      return next(new ApiError(502, 'UPSTREAM_ERROR', 'Orchestrator is unavailable. Order was created but processing failed.', 'UPSTREAM_FAILURE', failureReason));
    }
  });

  return router;
};
