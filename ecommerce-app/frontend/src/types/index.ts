// ─── Core Product Types ────────────────────────────────────────────────────

export interface PaginatedProducts {
  items: Product[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious?: boolean;
}


export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  shortDescription: string;
  fullDescription: string;
  description?: string;
  highlights: string[];
  specifications: Record<string, string>;
  images: string[];
  imageUrl?: string;
  price: number;
  unitPrice?: number;
  originalPrice: number;
  discount?: number;
  discountPercentage: number;
  taxClass?: string;
  rating: number | string;
  reviewCount: number;
  stock: number;
  weightGrams?: number;
  stockQuantity?: number;
  warehouses?: WarehouseStock[];
  warehouseAvailability?: string;
  seller: string;
  deliveryEstimate: string;
  variants: Variant[];
  colors: string[];
  sizes: string[];
  badges: string[];
  featured: boolean;
  trending: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  sponsored: boolean;
}

export interface WarehouseStock {
  warehouseId: string;
  availableQuantity: number;
}

export interface Variant {
  variantId: string;
  variantName: string;
  sku: string;
  size?: string;
  color?: string;
  storage?: string;
  price: number;
  weightGrams: number;
  stockQuantity: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  icon: string;
  image: string;
  subcategories: string[];
}

// ─── Cart Types ────────────────────────────────────────────────────────────

export interface CartItem {
  cartItemId: string;
  productId: string;
  // Backwards-compatible product fields (populated from Product or snapshot)
  id: string; // alias for productId
  sku: string;
  name: string;
  productNameSnapshot?: string;
  imageUrl?: string;
  productImageSnapshot?: string;
  images?: string[];  // kept for Cart.tsx compatibility
  brand?: string;
  brandSnapshot?: string;
  variantSnapshot?: string;
  variantId?: string;
  category?: string;
  slug?: string;
  price: number;         // display price
  unitPrice: number;     // backend authoritative price
  originalPrice?: number;
  discountPercentage?: number;
  discount?: number;
  tax?: number;
  lineTotal?: number;
  quantity: number;
  stockStatus?: string;
  warehouseId?: string;
  seller?: string; // backwards compat for Cart.tsx
  rating?: number | string;
  reviewCount?: number;
  selectedColor?: string;
  selectedSize?: string;
  selectedStorage?: string;
  addedAt?: string;
  updatedAt?: string;
  // Allow arbitrary extra product fields for spread compatibility
  [key: string]: unknown;
}

export interface Cart {
  cartId?: string;
  sessionId?: string;
  currency?: string;
  subtotal?: number;
  discount?: number;
  tax?: number;
  deliveryFee?: number;
  total?: number;
  version?: number;
  items: CartItem[];
}

// ─── Order Types ───────────────────────────────────────────────────────────

export type OrderStatus =
  | 'ORDER_CREATED'
  | 'VALIDATING'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_PROCESSING'
  | 'PAYMENT_COMPLETED'
  | 'INVENTORY_RESERVING'
  | 'PICKING'
  | 'PACKING'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'LABEL_GENERATED'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'CANCELLED';

export interface Order {
  orderId: string;
  orderNumber?: string;
  tenantId?: string;
  namespaceId?: string;
  customerId?: string;
  sessionId?: string;
  workflowExecutionId?: string;
  orderStatus: OrderStatus | string;
  paymentStatus?: string;
  inventoryStatus?: string;
  pickingStatus?: string;
  packingStatus?: string;
  approvalStatus?: string;
  dispatchStatus?: string;
  deliveryStatus?: string;
  workflowStatus?: string;
  currency?: string;
  subtotal?: number;
  discount?: number;
  tax?: number;
  deliveryFee?: number;
  totalAmount: number;
  totalAmountMinorUnits?: number;
  version?: number;
  customerEmail?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  items: OrderItem[];
  // Backwards-compatible legacy fields
  id?: string;           // alias for orderId
  date?: string;         // alias for createdAt
  total?: number;        // alias for totalAmount
  status?: string;       // alias for orderStatus (old string union)
  shippingAddress?: Address; // not persisted on backend but used in display
  paymentMethod?: string;    // not persisted but used in display
  deliveryEstimate?: string; // not persisted but used in display
}

