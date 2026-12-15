/**
 * routes/orders.js
 * Order management API (v1).
 *
 * Endpoints:
 *   GET /api/v1/orders                      — paginated orders list
 *   GET /api/v1/orders/:orderId             — full order + live workflow status
 *   GET /api/v1/orders/:orderId/timeline    — order lifecycle timeline
 *   GET /api/v1/orders/:orderId/workflow    — workflow execution details proxy
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const sessionValidator = require('../middleware/sessionValidator');
const axios = require('axios');
const path = require('path');
const { maskPhone } = require('../utils/privacy');
const { optionalAuth, requireAuth, requireRole } = require('../middleware/authValidator');
const { extractCustomerFromRequest } = require('./auth');

function assertOrderAccess(req, order, next) {
  if (isAuthorizedOperator(req, order)) return true;
  const authCustomer = extractCustomerFromRequest(req);
  const custId = authCustomer?.customerId || req.session?.customerId || null;
  const sessId = req.session?.sessionId || req.headers['x-session-id'] || null;
  if (!sessId && !custId) {
    next(new ApiError(403, 'FORBIDDEN', 'Access denied.', 'ACCESS_DENIED'));
    return false;
  }
  if (custId && order.customerId !== custId && order.sessionId !== sessId) {
    next(new ApiError(403, 'FORBIDDEN', 'Access denied.', 'ACCESS_DENIED'));
    return false;
  }
  if (!custId && sessId && order.sessionId !== sessId) {
    next(new ApiError(403, 'FORBIDDEN', 'Access denied.', 'ACCESS_DENIED'));
    return false;
  }
  return true;
}

function isAuthorizedOperator(req, order = null) {
  if (!req.user) return false;
  const roles = req.user.realm_access?.roles || [];
  
  if (roles.includes('PLATFORM_ADMIN')) return true;
  if (roles.includes('OPERATOR') || roles.includes('WORKER')) {
    if (order) {
      if (req.user.tenantId && req.user.tenantId !== order.tenantId) return false;
      if (req.user.namespaceId && req.user.namespaceId !== order.namespaceId) return false;
    } else {
      const reqTenantId = req.headers['x-tenant-id'] || req.tenantId;
      const reqNamespaceId = req.headers['x-namespace-id'];
      if (req.user.tenantId && req.user.tenantId !== reqTenantId) return false;
      if (req.user.namespaceId && reqNamespaceId && req.user.namespaceId !== reqNamespaceId) return false;
    }
    return true;
  }
  return false;
}


const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';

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
  router.use(sessionValidator(db));
  router.use(optionalAuth(db));

  function emitOrderLifecycleEvent(tenantId, orderId, newStatus, previousStatus, correlationId) {
    const { v4: uuidv4 } = require('uuid');
    const eventId = uuidv4();
    const now = new Date().toISOString();
    try {
      db.prepare(`
        INSERT OR IGNORE INTO customer_events (
          eventId, eventType, tenantId, namespaceId, sourceApplication,
          orderId, businessReferenceType, businessReferenceId,
          severity, payload, timestamp, correlationId
        ) VALUES (?, ?, ?, 'default', 'SHOPSPHERE', ?, 'ORDER', ?, 'INFO', ?, ?, ?)
      `).run(eventId, newStatus, tenantId, orderId, orderId, JSON.stringify({ previousStatus, newStatus }), now, correlationId);
      
      const payloadObj = {
          eventId, eventType: newStatus, tenantId, namespaceId: 'default', sourceApplication: 'SHOPSPHERE',
          orderId, businessReferenceType: 'ORDER', businessReferenceId: orderId, timestamp: now, correlationId,
          metadata: { previousStatus, newStatus }
      };
      
      db.prepare(`
        INSERT INTO outbox_events (id, eventType, aggregateType, aggregateId, payload, status, createdAt)
        VALUES (?, ?, 'ORDER', ?, ?, 'PENDING', ?)
      `).run(eventId, newStatus, orderId, JSON.stringify(payloadObj), now);
    } catch (e) {
      console.warn('[Orders] Failed to emit order lifecycle event:', e.message);
    }
  }

  // ─── GET /api/v1/orders/active ───────────────────────────────────────────
  router.get('/active', (req, res, next) => {
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
    const { namespaceId } = req.query;

    let query = `
      SELECT o.orderId, o.customerId, o.orderStatus, o.workflowStatus, o.createdAt, o.updatedAt, o.version, o.tenantId, cu.displayName 
      FROM orders o
      LEFT JOIN customers cu ON o.customerId = cu.customerId
      WHERE o.tenantId = ? AND o.orderStatus NOT IN ('DELIVERED', 'COMPLETED', 'CANCELLED', 'FAILED')
    `;
    const params = [tenantId];

    if (namespaceId) {
      query += ` AND o.namespaceId = ?`;
      params.push(namespaceId);
    }
    
    query += ` ORDER BY o.updatedAt DESC LIMIT 200`;

    const orders = db.prepare(query).all(...params);
    
    // Enrich with items
    const enriched = orders.map(order => {
      const items = db.prepare('SELECT orderItemId as itemId, productId, sku, productNameSnapshot as name, imageSnapshot as imageUrl, quantity, (unitPriceMinorUnits / 100.0) as unitPrice, (lineTotalMinorUnits / 100.0) as lineTotal FROM order_items WHERE orderId = ?').all(order.orderId);
      return { ...order, items, itemCount: items.length };
    });

    res.json({
      items: enriched,
      totalItems: enriched.length
    });
  });

  // ─── GET /api/v1/orders ───────────────────────────────────────────────────
  router.get('/', (req, res, next) => {
    const sessionId = req.headers['x-session-id'];
    const authCustomer = extractCustomerFromRequest(req);
    const tenantId = req.tenantId;
    const { customerId, status, page = 0, size = 20 } = req.query;
    const offset = parseInt(page) * parseInt(size);

    const effectiveCustomerId = authCustomer?.customerId || customerId || null;

    let query = `
      SELECT o.orderId, o.orderNumber, o.customerId, o.sessionId, o.orderStatus, o.workflowStatus, o.workflowExecutionId,
             o.paymentStatus, o.inventoryStatus, o.packingStatus, o.approvalStatus, o.dispatchStatus, o.deliveryStatus,
             o.createdAt, o.updatedAt, o.customerPhone, COALESCE(c.displayName, o.customerName) AS customerDisplayName,
             ROUND(COALESCE(o.totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount, o.version
      FROM orders o
      LEFT JOIN customers c ON o.customerId = c.customerId AND o.tenantId = c.tenantId
      WHERE o.tenantId = ?
    `;
    const params = [tenantId];

    if (effectiveCustomerId && sessionId) {
      query += ' AND (o.customerId = ? OR o.sessionId = ?)';
      params.push(effectiveCustomerId, sessionId);
    } else if (sessionId) {
      query += ' AND o.sessionId = ?';
      params.push(sessionId);
    } else if (effectiveCustomerId) {
      query += ' AND o.customerId = ?';
      params.push(effectiveCustomerId);
    }
    if (status) {
      query += ' AND o.orderStatus = ?';
      params.push(status);
    }

    query += ' ORDER BY o.createdAt DESC LIMIT ? OFFSET ?';
    params.push(parseInt(size), offset);

    let orders;
    try {
      orders = db.prepare(query).all(...params);
    } catch {
      // Minimal schema fallback (e.g. isolated unit test tables without customerName/optional statuses)
      let fbQuery = 'SELECT orderId, orderNumber, customerId, sessionId, orderStatus, workflowStatus, workflowExecutionId, createdAt, updatedAt, customerPhone, ROUND(COALESCE(totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount, version FROM orders WHERE tenantId = ?';
      if (effectiveCustomerId && sessionId) fbQuery += ' AND (customerId = ? OR sessionId = ?)';
      else if (sessionId) fbQuery += ' AND sessionId = ?';
      else if (effectiveCustomerId) fbQuery += ' AND customerId = ?';
      if (status) fbQuery += ' AND orderStatus = ?';
      fbQuery += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?';
      orders = db.prepare(fbQuery).all(...params);
    }

    // Attach item counts and mask phone if needed
    const isAuthorized = isAuthorizedOperator(req);
    const enriched = orders.map(order => {
      const items = db.prepare('SELECT orderItemId as itemId, productId, sku, productNameSnapshot as name, imageSnapshot as imageUrl, quantity, (unitPriceMinorUnits / 100.0) as unitPrice, (lineTotalMinorUnits / 100.0) as lineTotal FROM order_items WHERE orderId = ?').all(order.orderId);
      if (!isAuthorized && order.customerPhone) {
        order.customerPhone = maskPhone(order.customerPhone);
      }
      return { ...order, items, itemCount: items.length };
    });

    // Count total items
    let countQuery = 'SELECT COUNT(*) as total FROM orders WHERE tenantId = ?';
    if (effectiveCustomerId && sessionId) countQuery += ' AND (customerId = ? OR sessionId = ?)';
    else if (sessionId) countQuery += ' AND sessionId = ?';
    else if (effectiveCustomerId) countQuery += ' AND customerId = ?';
    if (status) countQuery += ' AND orderStatus = ?';
    const totalItems = db.prepare(countQuery).get(...params.slice(0, params.length - 2)).total;
    const totalPages = Math.ceil(totalItems / parseInt(size));
    const hasNext = parseInt(page) < totalPages - 1;

    res.json({
      items: enriched,
      page: parseInt(page),
      size: parseInt(size),
      totalItems,
      totalPages,
      hasNext,
      hasPrevious: parseInt(page) > 0
    });
  });

  // ─── GET /api/v1/orders/:orderId ──────────────────────────────────────────
  router.get('/:orderId', async (req, res, next) => {
    const { orderId } = req.params;
    const sessionId = req.headers['x-session-id'];
    const tenantId = req.tenantId;

    const order = db.prepare('SELECT orderId, orderNumber, customerId, sessionId, orderStatus, workflowStatus, workflowExecutionId, ROUND(COALESCE(totalAmountMinorUnits, 0) / 100.0, 2) AS totalAmount, version, customerPhone, createdAt, updatedAt FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'))

    const isOperator = isAuthorizedOperator(req, order);
    if (!assertOrderAccess(req, order, next)) return;

    // Attach optional shipping/payment snapshot cleanly
    try {
      const extra = db.prepare('SELECT customerName, shippingAddressJson, paymentMethod FROM orders WHERE orderId = ?').get(orderId);
      if (extra) {
        if (extra.customerName) order.customerName = extra.customerName;
        if (extra.paymentMethod) order.paymentMethod = extra.paymentMethod;
        if (extra.shippingAddressJson) {
          try {
            const addr = JSON.parse(extra.shippingAddressJson);
            if (!isOperator && addr.mobile) addr.mobile = maskPhone(addr.mobile);
            order.shippingAddress = addr;
          } catch {}
        }
      }
    } catch {}

    // Attach items
    const items = db.prepare('SELECT orderItemId as itemId, productId, sku, productNameSnapshot as name, imageSnapshot as imageUrl, quantity, (unitPriceMinorUnits / 100.0) as unitPrice, (lineTotalMinorUnits / 100.0) as lineTotal FROM order_items WHERE orderId = ?').all(orderId);
    order.items = items;

    if (!isOperator && order.customerPhone) {
      order.customerPhone = maskPhone(order.customerPhone);
    }

    // Sync live workflow status from control plane
    if (order.workflowExecutionId && ['ORDER_CREATED', 'PENDING'].includes(order.orderStatus)) {
      try {
        const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/workflow-executions/${order.workflowExecutionId}`, {
          headers: { 'X-Tenant-ID': tenantId, 'X-Correlation-ID': req.correlationId },
          timeout: 1000
        });
        if (resp.data?.status) {
          if (resp.data.status !== order.workflowStatus) {
            try {
              db.transaction(() => {
                const updateWfRes = db.prepare('UPDATE orders SET workflowStatus = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND tenantId = ? AND version = ?')
                  .run(resp.data.status, new Date().toISOString(), orderId, tenantId, order.version);
                if (updateWfRes.changes === 0) throw new Error('VERSION_CONFLICT');
                order.version += 1;
              })();
            } catch (err) { 
              if (err.message === 'VERSION_CONFLICT') {
                return next(new ApiError(409, 'CONFLICT', 'Order was modified concurrently.', 'VERSION_CONFLICT'));
              }
            }
            order.workflowStatus = resp.data.status;
          }
          // ─── Reconciliation Logic ────────────────────────────────────────────────
          function reconcileOrderStatus(orderId, tenantId, currentStatus, workflowResp, db) {
            let expectedStatus = currentStatus;
            
            const payment = db.prepare('SELECT status FROM payments WHERE orderId = ? AND tenantId = ? ORDER BY createdAt DESC LIMIT 1').get(orderId, tenantId);
            const paymentSuccess = payment && payment.status === 'APPROVED';
            
            const taskExecutions = workflowResp.taskExecutions || [];
            const deliverySucceeded = taskExecutions.some(t => t.taskKey === 'complete_delivery' && t.status === 'SUCCEEDED');
            const workflowSucceeded = workflowResp.status === 'SUCCEEDED';
            const workflowFailed = workflowResp.status === 'FAILED' || workflowResp.status === 'CANCELLED';
            
            if (workflowFailed) {
              expectedStatus = 'FAILED';
            } else if (workflowSucceeded) {
              if (paymentSuccess && deliverySucceeded) {
                expectedStatus = 'DELIVERED';
              } else {
                console.warn(`[Orders] Workflow SUCCEEDED but missing payment or delivery for ${orderId}`);
                expectedStatus = currentStatus === 'ORDER_CREATED' ? 'PROCESSING' : currentStatus;
                if (currentStatus === 'DELIVERED') expectedStatus = 'PROCESSING'; // repair
              }
            } else {
              if (deliverySucceeded && paymentSuccess) {
                expectedStatus = 'DELIVERED';
              } else if (currentStatus === 'DELIVERED' && !paymentSuccess) {
                expectedStatus = 'PROCESSING';
              }
            }
            return expectedStatus;
          }
          
          let nextOrderStatus = reconcileOrderStatus(orderId, tenantId, order.orderStatus, resp.data, db);
          
          if (nextOrderStatus !== order.orderStatus) {
              if (isValidTransition(order.orderStatus, nextOrderStatus) || nextOrderStatus === 'FAILED' || nextOrderStatus === 'PROCESSING') {
                  const previousStatus = order.orderStatus;
                  const now = new Date().toISOString();
                  
                  try {
                    db.transaction(() => {
                      let updateRes;
                      if (nextOrderStatus === 'DELIVERED') {
                          updateRes = db.prepare(
                            'UPDATE orders SET workflowStatus = ?, orderStatus = ?, completedAt = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND tenantId = ? AND version = ?'
                          ).run(resp.data.status, 'DELIVERED', now, now, orderId, tenantId, order.version);
                      } else if (nextOrderStatus === 'FAILED') {
                          updateRes = db.prepare(
                            'UPDATE orders SET workflowStatus = ?, orderStatus = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND tenantId = ? AND version = ?'
                          ).run(resp.data.status, 'FAILED', now, orderId, tenantId, order.version);
                      }
                      if (updateRes && updateRes.changes === 0) {
                        throw new Error('VERSION_CONFLICT');
                      }
                      
                      if (updateRes && updateRes.changes > 0) {
                        const { v4: uuidv4 } = require('uuid');
                        db.prepare(`
                          INSERT INTO order_status_history (
                            historyId, orderId, tenantId, previousStatus, newStatus,
                            reason, sourceApplication, timestamp
                          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        `).run(uuidv4(), orderId, tenantId, previousStatus, nextOrderStatus, null, 'SHOPSPHERE', now);
                        
                        order.orderStatus = nextOrderStatus;
                        order.version += 1;
                        if (nextOrderStatus === 'DELIVERED') order.completedAt = now;
                        emitOrderLifecycleEvent(tenantId, orderId, nextOrderStatus, previousStatus, req.correlationId);
                      }
                    })();
                  } catch (err) {
                    if (err.message === 'VERSION_CONFLICT') {
                      return next(new ApiError(409, 'CONFLICT', 'Order was modified concurrently.', 'VERSION_CONFLICT'));
                    }
                    console.warn(`[Orders] Sync error on ${orderId}:`, err.message);
                  }
              }
          }
        }
      } catch (e) {
        console.warn(`[Orders] Failed to sync workflow status for ${orderId}: ${e.message}`);
      }
    }

    res.json(order);
  });

  // ─── GET /api/v1/orders/:orderId/timeline ────────────────────────────────
  router.get('/:orderId/timeline', (req, res, next) => {
    const { orderId } = req.params;
    const sessionId = req.headers['x-session-id'];
    const tenantId = req.tenantId;

    const order = db.prepare('SELECT sessionId, customerId, orderStatus, createdAt, updatedAt, completedAt, paymentStatus, inventoryStatus, pickingStatus, packingStatus, approvalStatus, dispatchStatus, deliveryStatus FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'))
    
    const isOperator = isAuthorizedOperator(req, order);
    if (!assertOrderAccess(req, order, next)) return;

    // Build timeline from events and order status fields
    const statusHistory = db.prepare(`
      SELECT historyId, previousStatus, newStatus, reason, sourceApplication, operatorId, timestamp
      FROM order_status_history
      WHERE orderId = ? AND tenantId = ?
      ORDER BY timestamp ASC
    `).all(orderId, tenantId);

    const customerEvents = db.prepare(`
      SELECT eventId, eventType, timestamp, sourceApplication
      FROM customer_events
      WHERE (orderId = ? OR businessReferenceId = ?) AND tenantId = ?
      ORDER BY timestamp ASC
    `).all(orderId, orderId, tenantId);

    const timeline = [];
    
    for (const h of statusHistory) {
      timeline.push({
        id: h.historyId,
        type: 'STATUS_TRANSITION',
        stage: h.newStatus,
        previousStage: h.previousStatus,
        reason: h.reason,
        source: h.sourceApplication,
        operator: h.operatorId ? 'Operator' : null,
        at: h.timestamp
      });
    }

    for (const e of customerEvents) {
      timeline.push({
        id: e.eventId,
        type: 'EVENT',
        stage: e.eventType,
        source: e.sourceApplication,
        at: e.timestamp
      });
    }

    timeline.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    res.json({ orderId, orderStatus: order.orderStatus, timeline });
  });

  // ─── GET /api/v1/orders/:orderId/workflow ────────────────────────────────
  router.get('/:orderId/workflow', async (req, res, next) => {
    const { orderId } = req.params;
    const sessionId = req.headers['x-session-id'];
    const tenantId = req.tenantId;

    const order = db.prepare('SELECT sessionId, customerId, workflowExecutionId FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'))
    
    const isOperator = isAuthorizedOperator(req, order);
    if (!assertOrderAccess(req, order, next)) return;

    if (!order.workflowExecutionId) {
      return next(new ApiError(404, 'NOT_FOUND', 'No workflow execution linked to this order.', 'RESOURCE_NOT_FOUND'))
    }

    try {
      const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/workflow-executions/${order.workflowExecutionId}/graph`, {
        headers: { 'X-Tenant-ID': tenantId, 'X-Correlation-ID': req.correlationId },
        timeout: 5000
      });

      const workflowData = {
        orderId,
        workflowExecutionId: order.workflowExecutionId,
        workflowDefinitionName: resp.data.name || resp.data.workflowType?.name || 'Unknown',
        overallStatus: resp.data.status,
        currentNode: resp.data.currentNode || null,
        nodeExecutions: resp.data.nodeExecutions || [],
        taskExecutions: resp.data.taskExecutions || [],
        assignedWorkers: resp.data.assignedWorkers || [],
        attempts: resp.data.attempts || 1,
        durations: resp.data.durations || {},
        failureReasons: resp.data.failureReasons || [],
        startedTimestamp: resp.data.startTime || resp.data.startedAt || null,
        completedTimestamp: resp.data.closeTime || resp.data.completedAt || null
      };

      res.json(workflowData);
    } catch (e) {
      next(new ApiError(e.response ? e.response.status : 502, 'UPSTREAM_ERROR', 'Failed to fetch workflow from orchestrator.', 'UPSTREAM_FAILURE', e.response ? e.response.data : e.message,));
    }
  });

  // ─── Status Update Helpers ───────────────────────────────────────────────
  function updateOrderStatus(req, res, next, orderId, tenantId, expectedVersion, newStatus) {
    const order = db.prepare('SELECT orderId, customerId, sessionId, orderStatus, version, tenantId, namespaceId FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId)
               || db.prepare('SELECT orderId, customerId, sessionId, orderStatus, version, tenantId, namespaceId FROM orders WHERE orderId = ?').get(orderId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'));

    const isOperator = isAuthorizedOperator(req, order);
    if (!assertOrderAccess(req, order, next)) return;

    const targetVersion = isOperator ? order.version : expectedVersion;
    if (order.version !== targetVersion) {
      return next(new ApiError(409, 'CONFLICT', 'Order was modified concurrently. Expected version mismatch.', 'VERSION_CONFLICT'));
    }

    const { isValidTransition } = require('../utils/orderStateMachine');
    if (!isOperator && !isValidTransition(order.orderStatus, newStatus)) {
      // Log as security incident
      try {
        db.prepare(`
          INSERT INTO customer_events (eventId, tenantId, customerId, sessionId, eventType, orderId, severity, payload, timestamp)
          VALUES (?, ?, ?, ?, 'SECURITY_INCIDENT', ?, 'WARNING', ?, ?)
        `).run(
          require('uuid').v4(), order.tenantId, order.customerId || 'system', req.session?.sessionId || 'system',
          orderId,
          JSON.stringify({ reason: 'Invalid State Transition', orderId, from: order.orderStatus, to: newStatus }),
          new Date().toISOString()
        );
      } catch (e) {}
      
      return next(new ApiError(400, 'BAD_REQUEST', `Invalid status transition from ${order.orderStatus} to ${newStatus}.`, 'VALIDATION_FAILED'));
    }

    const now = new Date().toISOString();
    try {
      db.transaction(() => {
        const updateRes = db.prepare(
          'UPDATE orders SET orderStatus = ?, updatedAt = ?, version = version + 1 WHERE orderId = ? AND version = ?'
        ).run(newStatus, now, orderId, targetVersion);

        if (updateRes.changes === 0) {
          throw new Error('VERSION_CONFLICT');
        }

        const { v4: uuidv4 } = require('uuid');
        db.prepare(`
          INSERT INTO order_status_history (
            historyId, orderId, tenantId, previousStatus, newStatus,
            reason, sourceApplication, operatorId, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(uuidv4(), orderId, order.tenantId, order.orderStatus, newStatus, null, 'SHOPSPHERE', isOperator ? 'Operator' : null, now);
        
        emitOrderLifecycleEvent(order.tenantId, orderId, newStatus, order.orderStatus, req.correlationId);
      })();
      res.json({ success: true, orderId, previousStatus: order.orderStatus, newStatus, newVersion: expectedVersion + 1 });
    } catch (err) {
      if (err.message === 'VERSION_CONFLICT') {
        return next(new ApiError(409, 'CONFLICT', 'Order was modified concurrently.', 'VERSION_CONFLICT'));
      }
      next(err);
    }
  }

  router.post('/:orderId/cancel', (req, res, next) => {
    const { version, reason, requestedBy } = req.body;
    if (typeof version !== 'number') return next(new ApiError(400, 'BAD_REQUEST', 'version is required in body.', 'VALIDATION_FAILED'));
    
    const order = db.prepare('SELECT orderStatus FROM orders WHERE orderId = ? AND tenantId = ?').get(req.params.orderId, req.tenantId)
               || db.prepare('SELECT orderStatus FROM orders WHERE orderId = ?').get(req.params.orderId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'));
    const cancellableStates = ['ORDER_CREATED', 'VALIDATING', 'PAYMENT_PENDING', 'PAYMENT_PROCESSING', 'PAYMENT_COMPLETED', 'INVENTORY_RESERVING', 'PICKING', 'PACKING', 'PENDING_APPROVAL', 'PROCESSING', 'PAID'];
    if (!cancellableStates.includes(order.orderStatus)) {
      return next(new ApiError(400, 'BAD_REQUEST', `Order in ${order.orderStatus} state cannot be cancelled.`, 'VALIDATION_FAILED'));
    }

    try {
      db.transaction(() => {
        const { v4: uuidv4 } = require('uuid');
        db.prepare(`
          INSERT INTO order_cancellations (
            cancellationId, orderId, tenantId, reason, requestedBy, previousStatus, cancellationStatus, correlationId, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(uuidv4(), req.params.orderId, order.tenantId, reason || 'Customer requested', requestedBy || 'Customer', order.orderStatus, 'CANCELLED', req.correlationId || null, new Date().toISOString());
      })();
    } catch (e) {
      console.warn('[Orders] Failed to log cancellation:', e.message);
    }

    updateOrderStatus(req, res, next, req.params.orderId, order.tenantId, version, 'CANCELLED');
  });

  router.post('/:orderId/fail', requireAuth(db), requireRole(['WORKER', 'PLATFORM_ADMIN', 'OPERATOR']), (req, res, next) => {
    const { orderId } = req.params;
    const { failureCode, failureCategory, message, failedNodeId, failedExecutionId, workerId, retryable } = req.body;
    const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
    const tenantId = (order && order.tenantId) || req.tenantId || '00000000-0000-0000-0000-000000000001';
    try {
      const { v4: uuidv4 } = require('uuid');
      db.prepare(`
        INSERT INTO order_failures (
          failureId, orderId, tenantId, failureCode, failureCategory, message, failedNodeId, failedExecutionId, workerId, retryable, correlationId, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(), orderId, tenantId, failureCode || 'UNKNOWN', failureCategory || 'SYSTEM', message || 'Task failed', failedNodeId, failedExecutionId, workerId, retryable ? 1 : 0, req.correlationId || null, new Date().toISOString()
      );
      res.json({ success: true, message: 'Failure logged' });
    } catch (e) {
      next(e);
    }
  });

  router.post('/:orderId/approve', requireAuth(db), requireRole(['WORKER', 'PLATFORM_ADMIN', 'OPERATOR']), (req, res, next) => {
    const { version } = req.body;
    if (typeof version !== 'number') return next(new ApiError(400, 'BAD_REQUEST', 'version is required in body.', 'VALIDATION_FAILED'));
    updateOrderStatus(req, res, next, req.params.orderId, req.tenantId, version, 'APPROVED');
  });

  router.post('/:orderId/status', requireAuth(db), requireRole(['WORKER', 'PLATFORM_ADMIN', 'OPERATOR']), (req, res, next) => {
    const { version, status } = req.body;
    if (typeof version !== 'number') return next(new ApiError(400, 'BAD_REQUEST', 'version is required in body.', 'VALIDATION_FAILED'));
    if (!status) return next(new ApiError(400, 'BAD_REQUEST', 'status is required in body.', 'VALIDATION_FAILED'));
    updateOrderStatus(req, res, next, req.params.orderId, req.tenantId, version, status);
  });

  return router;
};
