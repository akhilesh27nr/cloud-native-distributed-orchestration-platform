CREATE TABLE IF NOT EXISTS picking_tasks (
  pickingTaskId TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  warehouseId TEXT NOT NULL,
  workerId TEXT,
  attemptNumber INTEGER DEFAULT 1,
  durationMs INTEGER,
  status TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_picking_tasks_order ON picking_tasks(orderId);

CREATE TABLE IF NOT EXISTS picking_task_items (
  pickingTaskItemId TEXT PRIMARY KEY,
  pickingTaskId TEXT NOT NULL REFERENCES picking_tasks(pickingTaskId),
  productId TEXT NOT NULL,
  variantId TEXT,
  sku TEXT,
  reservedQuantity INTEGER NOT NULL,
  pickedQuantity INTEGER NOT NULL
);
