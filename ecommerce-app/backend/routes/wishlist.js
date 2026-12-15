const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { ApiError } = require('../middleware/errorHandler');
const { extractCustomerFromRequest } = require('./auth');

module.exports = (db) => {
  const router = express.Router();

  function getOwnerKey(req) {
    const customer = extractCustomerFromRequest(req);
    if (customer?.customerId) return `cust:${customer.customerId}`;
    const sessionId = req.headers['x-session-id'];
    if (sessionId) return `sess:${sessionId}`;
    return null;
  }

  function formatProductRow(row) {
    const parseJson = (val, fb) => {
      try { return val ? JSON.parse(val) : fb; } catch { return fb; }
    };
    const variants = db.prepare('SELECT * FROM product_variants WHERE productId = ?').all(row.productId);
    const stockRows = db.prepare('SELECT * FROM warehouse_stock WHERE productId = ?').all(row.productId);
    const totalAvailable = stockRows.reduce((s, r) => s + (r.availableQuantity || 0), 0);

    return {
      id: row.productId,
      sku: row.sku,
      brand: row.brand,
      name: row.name,
      category: row.category,
      subcategory: row.subcategory,
      shortDescription: row.shortDescription,
      fullDescription: row.fullDescription,
      price: row.price,
      originalPrice: row.originalPrice,
      discountPercentage: row.discountPercentage,
      stock: totalAvailable || row.stockQuantity || 0,
      imageUrl: row.imageUrl,
      images: parseJson(row.images, row.imageUrl ? [row.imageUrl] : []),
      slug: row.slug,
      rating: row.rating,
      reviewCount: row.reviewCount,
      deliveryEstimate: row.deliveryEstimate,
      seller: row.seller,
      variants: variants.map(v => ({
        variantId: v.variantId,
        variantName: v.variantName,
        sku: v.sku,
        size: v.size,
        color: v.color,
        storage: v.storage,
        price: v.price,
        weightGrams: v.weightGrams,
        stockQuantity: totalAvailable,
      })),
      warehouses: stockRows.map(s => ({ warehouseId: s.warehouseId, availableQuantity: s.availableQuantity })),
    };
  }

  router.get('/', (req, res, next) => {
    const ownerKey = getOwnerKey(req);
    if (!ownerKey) {
      return res.json({ items: [] });
    }
    try {
      const rows = db.prepare(`
        SELECT p.*
        FROM customer_wishlist w
        JOIN products p ON w.productId = p.productId
        WHERE w.ownerKey = ?
        ORDER BY w.createdAt DESC
      `).all(ownerKey);
      res.json({ items: rows.map(formatProductRow) });
    } catch (e) {
      next(e);
    }
  });

  router.post('/', (req, res, next) => {
    const ownerKey = getOwnerKey(req);
    if (!ownerKey) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Session or customer authentication required.', 'VALIDATION_FAILED'));
    }
    const { productId } = req.body || {};
    if (!productId) {
      return next(new ApiError(400, 'BAD_REQUEST', 'productId is required.', 'VALIDATION_FAILED'));
    }
    const prod = db.prepare('SELECT productId FROM products WHERE productId = ?').get(productId);
    if (!prod) {
      return next(new ApiError(404, 'NOT_FOUND', 'Product not found.', 'RESOURCE_NOT_FOUND'));
    }
    db.prepare(`
      INSERT OR IGNORE INTO customer_wishlist (wishlistId, ownerKey, productId, createdAt)
      VALUES (?, ?, ?, ?)
    `).run(uuidv4(), ownerKey, productId, new Date().toISOString());
    res.status(201).json({ added: true, productId });
  });

  router.delete('/:productId', (req, res, next) => {
    const ownerKey = getOwnerKey(req);
    if (!ownerKey) {
      return next(new ApiError(400, 'BAD_REQUEST', 'Session or customer authentication required.', 'VALIDATION_FAILED'));
    }
    db.prepare('DELETE FROM customer_wishlist WHERE ownerKey = ? AND productId = ?').run(ownerKey, req.params.productId);
    res.json({ removed: true, productId: req.params.productId });
  });

  return router;
};
