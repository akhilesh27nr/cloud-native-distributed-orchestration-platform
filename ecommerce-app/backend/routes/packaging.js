/**
 * routes/packaging.js
 * Packaging and approval operations API.
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');

module.exports = (db) => {
  const router = express.Router();

  // ─── POST /api/v1/packages ─────────────────────────────────────────────────
  router.post('/', (req, res, next) => {
    const {
      orderId, items, tenantId, namespaceId, warehouseId,
      weight, weightGrams, dimensions, lengthMillimeters, widthMillimeters, heightMillimeters,
      fragile, restricted, checklists
    } = req.body;
    
    if (!orderId) return next(new ApiError(400, 'BAD_REQUEST', 'orderId is required', 'VALIDATION_FAILED'))

    const packageId = 'PKG-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
    const now = new Date().toISOString();

    let resolvedWeightGrams = weightGrams != null ? Number(weightGrams) : (weight != null ? Math.round(Number(weight) * 1000) : 0);
    let lenMm = Number(lengthMillimeters) || 0;
    let widMm = Number(widthMillimeters) || 0;
    let hgtMm = Number(heightMillimeters) || 0;
    if ((!lenMm || !widMm || !hgtMm) && typeof dimensions === 'string' && dimensions.includes('x')) {
      const dims = dimensions.split('x').map(n => parseFloat(n.trim()) * 10);
      if (dims.length === 3 && dims.every(n => Number.isFinite(n))) {
        [lenMm, widMm, hgtMm] = dims;
      }
    }

    try {
      db.transaction(() => {
        const order = db.prepare('SELECT tenantId FROM orders WHERE orderId = ?').get(orderId);
        const effectiveTenant = (order && order.tenantId) || tenantId || '00000000-0000-0000-0000-000000000001';
        db.prepare(`
          INSERT INTO packages (
            packageId, orderId, tenantId, namespaceId, warehouseId, packageStatus,
            weightGrams, expectedWeightGrams, lengthMillimeters, widthMillimeters, heightMillimeters,
            fragile, restricted, createdAt, version
          )
          VALUES (?, ?, ?, ?, ?, 'AWAITING_PICKING', ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `).run(
          packageId, orderId, effectiveTenant, namespaceId || process.env.PLATFORM_NAMESPACE_ID,
          warehouseId || 'W-001', resolvedWeightGrams, resolvedWeightGrams, lenMm, widMm, hgtMm,
          fragile ? 1 : 0, restricted ? 1 : 0, now
        );

        if (items && Array.isArray(items)) {
          const insertItem = db.prepare(`
            INSERT INTO package_items (packageItemId, packageId, orderItemId, productId, sku, productNameSnapshot, quantity, expectedQuantity)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          items.forEach(item => {
            const itemId = 'PKI-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
            let sku = null;
            let productName = null;
            if (item.productId) {
                const product = db.prepare('SELECT sku, name FROM products WHERE productId = ?').get(item.productId);
                if (product) {
                    sku = product.sku;
                    productName = product.name;
                }
            }
            insertItem.run(itemId, packageId, item.orderItemId || '', item.productId, sku, productName, item.quantity || 0, item.quantity || 0);
          });
        }

        if (checklists && Array.isArray(checklists)) {
          const insertChecklist = db.prepare(`
            INSERT INTO packing_checklists (checklistItemId, packageId, checkType, status, notes)
            VALUES (?, ?, ?, 'PENDING', ?)
          `);
          checklists.forEach(check => {
            const checkId = 'CHK-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
            insertChecklist.run(checkId, packageId, check.checkType, check.notes || '');
          });
        }
      })();
      res.json({ success: true, packageId });
    } catch (err) {
      console.error('[Packaging] Error creating package:', err);
      next(new ApiError(500, 'INTERNAL_ERROR', 'Failed to create package.'));
    }
  });

  // ─── GET /api/v1/packages ──────────────────────────────────────────────────
  router.get('/', (req, res, next) => {
    const { status, page = 0, size = 50 } = req.query;
    const offset = parseInt(page) * parseInt(size);

    let query = 'SELECT * FROM packages WHERE 1=1';
    const params = [];

    if (status) {
      query += ' AND packageStatus = ?';
      params.push(status);
    }

    query += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?';
    params.push(parseInt(size), offset);

    const packages = db.prepare(query).all(...params);

    // Count total items
    let countQuery = 'SELECT COUNT(*) as total FROM packages WHERE 1=1';
    if (status) countQuery += ' AND packageStatus = ?';
    const totalItems = db.prepare(countQuery).get(...params.slice(0, params.length - 2)).total;
    const totalPages = Math.ceil(totalItems / parseInt(size));
    const hasNext = parseInt(page) < totalPages - 1;

    res.json({
      items: packages,
      page: parseInt(page),
      size: parseInt(size),
      totalItems,
      totalPages,
      hasNext,
      hasPrevious: parseInt(page) > 0
    });
  });

  // ─── GET /api/v1/packages/:packageId ───────────────────────────────────────
  router.get('/:packageId', (req, res, next) => {
    const { packageId } = req.params;

    const pkg = db.prepare('SELECT * FROM packages WHERE packageId = ?').get(packageId);
    if (!pkg) return next(new ApiError(404, 'NOT_FOUND', 'Package not found.', 'RESOURCE_NOT_FOUND'))

    const items = db.prepare('SELECT * FROM package_items WHERE packageId = ?').all(packageId);
    const checklists = db.prepare('SELECT * FROM packing_checklists WHERE packageId = ?').all(packageId);

    res.json({
      ...pkg,
      weight: pkg.weightGrams != null ? pkg.weightGrams / 1000.0 : 0,
      items,
      checklists
    });
  });

  // ─── POST /api/v1/packages/:packageId/status ───────────────────────────────
  router.post('/:packageId/status', (req, res, next) => {
    const { packageId } = req.params;
    const { status } = req.body || {};
    if (!status) {
      return next(new ApiError(400, 'BAD_REQUEST', 'status is required', 'VALIDATION_FAILED'));
    }
    const pkg = db.prepare('SELECT * FROM packages WHERE packageId = ?').get(packageId);
    if (!pkg) {
      return next(new ApiError(404, 'NOT_FOUND', 'Package not found.', 'RESOURCE_NOT_FOUND'));
    }
    db.prepare('UPDATE packages SET packageStatus = ?, version = version + 1 WHERE packageId = ?')
      .run(status, packageId);
    res.json({ success: true, packageId, status });
  });

  // ─── POST /api/v1/packages/:packageId/decision ─────────────────────────────
  router.post('/:packageId/decision', (req, res, next) => {
    const { packageId } = req.params;
    const { decision, reason, analystId } = req.body; // decision: 'APPROVE', 'REJECT', 'REPACK'

    const pkg = db.prepare('SELECT * FROM packages WHERE packageId = ?').get(packageId);
    if (!pkg) return next(new ApiError(404, 'NOT_FOUND', 'Package not found.', 'RESOURCE_NOT_FOUND'))

    const now = new Date().toISOString();
    let newStatus = pkg.packageStatus;
    let approvalStatus = 'MANUAL_REVIEW';

    if (decision === 'APPROVE') {
      newStatus = 'APPROVED';
      approvalStatus = 'MANUAL_APPROVED';
    } else if (decision === 'REJECT') {
      newStatus = 'REJECTED';
      approvalStatus = 'MANUAL_REJECTED';
    } else if (decision === 'REPACK') {
      newStatus = 'AWAITING_PICKING';
      approvalStatus = 'REPACK_REQUESTED';
    }

    const currentVersion = req.body.version || pkg.version || 1;

    try {
      db.transaction(() => {
        const updateRes = db.prepare(`
          UPDATE packages
          SET packageStatus = ?, approvalStatus = ?, approvedAt = ?, riskFlags = ?, version = version + 1
          WHERE packageId = ? AND version = ?
        `).run(newStatus, approvalStatus, decision === 'APPROVE' ? now : null, reason || '', packageId, currentVersion);

        if (updateRes.changes === 0) {
          throw new Error('VERSION_CONFLICT');
        }

        // Create an event for the UI
        if (pkg.orderId) {
          const eventId = 'EVT-' + require('crypto').randomUUID().substring(0, 8).toUpperCase();
          db.prepare(`
            INSERT INTO customer_events (eventId, tenantId, namespaceId, eventType, timestamp, sourceApplication, orderId, businessReferenceId, payload)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            eventId,
            pkg.tenantId,
            pkg.namespaceId || process.env.PLATFORM_NAMESPACE_ID,
            'PACKAGE_' + decision,
            now,
            'MANUAL_OPERATOR',
            pkg.orderId,
            packageId,
            JSON.stringify({ decision, reason, analystId })
          );
        }
      })();
    } catch (err) {
      if (err.message === 'VERSION_CONFLICT') {
        return next(new ApiError(409, 'CONFLICT', 'Package was modified concurrently.', 'VERSION_CONFLICT'));
      }
      console.error('[Packaging] Error updating package:', err);
      return next(new ApiError(500, 'INTERNAL_ERROR', 'Failed to update package.'));
    }

    res.json({ success: true, packageId, status: newStatus, approvalStatus });
  });

  return router;
};
