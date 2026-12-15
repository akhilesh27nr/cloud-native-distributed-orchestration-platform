-- ─── 1. STANDARDIZE MONEY REPRESENTATION (INTEGER MINOR UNITS) ──────────────

-- Orders
ALTER TABLE orders ADD COLUMN subtotalMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN discountMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN taxMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN deliveryFeeMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN totalAmountMinorUnits INTEGER NOT NULL DEFAULT 0;

UPDATE orders SET 
  subtotalMinorUnits = CAST(subtotal * 100 AS INTEGER),
  discountMinorUnits = CAST(discount * 100 AS INTEGER),
  taxMinorUnits = CAST(tax * 100 AS INTEGER),
  deliveryFeeMinorUnits = CAST(deliveryFee * 100 AS INTEGER),
  totalAmountMinorUnits = CAST(totalAmount * 100 AS INTEGER);

ALTER TABLE orders DROP COLUMN subtotal;
ALTER TABLE orders DROP COLUMN discount;
ALTER TABLE orders DROP COLUMN tax;
ALTER TABLE orders DROP COLUMN deliveryFee;
ALTER TABLE orders DROP COLUMN totalAmount;

-- Order Items
ALTER TABLE order_items ADD COLUMN unitPriceMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN discountMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN taxMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_items ADD COLUMN lineTotalMinorUnits INTEGER NOT NULL DEFAULT 0;

UPDATE order_items SET
  unitPriceMinorUnits = CAST(unitPrice * 100 AS INTEGER),
  discountMinorUnits = CAST(discount * 100 AS INTEGER),
  taxMinorUnits = CAST(tax * 100 AS INTEGER),
  lineTotalMinorUnits = CAST(lineTotal * 100 AS INTEGER);

ALTER TABLE order_items DROP COLUMN unitPrice;
ALTER TABLE order_items DROP COLUMN discount;
ALTER TABLE order_items DROP COLUMN tax;
ALTER TABLE order_items DROP COLUMN lineTotal;

-- Carts
ALTER TABLE carts ADD COLUMN subtotalMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN discountMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN taxMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN deliveryFeeMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN totalMinorUnits INTEGER NOT NULL DEFAULT 0;

UPDATE carts SET
  subtotalMinorUnits = CAST(subtotal * 100 AS INTEGER),
  discountMinorUnits = CAST(discount * 100 AS INTEGER),
  taxMinorUnits = CAST(tax * 100 AS INTEGER),
  deliveryFeeMinorUnits = CAST(deliveryFee * 100 AS INTEGER),
  totalMinorUnits = CAST(total * 100 AS INTEGER);

ALTER TABLE carts DROP COLUMN subtotal;
ALTER TABLE carts DROP COLUMN discount;
ALTER TABLE carts DROP COLUMN tax;
ALTER TABLE carts DROP COLUMN deliveryFee;
ALTER TABLE carts DROP COLUMN total;

-- Cart Items
ALTER TABLE cart_items ADD COLUMN unitPriceMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN discountMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN taxMinorUnits INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN lineTotalMinorUnits INTEGER NOT NULL DEFAULT 0;

UPDATE cart_items SET
  unitPriceMinorUnits = CAST(unitPrice * 100 AS INTEGER),
  discountMinorUnits = CAST(discount * 100 AS INTEGER),
  taxMinorUnits = CAST(tax * 100 AS INTEGER),
  lineTotalMinorUnits = CAST(lineTotal * 100 AS INTEGER);

ALTER TABLE cart_items DROP COLUMN unitPrice;
ALTER TABLE cart_items DROP COLUMN discount;
ALTER TABLE cart_items DROP COLUMN tax;
ALTER TABLE cart_items DROP COLUMN lineTotal;


-- ─── 2. STANDARDIZE WEIGHT AND DIMENSION UNITS ────────────────────────────

-- Packages
ALTER TABLE packages RENAME COLUMN weight TO weightGrams;
ALTER TABLE packages RENAME COLUMN expectedWeight TO expectedWeightGrams;
ALTER TABLE packages RENAME COLUMN length TO lengthMillimeters;
ALTER TABLE packages RENAME COLUMN width TO widthMillimeters;
ALTER TABLE packages RENAME COLUMN height TO heightMillimeters;
