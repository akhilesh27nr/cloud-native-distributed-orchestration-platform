-- ─── Customers ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  customerId        TEXT PRIMARY KEY,
  tenantId          TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  externalAccountId TEXT,
  displayName       TEXT,
  maskedEmail       TEXT,
  maskedPhone       TEXT,
  accountType       TEXT NOT NULL DEFAULT 'GUEST',
  createdAt         TEXT NOT NULL,
  lastLoginAt       TEXT,
  status            TEXT NOT NULL DEFAULT 'ACTIVE'
);

-- ─── Customer Sessions ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customer_sessions (
  sessionId             TEXT PRIMARY KEY,
  customerId            TEXT,
  guestIdentifier       TEXT,
  tenantId              TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  namespaceId           TEXT,
  loginTime             TEXT,
  logoutTime            TEXT,
  lastActivityAt        TEXT NOT NULL,
  currentPage           TEXT,
  currentAction         TEXT,
  deviceType            TEXT DEFAULT 'UNKNOWN',
  browser               TEXT,
  operatingSystem       TEXT,
  coarseRegion          TEXT,
  authenticationMethod  TEXT,
  sessionStatus         TEXT NOT NULL DEFAULT 'ACTIVE',
  riskStatus            TEXT NOT NULL DEFAULT 'LOW',
  createdAt             TEXT NOT NULL
);

-- ─── Customer Events ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customer_events (
  eventId               TEXT PRIMARY KEY,
  eventType             TEXT NOT NULL,
  tenantId              TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  namespaceId           TEXT,
  sourceApplication     TEXT NOT NULL DEFAULT 'SHOPSPHERE',
  sessionId             TEXT,
  customerId            TEXT,
  orderId               TEXT,
  workflowExecutionId   TEXT,
  businessReferenceType TEXT,
  businessReferenceId   TEXT,
  packageId             TEXT,
  trackingId            TEXT,
  workflowNodeExecutionId TEXT,
  taskExecutionId       TEXT,
  workerId              TEXT,
  status                TEXT,
  severity              TEXT DEFAULT 'INFO',
  payload               TEXT,
  timestamp             TEXT NOT NULL
);

-- ─── Orders ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  orderId               TEXT PRIMARY KEY,
  tenantId              TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  namespaceId           TEXT,
  customerId            TEXT,
  sessionId             TEXT NOT NULL,
  workflowExecutionId   TEXT,
  idempotencyKey        TEXT UNIQUE,
  sourceApplication     TEXT NOT NULL DEFAULT 'SHOPSPHERE',
  orderStatus           TEXT NOT NULL DEFAULT 'ORDER_CREATED',
  paymentStatus         TEXT DEFAULT 'PENDING',
  inventoryStatus       TEXT DEFAULT 'PENDING',
  pickingStatus         TEXT DEFAULT 'PENDING',
  packingStatus         TEXT DEFAULT 'PENDING',
  approvalStatus        TEXT DEFAULT 'PENDING',
  dispatchStatus        TEXT DEFAULT 'PENDING',
  deliveryStatus        TEXT DEFAULT 'PENDING',
  workflowStatus        TEXT,
  currency              TEXT NOT NULL DEFAULT 'INR',
  subtotal              REAL NOT NULL DEFAULT 0,
  discount              REAL NOT NULL DEFAULT 0,
  tax                   REAL NOT NULL DEFAULT 0,
  deliveryFee           REAL NOT NULL DEFAULT 0,
  totalAmount           REAL NOT NULL,
  customerEmail         TEXT,
  failureReason         TEXT,
  createdAt             TEXT NOT NULL,
  updatedAt             TEXT NOT NULL,
  completedAt           TEXT
);

-- ─── Order Items ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
  orderItemId           TEXT PRIMARY KEY,
  orderId               TEXT NOT NULL,
  productId             TEXT NOT NULL,
  sku                   TEXT,
  productNameSnapshot   TEXT,
  imageSnapshot         TEXT,
  brandSnapshot         TEXT,
  variantSnapshot       TEXT,
  quantity              INTEGER NOT NULL,
  unitPrice             REAL NOT NULL,
  discount              REAL NOT NULL DEFAULT 0,
  tax                   REAL NOT NULL DEFAULT 0,
  lineTotal             REAL NOT NULL DEFAULT 0,
  warehouseId           TEXT DEFAULT 'BLR-WH-01',
  FOREIGN KEY(orderId) REFERENCES orders(orderId)
);

-- ─── Carts ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS carts (
  cartId      TEXT PRIMARY KEY,
  sessionId   TEXT NOT NULL UNIQUE,
  customerId  TEXT,
  tenantId    TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  currency    TEXT NOT NULL DEFAULT 'INR',
  subtotal    REAL NOT NULL DEFAULT 0,
  discount    REAL NOT NULL DEFAULT 0,
  tax         REAL NOT NULL DEFAULT 0,
  deliveryFee REAL NOT NULL DEFAULT 0,
  total       REAL NOT NULL DEFAULT 0,
  createdAt   TEXT NOT NULL,
  updatedAt   TEXT NOT NULL
);

