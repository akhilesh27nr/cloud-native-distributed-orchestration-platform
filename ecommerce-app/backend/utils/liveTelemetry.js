const axios = require('axios');
const fs = require('fs');
const path = require('path');

const ORCHESTRATOR_URL =
  process.env.CONTROL_PLANE_URL || process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID =
  process.env.PLATFORM_TENANT_ID || process.env.ORCHESTRATOR_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const DEFAULT_NAMESPACE_FALLBACK = '44444444-4444-4444-4444-444444444444';

function resolveNamespaceId() {
  try {
    const cfgPath = path.join(__dirname, '..', 'orchestrator-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg && cfg.namespaceId) return cfg.namespaceId;
    }
  } catch (e) {}
  return process.env.PLATFORM_NAMESPACE_ID || DEFAULT_NAMESPACE_FALLBACK;
}

const PLATFORM_NAMESPACE_ID = resolveNamespaceId();

function parseUserAgent(ua = '') {
  const str = String(ua || '');
  let browser = 'Unknown';
  let operatingSystem = 'Unknown';

  if (/Edg\//.test(str)) browser = 'Edge';
  else if (/Chrome\//.test(str) && !/Chromium/.test(str)) browser = 'Chrome';
  else if (/Firefox\//.test(str)) browser = 'Firefox';
  else if (/Safari\//.test(str) && !/Chrome\//.test(str)) browser = 'Safari';
  else if (/curl|node|axios|undici/i.test(str)) browser = 'API Client';

  if (/Windows NT/.test(str)) operatingSystem = 'Windows';
  else if (/Mac OS X/.test(str)) operatingSystem = 'macOS';
  else if (/Android/.test(str)) operatingSystem = 'Android';
  else if (/iPhone|iPad/.test(str)) operatingSystem = 'iOS';
  else if (/Linux/.test(str)) operatingSystem = 'Linux';

  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(str);
  const deviceType = str ? (isMobile ? 'MOBILE' : 'DESKTOP') : 'UNKNOWN';

  return { browser, operatingSystem, deviceType };
}

function getClientMeta(req, bodyMeta = {}) {
  const parsed = parseUserAgent(req?.headers?.['user-agent'] || '');
  const pick = (explicit, fallback) =>
    explicit && explicit !== 'UNKNOWN' && explicit !== 'Unknown' ? explicit : fallback;
  return {
    deviceType: pick(bodyMeta?.deviceType, parsed.deviceType),
    browser: pick(bodyMeta?.browser, parsed.browser),
    operatingSystem: pick(bodyMeta?.operatingSystem, parsed.operatingSystem),
  };
}

function deriveActionLabel(eventType, metadata = {}) {
  switch (eventType) {
    case 'HOMEPAGE_VIEWED':
      return 'Browsing Storefront Home';
    case 'CATEGORY_VIEWED':
      return metadata?.category ? `Browsing ${metadata.category}` : 'Browsing Catalog';
    case 'PRODUCT_VIEWED':
      return metadata?.productName ? `Viewing ${metadata.productName}` : 'Viewing Product';
    case 'SEARCH_PERFORMED':
    case 'PRODUCT_SEARCHED':
      return metadata?.query ? `Searching "${metadata.query}"` : 'Searching Products';
    case 'PRODUCT_ADDED_TO_CART':
    case 'CART_ITEM_ADDED':
      return metadata?.productName ? `Added ${metadata.productName} to Cart` : 'Added Item to Cart';
    case 'CART_QUANTITY_UPDATED':
      return 'Updated Cart Quantity';
    case 'PRODUCT_REMOVED_FROM_CART':
      return 'Removed Item from Cart';
    case 'CHECKOUT_STARTED':
      return 'In Checkout';
    case 'CHECKOUT_SUBMITTED':
      return 'Submitting Order';
    case 'ORDER_PROCESSING':
    case 'ORDER_CREATED':
      return 'Order Placed';
    case 'AUTH_SUCCESS':
    case 'USER_LOGGED_IN':
      return metadata?.action || 'Signed In';
    case 'WISHLIST_ADDED':
      return metadata?.productName ? `Wishlisted ${metadata.productName}` : 'Saved to Wishlist';
    default:
      return null;
  }
}

function touchCustomerSession(db, { sessionId, tenantId, customerId = null, currentPage = null, currentAction = null, authenticationMethod = null, req = null, bodyMeta = {} }) {
  if (!db || !sessionId) return;
  const effectiveTenant = tenantId || PLATFORM_TENANT_ID;
  const now = new Date().toISOString();
  const meta = getClientMeta(req, bodyMeta);

  try {
    const existing = db.prepare('SELECT sessionId, deviceType, browser, operatingSystem FROM customer_sessions WHERE sessionId = ?').get(sessionId);
    if (existing) {
      db.prepare(`
        UPDATE customer_sessions
        SET lastActivityAt = ?,
            tenantId = COALESCE(tenantId, ?),
            customerId = COALESCE(?, customerId),
            currentPage = COALESCE(?, currentPage),
            currentAction = COALESCE(?, currentAction),
            deviceType = CASE WHEN deviceType IS NULL OR deviceType = 'UNKNOWN' THEN ? ELSE deviceType END,
            browser = CASE WHEN browser IS NULL OR browser = 'Unknown' THEN ? ELSE browser END,
            operatingSystem = CASE WHEN operatingSystem IS NULL OR operatingSystem = 'Unknown' THEN ? ELSE operatingSystem END,
            authenticationMethod = CASE WHEN ? IS NOT NULL AND ? != 'GUEST' THEN ? ELSE authenticationMethod END,
            loginTime = CASE WHEN ? IS NOT NULL AND loginTime IS NULL THEN ? ELSE loginTime END,
            sessionStatus = 'ACTIVE'
        WHERE sessionId = ?
      `).run(
        now,
        effectiveTenant,
        customerId,
        currentPage,
        currentAction,
        meta.deviceType,
        meta.browser,
        meta.operatingSystem,
        authenticationMethod,
        authenticationMethod,
        authenticationMethod,
        customerId,
        now,
        sessionId
      );
    } else {
      db.prepare(`
        INSERT INTO customer_sessions (
          sessionId, customerId, guestIdentifier, tenantId, loginTime,
          lastActivityAt, currentPage, currentAction, deviceType, browser, operatingSystem,
          authenticationMethod, sessionStatus, riskStatus, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'LOW', ?)
      `).run(
        sessionId,
        customerId,
        sessionId,
        effectiveTenant,
        customerId ? now : null,
        now,
        currentPage || '/',
        currentAction || null,
        meta.deviceType,
        meta.browser,
        meta.operatingSystem,
        authenticationMethod || (customerId ? 'CUSTOMER_PASSWORD' : 'GUEST'),
        now
      );
    }
  } catch (e) {
    // Ignore when minimal in-memory test DB lacks optional columns
  }
}

function publishToControlPlaneSse(eventPayload, correlationId = 'N/A') {
  if (!eventPayload) return;
  const resolvedNamespaceId =
    eventPayload.namespaceId && eventPayload.namespaceId !== DEFAULT_NAMESPACE_FALLBACK
      ? eventPayload.namespaceId
      : resolveNamespaceId();
  const flatEvent = {
    sourceApplication: 'SHOPSPHERE',
    tenantId: PLATFORM_TENANT_ID,
    timestamp: new Date().toISOString(),
    ...eventPayload,
    namespaceId: resolvedNamespaceId,
  };

  Promise.resolve(
    axios.post(
      `${ORCHESTRATOR_URL}/api/v1/events/track`,
      flatEvent,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-ID': flatEvent.tenantId,
          'X-Correlation-ID': correlationId || flatEvent.correlationId || 'N/A',
        },
        timeout: 1500,
      }
    )
  ).catch(() => {});
}

module.exports = {
  ORCHESTRATOR_URL,
  PLATFORM_TENANT_ID,
  PLATFORM_NAMESPACE_ID,
  parseUserAgent,
  getClientMeta,
  deriveActionLabel,
  touchCustomerSession,
  publishToControlPlaneSse,
};
