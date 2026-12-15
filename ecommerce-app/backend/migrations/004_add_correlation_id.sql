-- 004_add_correlation_id.sql
-- Adds correlationId to customer_events to trace operations across the platform

ALTER TABLE customer_events ADD COLUMN correlationId TEXT;