-- ─── Cart Items ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cart_items (
  cartItemId            TEXT PRIMARY KEY,
  cartId                TEXT NOT NULL,
  sessionId             TEXT NOT NULL,
  productId             TEXT NOT NULL,
  sku                   TEXT,
  productNameSnapshot   TEXT,
  productImageSnapshot  TEXT,
  brandSnapshot         TEXT,
  variantSnapshot       TEXT,
  quantity              INTEGER NOT NULL DEFAULT 1,
  unitPrice             REAL NOT NULL DEFAULT 0,
  discount              REAL NOT NULL DEFAULT 0,
  tax                   REAL NOT NULL DEFAULT 0,
  lineTotal             REAL NOT NULL DEFAULT 0,
  warehouseId           TEXT DEFAULT 'BLR-WH-01',
  stockStatus           TEXT DEFAULT 'IN_STOCK',
  addedAt               TEXT NOT NULL,
  updatedAt             TEXT NOT NULL
);

-- ─── Idempotency Keys ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS idempotency_keys (
  idempotencyKey      TEXT PRIMARY KEY,
  sessionId           TEXT NOT NULL,
  customerId          TEXT,
  orderId             TEXT NOT NULL,
  workflowExecutionId TEXT,
  status              TEXT NOT NULL DEFAULT 'COMPLETED',
  createdAt           TEXT NOT NULL
);

-- ─── Packages ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS packages (
  packageId           TEXT PRIMARY KEY,
  orderId             TEXT NOT NULL,
  tenantId            TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  namespaceId         TEXT,
  warehouseId         TEXT,
  packingStationId    TEXT,
  assignedPackerId    TEXT,
  packageStatus       TEXT NOT NULL DEFAULT 'AWAITING_PICKING',
  approvalType        TEXT,
  approvalStatus      TEXT,
  riskFlags           TEXT,
  weight              REAL,
  expectedWeight      REAL,
  length              REAL,
  width               REAL,
  height              REAL,
  fragile             INTEGER DEFAULT 0,
  restricted          INTEGER DEFAULT 0,
  shippingLabelId     TEXT,
  createdAt           TEXT NOT NULL,
  packingStartedAt    TEXT,
  packingCompletedAt  TEXT,
  approvedAt          TEXT,
  dispatchedAt        TEXT
);

-- ─── Package Items ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS package_items (
  packageItemId       TEXT PRIMARY KEY,
  packageId           TEXT NOT NULL,
  orderItemId         TEXT NOT NULL,
  productId           TEXT NOT NULL,
  sku                 TEXT,
  productNameSnapshot TEXT,
  quantity            INTEGER,
  expectedQuantity    INTEGER,
  scannedQuantity     INTEGER DEFAULT 0,
  conditionStatus     TEXT DEFAULT 'GOOD',
  FOREIGN KEY(packageId) REFERENCES packages(packageId)
);

-- ─── Packing Checklists ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS packing_checklists (
  checklistItemId     TEXT PRIMARY KEY,
  packageId           TEXT NOT NULL,
  checkType           TEXT NOT NULL,
  expectedValue       TEXT,
  actualValue         TEXT,
  status              TEXT DEFAULT 'PENDING',
  verifiedBy          TEXT,
  verifiedAt          TEXT,
  notes               TEXT,
  FOREIGN KEY(packageId) REFERENCES packages(packageId)
);

-- ─── Deliveries ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS deliveries (
  trackingId          TEXT PRIMARY KEY,
  orderId             TEXT NOT NULL,
  packageId           TEXT NOT NULL,
  tenantId            TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  courierId           TEXT,
  courierName         TEXT,
  deliveryAgentId     TEXT,
  deliveryAgentName   TEXT,
  vehicleId           TEXT,
  sourceWarehouseId   TEXT,
  destinationCity     TEXT,
  destinationRegion   TEXT,
  currentStatus       TEXT NOT NULL DEFAULT 'AWAITING_DISPATCH',
  currentLatitude     REAL,
  currentLongitude    REAL,
  estimatedDeliveryAt TEXT,
  lastLocationAt      TEXT,
  dispatchedAt        TEXT,
  deliveredAt         TEXT,
  failureReason       TEXT,
  proofOfDeliveryId   TEXT
);

-- ─── Delivery Events ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS delivery_events (
  deliveryEventId     TEXT PRIMARY KEY,
  trackingId          TEXT NOT NULL,
  status              TEXT NOT NULL,
  locationName        TEXT,
  latitude            REAL,
  longitude           REAL,
  source              TEXT,
  notes               TEXT,
  timestamp           TEXT NOT NULL,
  FOREIGN KEY(trackingId) REFERENCES deliveries(trackingId)
);

-- ─── Security Alerts ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS security_alerts (
  alertId             TEXT PRIMARY KEY,
  severity            TEXT NOT NULL,
  customerId          TEXT,
  sessionId           TEXT,
  orderId             TEXT,
  reason              TEXT NOT NULL,
  riskScore           INTEGER,
  status              TEXT DEFAULT 'OPEN',
  assignedAnalyst     TEXT,
  resolution          TEXT,
  timestamp           TEXT NOT NULL
);
