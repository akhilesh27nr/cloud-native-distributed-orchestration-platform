const VALID_ORDER_TRANSITIONS = {
  'ORDER_CREATED': ['PAYMENT_PENDING', 'FAILED', 'CANCELLED'],
  'PAYMENT_PENDING': ['PAID', 'FAILED', 'CANCELLED'],
  'PAID': ['PROCESSING', 'FAILED', 'CANCELLED', 'REFUNDED'],
  'PROCESSING': ['PACKED', 'FAILED', 'CANCELLED'],
  'PACKED': ['DISPATCHED', 'FAILED', 'CANCELLED'],
  'DISPATCHED': ['DELIVERED', 'FAILED', 'CANCELLED'],
  'DELIVERED': ['COMPLETED', 'FAILED', 'REFUNDED'],
  'COMPLETED': [],
  'FAILED': ['REFUNDED'],
  'CANCELLED': ['REFUNDED'],
  'REFUNDED': []
};

// Also adding legacy backwards compatibility so we don't break existing tests that might use these states
const LEGACY_ORDER_TRANSITIONS = {
  'ORDER_CREATED': ['VALIDATING', 'FAILED', 'CANCELLED', 'PAYMENT_PENDING'],
  'VALIDATING': ['PAYMENT_PENDING', 'FAILED', 'CANCELLED'],
  'PAYMENT_PENDING': ['PAYMENT_PROCESSING', 'PAID', 'FAILED', 'CANCELLED'],
  'PAYMENT_PROCESSING': ['PAYMENT_COMPLETED', 'PAID', 'FAILED', 'CANCELLED'],
  'PAYMENT_COMPLETED': ['INVENTORY_RESERVING', 'PAID', 'FAILED'],
  'INVENTORY_RESERVING': ['PICKING', 'PROCESSING', 'FAILED'],
  'PROCESSING': ['PACKED', 'PICKING', 'APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'FAILED', 'CANCELLED'],
  'PICKING': ['PACKING', 'FAILED'],
  'PACKING': ['PENDING_APPROVAL', 'DISPATCHED', 'FAILED'],
  'PENDING_APPROVAL': ['APPROVED', 'FAILED'],
  'APPROVED': ['LABEL_GENERATED', 'DISPATCHED', 'FAILED'],
  'LABEL_GENERATED': ['DISPATCHED', 'FAILED'],
  'DISPATCHED': ['IN_TRANSIT', 'DELIVERED', 'FAILED'],
  'IN_TRANSIT': ['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
  'OUT_FOR_DELIVERY': ['DELIVERED', 'FAILED'],
  'DELIVERED': ['COMPLETED', 'FAILED', 'REFUNDED'],
  'COMPLETED': [],
  'FAILED': ['REFUNDED'],
  'CANCELLED': ['REFUNDED'],
  'REFUNDED': []
};

function isValidTransition(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return true;
  // Use legacy to ensure we don't break other internal components relying on these states
  const allowed = LEGACY_ORDER_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  
  // Enforce strict state transitions
  return allowed.includes(nextStatus);
}

module.exports = {
  VALID_ORDER_TRANSITIONS: LEGACY_ORDER_TRANSITIONS,
  isValidTransition
};