export interface OrderItem {
  orderItemId?: string;
  orderId?: string;
  productId: string;
  sku?: string;
  productNameSnapshot?: string;
  imageSnapshot?: string;
  brandSnapshot?: string;
  variantSnapshot?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  tax?: number;
  lineTotal?: number;
  lineTotalMinorUnits?: number;
  warehouseId?: string;
  // Backwards-compatible display fields
  id?: string;        // alias for productId for display
  name?: string;      // alias for productNameSnapshot
  images?: string[];  // for display in order history
  slug?: string;      // for linking
  seller?: string;    // sold by info
  price?: number;     // alias for unitPrice
}

export interface OrderTimeline {
  stage: string;
  status: string;
  at?: string | null;
}

// ─── Commerce Events ───────────────────────────────────────────────────────

export type EventType =
  // Session lifecycle
  | 'SESSION_CREATED'
  | 'SESSION_RESTORED'
  | 'SESSION_ACTIVITY_UPDATED'
  | 'USER_LOGGED_IN'
  | 'USER_LOGGED_OUT'
  // Navigation
  | 'HOMEPAGE_VIEWED'
  | 'CATEGORY_VIEWED'
  | 'SEARCH_PAGE_VIEWED'
  // Products
  | 'PRODUCT_SEARCHED'
  | 'PRODUCT_VIEWED'
  | 'PRODUCT_LISTED'
  // Cart
  | 'PRODUCT_ADDED_TO_CART'
  | 'PRODUCT_REMOVED_FROM_CART'
  | 'PRODUCT_QUANTITY_CHANGED'
  | 'CART_QUANTITY_UPDATED'
  | 'CART_VIEWED'
  | 'CART_CLEARED'
  // Checkout
  | 'CHECKOUT_STARTED'
  | 'CHECKOUT_STEP_CHANGED'
  | 'CHECKOUT_ABANDONED'
  | 'CHECKOUT_SUBMITTED'
  // Orders
  | 'ORDER_SUBMITTED'
  | 'ORDER_CREATED'
  | 'ORDER_VALIDATED'
  | 'ORDER_STATUS_UPDATED'
  | 'ORDER_PAYMENT_COMPLETED'
  | 'ORDER_DISPATCHED'
  | 'ORDER_DELIVERED'
  | 'ORDER_COMPLETED'
  | 'ORDER_FAILED'
  | 'ORDER_CANCELLED';

export type EventSeverity = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';

export interface CommerceOperationsEvent {
  eventId: string;
  eventType: EventType;
  tenantId?: string;
  namespaceId?: string;
  sourceApplication: 'SHOPSPHERE';
  sessionId: string;
  customerId?: string | null;
  orderId?: string;
  workflowExecutionId?: string;
  businessReferenceType?: string;
  businessReferenceId?: string;
  status?: string;
  severity?: EventSeverity;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// ─── Customer / Session Types ──────────────────────────────────────────────

export interface CustomerSession {
  sessionId: string;
  customerId?: string;
  guestIdentifier?: string;
  tenantId?: string;
  deviceType?: string;
  browser?: string;
  operatingSystem?: string;
  coarseRegion?: string;
  sessionStatus?: string;
  riskStatus?: string;
  currentPage?: string;
  currentAction?: string;
  lastActivityAt?: string;
  loginTime?: string;
  createdAt?: string;
  displayName?: string;
  maskedEmail?: string;
  accountType?: string;
}

// ─── Address ───────────────────────────────────────────────────────────────

export interface Address {
  id: string;
  fullName: string;
  mobile: string;
  pinCode: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  type: 'Home' | 'Work';
  isDefault: boolean;
}
