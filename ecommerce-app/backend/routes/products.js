/**
 * routes/products.js
 * Product catalogue API — backend is the source of truth.
 *
 * GET /api/v1/products          — list all products (with optional category/search filter)
 * GET /api/v1/products/:id      — get product by ID (returns 404 for unknown IDs)
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');

module.exports = (db) => {
  const router = express.Router();

  // Helper to parse JSON fields safely
  const parseJson = (val, fallback) => {
    try { return val ? JSON.parse(val) : fallback; }
    catch (e) { return fallback; }
  };

  const getProductDetails = (row) => {
    const variants = db.prepare('SELECT * FROM product_variants WHERE productId = ?').all(row.productId);
    const stockRows = db.prepare('SELECT * FROM warehouse_stock WHERE productId = ?').all(row.productId);
    
    // Group stock by variantId
    const stockByVariant = {};
    const stockByWarehouse = {};
    let totalAvailable = 0;

    for (const s of stockRows) {
      if (!stockByVariant[s.variantId]) {
        stockByVariant[s.variantId] = 0;
      }
      stockByVariant[s.variantId] += s.availableQuantity;
      
      if (!stockByWarehouse[s.warehouseId]) {
        stockByWarehouse[s.warehouseId] = { availableQuantity: 0, warehouseId: s.warehouseId };
      }
      stockByWarehouse[s.warehouseId].availableQuantity += s.availableQuantity;
      
      totalAvailable += s.availableQuantity;
    }

    const structuredVariants = variants.map(v => ({
      variantId: v.variantId,
      variantName: v.variantName,
      sku: v.sku,
      size: v.size,
      color: v.color,
      storage: v.storage,
      price: v.price,
      weightGrams: v.weightGrams,
      stockQuantity: stockByVariant[v.variantId] || 0
    }));

    return {
      id: row.productId,
      sku: row.sku,
      brand: row.brand,
      name: row.name,
      category: row.category,
      subcategory: row.subcategory,
      shortDescription: row.shortDescription,
      fullDescription: row.fullDescription,
      description: row.shortDescription || row.fullDescription, // for frontend compatibility
      price: row.price,
      unitPrice: row.price, // for frontend compatibility
      originalPrice: row.originalPrice,
      discountPercentage: row.discountPercentage,
      discount: row.originalPrice - row.price,
      weightGrams: row.weightGrams || 500,
      lengthMillimeters: row.lengthMillimeters || 0,
      widthMillimeters: row.widthMillimeters || 0,
      heightMillimeters: row.heightMillimeters || 0,
      fragile: row.fragile === 1,
      restricted: row.restricted === 1,
      stockQuantity: totalAvailable,
      stock: totalAvailable, // for frontend compatibility
      imageUrl: row.imageUrl,
      images: parseJson(row.images, []),
      featured: row.featured === 1,
      trending: row.trending === 1,
      newArrival: row.newArrival === 1,
      slug: row.slug,
      badges: parseJson(row.badges, []),
      variants: structuredVariants.length > 0 ? structuredVariants : parseJson(row.variants, []),
      warehouses: Object.values(stockByWarehouse),
      colors: parseJson(row.colors, []),
      sizes: parseJson(row.sizes, []),
      highlights: parseJson(row.highlights, []),
      specifications: parseJson(row.specifications, {}),
      rating: row.rating,
      reviewCount: row.reviewCount,
      deliveryEstimate: row.deliveryEstimate,
      seller: row.seller
    };
  };

  // ─── GET /api/v1/products ───────────────────────────────────────────────────
  router.get('/', (req, res, next) => {
    try {
      const { category, search, featured, trending, page = 0, size = 100 } = req.query;
      
      let query = 'SELECT * FROM products WHERE 1=1';
      const params = [];
      
      if (category) {
        query += ' AND (LOWER(category) = ? OR LOWER(subcategory) = ?)';
        params.push(category.toLowerCase(), category.toLowerCase());
      }
      
      if (search) {
        const q = `%${search.toLowerCase()}%`;
        query += ' AND (LOWER(name) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(category) LIKE ? OR LOWER(shortDescription) LIKE ? OR LOWER(fullDescription) LIKE ?)';
        params.push(q, q, q, q, q);
      }
      
      if (featured === 'true') {
        query += ' AND featured = 1';
      }
      if (trending === 'true') {
        query += ' AND trending = 1';
      }

      const countRow = db.prepare(`SELECT COUNT(*) as count FROM (${query})`).get(...params);
      const totalItems = countRow.count;
      
      const p = parseInt(page);
      const s = parseInt(size);
      
      query += ' LIMIT ? OFFSET ?';
      params.push(s, p * s);

      const rows = db.prepare(query).all(...params);
      const items = rows.map(getProductDetails);
      
      const totalPages = Math.ceil(totalItems / s);

      res.json({
        items,
        page: p,
        size: s,
        totalItems,
        totalPages,
        hasNext: (p + 1) < totalPages
      });
    } catch (err) {
      next(err);
    }
  });

  // ─── GET /api/v1/products/:id ───────────────────────────────────────────────
  router.get('/:id', (req, res, next) => {
    try {
      const row = db.prepare('SELECT * FROM products WHERE productId = ? OR slug = ?').get(req.params.id, req.params.id);
      if (!row) {
        return next(new ApiError(404, 'NOT_FOUND', `Product '${req.params.id}' not found.`, 'RESOURCE_NOT_FOUND'));
      }
      res.json(getProductDetails(row));
    } catch (err) {
      next(err);
    }
  });

  return router;
};
