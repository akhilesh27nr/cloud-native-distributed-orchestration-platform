/**
 * routes/fraud.js
 * Internal API for assessing order fraud risk securely.
 */
const express = require('express');
const { v4: uuidv4 } = require('uuid');

module.exports = (db) => {
  const router = express.Router();

  router.post('/:orderId', (req, res) => {
    const { orderId } = req.params;
    const { hasRestrictedItems } = req.body;
    const tenantId = req.headers['x-tenant-id'] || req.tenantId || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';

    if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

    try {
      const order = db.prepare('SELECT * FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId)
                 || db.prepare('SELECT * FROM orders WHERE orderId = ?').get(orderId);
      if (!order) return res.status(404).json({ error: 'Order not found.' });

      const session = db.prepare('SELECT * FROM customer_sessions WHERE sessionId = ?').get(order.sessionId);
      
      let riskScore = 10; // base score
      let reasons = [];

      // High value (convert minor units -> currency units cleanly)
      const orderTotal = order.totalAmount != null
        ? Number(order.totalAmount)
        : (order.totalAmountMinorUnits != null ? Number(order.totalAmountMinorUnits) / 100.0 : 0);
      if (orderTotal > 500000) {
        riskScore += 60;
        reasons.push('HIGH_ORDER_VALUE');
      } else if (orderTotal > 100000) {
        riskScore += 25;
        reasons.push('MODERATE_ORDER_VALUE');
      }

      // Session Risk
      if (session && session.riskStatus === 'HIGH') {
        riskScore += 40;
        reasons.push('HIGH_RISK_SESSION');
      }

      // Restricted Items
      if (hasRestrictedItems) {
        riskScore += 30;
        reasons.push('RESTRICTED_ITEMS_PRESENT');
      }

      // Historical failures (dummy check)
      const recentFailures = db.prepare('SELECT COUNT(*) as cnt FROM customer_events WHERE sessionId = ? AND eventType = ?').get(order.sessionId, 'PAYMENT_FAILED');
      if (recentFailures && recentFailures.cnt > 2) {
         riskScore += 35;
         reasons.push('MULTIPLE_RECENT_PAYMENT_FAILURES');
      }

      let riskLevel = 'LOW';
      if (riskScore >= 80) riskLevel = 'CRITICAL';
      else if (riskScore >= 60) riskLevel = 'HIGH';
      else if (riskScore >= 30) riskLevel = 'MEDIUM';

      const decision = riskScore >= 80 ? 'REJECT' : (riskScore >= 60 ? 'MANUAL_REVIEW' : 'APPROVE');

      res.json({
        orderId,
        riskScore,
        riskLevel,
        decision,
        reasonCodes: reasons,
        ruleVersion: '1.0.0',
        manualReviewRequired: decision === 'MANUAL_REVIEW',
        checkedAt: new Date().toISOString(),
        riskCheckId: 'RISK-' + uuidv4().substring(0, 8).toUpperCase()
      });

    } catch (err) {
      console.error('[Fraud] Check failed:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
