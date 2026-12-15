-- Migration: 005_add_dimensions_and_flags.sql
-- Description: Adds dimensions, fragile, and restricted flags to the products table.

ALTER TABLE products ADD COLUMN lengthMillimeters INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN widthMillimeters INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN heightMillimeters INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN fragile INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN restricted INTEGER DEFAULT 0;

ALTER TABLE order_items ADD COLUMN lengthMillimeters INTEGER DEFAULT 0;
ALTER TABLE order_items ADD COLUMN widthMillimeters INTEGER DEFAULT 0;
ALTER TABLE order_items ADD COLUMN heightMillimeters INTEGER DEFAULT 0;
ALTER TABLE order_items ADD COLUMN fragile INTEGER DEFAULT 0;
ALTER TABLE order_items ADD COLUMN restricted INTEGER DEFAULT 0;

ALTER TABLE cart_items ADD COLUMN lengthMillimeters INTEGER DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN widthMillimeters INTEGER DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN heightMillimeters INTEGER DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN fragile INTEGER DEFAULT 0;
ALTER TABLE cart_items ADD COLUMN restricted INTEGER DEFAULT 0;

ALTER TABLE package_items ADD COLUMN lengthMillimeters INTEGER DEFAULT 0;
ALTER TABLE package_items ADD COLUMN widthMillimeters INTEGER DEFAULT 0;
ALTER TABLE package_items ADD COLUMN heightMillimeters INTEGER DEFAULT 0;
ALTER TABLE package_items ADD COLUMN fragile INTEGER DEFAULT 0;
ALTER TABLE package_items ADD COLUMN restricted INTEGER DEFAULT 0;
