-- ─── Outbox Events (ShopSphere) ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outbox_events (
  id                  TEXT PRIMARY KEY,
  eventType           TEXT NOT NULL,
  aggregateType       TEXT NOT NULL,
  aggregateId         TEXT NOT NULL,
  payload             TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'PENDING',
  createdAt           TEXT NOT NULL,
  publishedAt         TEXT,
  attemptCount        INTEGER DEFAULT 0
);

-- ─── Processed Messages (ShopSphere) ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS processed_messages (
  id                  TEXT PRIMARY KEY,
  messageId           TEXT NOT NULL,
  consumerName        TEXT NOT NULL,
  tenantId            TEXT NOT NULL,
  status              TEXT NOT NULL,
  processedAt         TEXT NOT NULL,
  expiresAt           TEXT NOT NULL,
  UNIQUE(messageId, consumerName)
);
