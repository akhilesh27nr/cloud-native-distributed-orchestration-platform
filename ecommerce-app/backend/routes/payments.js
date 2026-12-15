/**
 * routes/payments.js
 * Internal API for worker agents to process payments idempotently.
 */
const express = require('express');

module.exports = (db) => {
  const router = express.Router();

  // POST /internal/v1/payments/process
  router.post('/process', (req, res) => {
    const { orderId, amount, currency, simulatePaymentFailure } = req.body;
    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
    
    if (!orderId || !amount) {
      return res.status(400).json({ error: 'orderId and amount are required.' });
    }

    const idempotencyKey = `payment:${orderId}`;

    try {
      let result;
      db.transaction(() => {
        // Enforce backend-calculated total
        const order = db.prepare('SELECT tenantId, totalAmountMinorUnits FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId)
                   || db.prepare('SELECT tenantId, totalAmountMinorUnits FROM orders WHERE orderId = ?').get(orderId);
        if (!order) {
            throw new Error('Order not found.');
        }
        const effectiveTenant = order.tenantId || tenantId;
        const amountMinorUnits = Math.round(amount * 100);
        if (Math.abs(order.totalAmountMinorUnits - amountMinorUnits) > 200) { // Allow slight difference for float rounding
            throw new Error(`Payment amount mismatch. Expected: ${order.totalAmountMinorUnits / 100}, Provided: ${amount}`);
        }

        // Check idempotency via DB
        const existing = db.prepare('SELECT * FROM payments WHERE idempotencyKey = ?').get(idempotencyKey);
        
        if (existing) {
          result = {
            orderId,
            paymentStatus: existing.status,
            transactionId: existing.providerReference,
            amount: existing.amount,
            currency: existing.currency,
            processedAt: existing.createdAt,
            idempotent: true
          };
          return; // Exit transaction block
        }

        if (simulatePaymentFailure) {
          const { v4: uuidv4 } = require('uuid');
          db.prepare(`
            INSERT INTO payments (
              paymentId, orderId, tenantId, idempotencyKey, amount, currency,
              providerReference, status, responseMetadata, createdAt
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            uuidv4(), orderId, effectiveTenant, idempotencyKey, amount, currency || 'INR',
            'FAIL-' + Date.now(), 'FAILED', JSON.stringify({ error: 'card declined' }), new Date().toISOString()
          );
          throw new Error('Simulated payment failure — card declined for demo');
        }

        const { v4: uuidv4 } = require('uuid');
        const paymentId = uuidv4();
        const transactionId = 'PAY-' + uuidv4().substring(0, 8).toUpperCase();
        const now = new Date().toISOString();

        db.prepare(`
          INSERT INTO payments (
            paymentId, orderId, tenantId, idempotencyKey, amount, currency,
            providerReference, status, responseMetadata, createdAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          paymentId, orderId, effectiveTenant, idempotencyKey, amount, currency || 'INR',
          transactionId, 'APPROVED', JSON.stringify({ gateway: 'demo' }), now
        );

        result = {
          orderId,
          paymentStatus: 'APPROVED',
          transactionId,
          amount,
          currency: currency || 'INR',
          processedAt: now,
          idempotent: false
        };
      })();

      res.json(result);
    } catch (err) {
      console.error('[Payments] Process failed:', err.message);
      res.status(400).json({ error: err.message });
    }
  });

  // POST /internal/v1/payments/refund
  router.post('/refund', (req, res) => {
    const { orderId } = req.body;
    const tenantId = req.headers['x-tenant-id'];

    if (!orderId) {
      return res.status(400).json({ error: 'orderId is required.' });
    }

    try {
      let result;
      db.transaction(() => {
        // In a real system, you would call the payment gateway to refund.
        // For now, we record a REFUNDED status.
        const existing = db.prepare('SELECT * FROM payments WHERE orderId = ? AND status = ?').get(orderId, 'APPROVED');
        if (!existing) {
          // Check if already refunded idempotently
          const refunded = db.prepare('SELECT * FROM payments WHERE orderId = ? AND status = ?').get(orderId, 'REFUNDED');
          if (refunded) {
             result = { orderId, status: 'REFUNDED', refundedAt: refunded.updatedAt, idempotent: true };
             return;
          }
          result = { orderId, status: 'NO_PAYMENT_FOUND' };
          return;
        }

        // Validate order state
        const order = db.prepare('SELECT orderStatus FROM orders WHERE orderId = ?').get(orderId);
        if (order && !['CANCELLED', 'FAILED', 'REFUNDED'].includes(order.orderStatus)) {
           throw new Error(`Cannot refund payment. Order is in ${order.orderStatus} state. Cancel order first.`);
        }

        const now = new Date().toISOString();
        db.prepare('UPDATE payments SET status = ?, updatedAt = ? WHERE paymentId = ?').run('REFUNDED', now, existing.paymentId);
        
        result = {
          orderId,
          status: 'REFUNDED',
          refundedAt: now
        };
      })();
      res.json(result);
    } catch (err) {
      console.error('[Payments] Refund failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
