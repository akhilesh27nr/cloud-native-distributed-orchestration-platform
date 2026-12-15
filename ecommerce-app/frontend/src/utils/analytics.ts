/**
 * analytics.ts
 * Unified commerce operations event tracking.
 *
 * All events are dispatched as CommerceOperationsEvent to POST /api/v1/events/customer-activity.
 * Fire-and-forget — analytics never blocks the UI.
 */
import { getOrCreateShopSessionId, getSessionMetadata } from './session';
import type { EventType, CommerceOperationsEvent, EventSeverity } from '../types';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
const TENANT_ID   = (import.meta as any).env?.VITE_PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';

// ─── Duplicate suppression ────────────────────────────────────────────────
// Prevents double-firing the same event within a configurable window
const recentEvents = new Map<string, number>();
const DEFAULT_DEDUP_MS = 2000;

function isDuplicate(key: string, dedupMs = DEFAULT_DEDUP_MS): boolean {
  const last = recentEvents.get(key);
  if (last && Date.now() - last < dedupMs) return true;
  recentEvents.set(key, Date.now());
  // Clean up old entries
  if (recentEvents.size > 200) {
    const cutoff = Date.now() - DEFAULT_DEDUP_MS * 10;
    for (const [k, ts] of recentEvents.entries()) {
      if (ts < cutoff) recentEvents.delete(k);
    }
  }
  return false;
}

// ─── Debounce for high-frequency events (search) ─────────────────────────
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
function debounce(key: string, fn: () => void, ms = 500): void {
  clearTimeout(debounceTimers.get(key));
  debounceTimers.set(key, setTimeout(() => { fn(); debounceTimers.delete(key); }, ms));
}

// ─── Core emit function ───────────────────────────────────────────────────
export function trackAnalytics(
  eventType: EventType,
  businessReferenceType?: string,
  businessReferenceId?: string,
  metadata?: Record<string, unknown>,
  options?: {
    severity?: EventSeverity;
    customerId?: string | null;
    orderId?: string;
    workflowExecutionId?: string;
    debounceMs?: number;
    dedupKey?: string;
  }
): void {
  const sessionId = getOrCreateShopSessionId();

  // Deduplication
  const dedupKeyRaw = options?.dedupKey || `${eventType}:${businessReferenceId || ''}`;
  const dedupKey = `${TENANT_ID}:${dedupKeyRaw}`;
  if (isDuplicate(dedupKey)) return;

  const emit = () => {
    let storedCustomerId: string | null = null;
    try {
      const raw = localStorage.getItem('shopsphere_customer_profile');
      if (raw) storedCustomerId = JSON.parse(raw)?.customerId || null;
    } catch {}

    const event: CommerceOperationsEvent = {
      eventId: crypto.randomUUID(),
      eventType,
      tenantId: TENANT_ID,
      sourceApplication: 'SHOPSPHERE',
      sessionId,
      customerId: options?.customerId ?? storedCustomerId,
      orderId: options?.orderId,
      workflowExecutionId: options?.workflowExecutionId,
      businessReferenceType,
      businessReferenceId,
      severity: options?.severity ?? 'INFO',
      timestamp: new Date().toISOString(),
      metadata: {
        ...metadata,
        ...getSessionMetadata(),
      },
    };

    // POST to v1 events endpoint
    fetch(`${BACKEND_URL}/api/v1/events/customer-activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    }).catch((err) => {
      console.warn('[Analytics] Failed to dispatch event:', eventType, err.message);
    });
  };

  if (options?.debounceMs) {
    debounce(dedupKey, emit, options.debounceMs);
  } else {
    emit();
  }
}

// ─── Convenience wrappers ─────────────────────────────────────────────────

export function trackPageView(page: string, metadata?: Record<string, unknown>): void {
  const pageToEvent: Record<string, EventType> = {
    home: 'HOMEPAGE_VIEWED',
    category: 'CATEGORY_VIEWED',
    search: 'SEARCH_PAGE_VIEWED',
    cart: 'CART_VIEWED',
  };
  const eventType = pageToEvent[page] ?? 'HOMEPAGE_VIEWED';
  trackAnalytics(eventType, 'PAGE', page, metadata, { dedupKey: `page:${page}` });
}

export function trackProductView(productId: string, productName?: string, brand?: string, sku?: string, selectedVariant?: string): void {
  trackAnalytics('PRODUCT_VIEWED', 'PRODUCT', productId, { productName, brand, sku, selectedVariant }, { dedupKey: `view:${productId}` });
}

export function trackProductSearch(query: string, resultCount?: number, filters?: Record<string, any>): void {
  trackAnalytics('PRODUCT_SEARCHED', 'SEARCH', query, { query, resultCount, filters }, { debounceMs: 600, dedupKey: `product_search` });
}

export function trackAddToCart(product: {
  id: string;
  name?: string;
  brand?: string;
  price?: number;
  unitPrice?: number;
  sku?: string;
  imageUrl?: string;
  category?: string;
}, quantity: number): void {
  trackAnalytics('PRODUCT_ADDED_TO_CART', 'PRODUCT', product.id, {
    productName: product.name,
    brand: product.brand,
    sku: product.sku,
    unitPrice: product.unitPrice ?? product.price,
    quantity,
    imageUrl: product.imageUrl,
    category: product.category,
  });
}

export function trackRemoveFromCart(productId: string, productName?: string): void {
  trackAnalytics('PRODUCT_REMOVED_FROM_CART', 'PRODUCT', productId, { productName });
}

export function trackCheckoutStarted(cartItemCount: number, cartTotal: number): void {
  trackAnalytics('CHECKOUT_STARTED', 'CART', getOrCreateShopSessionId(), {
    itemCount: cartItemCount,
    cartTotal,
  });
}

export function trackOrderCreated(orderId: string, total: number, workflowExecutionId?: string): void {
  trackAnalytics('ORDER_CREATED', 'ORDER', orderId, { totalAmount: total }, {
    orderId,
    workflowExecutionId,
  });
}

export function trackOrderFailed(orderId: string, reason?: string): void {
  trackAnalytics('ORDER_FAILED', 'ORDER', orderId, { reason }, { severity: 'ERROR', orderId });
}

export function trackSessionCreated(sessionId: string): void {
  trackAnalytics('SESSION_CREATED', 'SESSION', sessionId, {}, { dedupKey: `session:${sessionId}` });
}
