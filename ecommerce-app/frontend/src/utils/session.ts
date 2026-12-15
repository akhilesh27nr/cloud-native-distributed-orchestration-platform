/**
 * session.ts
 * Session lifecycle management.
 * Manages the persistent shop session ID and notifies the backend on creation/activity.
 */

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
const SESSION_KEY = 'shopSessionId';
const SESSION_NOTIFIED_KEY = 'shopSessionNotified';

// ─── Session ID ────────────────────────────────────────────────────────────

export function getOrCreateShopSessionId(): string {
  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, sessionId);
    // Notify backend of new session (fire-and-forget)
    notifySessionCreated(sessionId);
  }
  return sessionId;
}

// ─── Session Metadata ──────────────────────────────────────────────────────

export function getSessionMetadata(): Record<string, string> {
  const ua = navigator.userAgent;
  let browser = 'Unknown';
  let os = 'Unknown';

  // Browser detection
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) browser = 'Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua)) browser = 'Safari';

  // OS detection
  if (/Windows NT/.test(ua)) os = 'Windows';
  else if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/iPhone|iPad/.test(ua)) os = 'iOS';
  else if (/Linux/.test(ua)) os = 'Linux';

  // Device type
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  const deviceType = isMobile ? 'MOBILE' : 'DESKTOP';

  return {
    browser,
    operatingSystem: os,
    deviceType,
    platform: navigator.platform || 'Unknown',
    language: navigator.language || 'en',
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    currentUrl: window.location.pathname,
  };
}

// ─── Backend Notification ──────────────────────────────────────────────────

export function notifySessionCreated(sessionId: string): void {
  if (typeof window === 'undefined') return;
  const metadata = getSessionMetadata();
  fetch(`${BACKEND_URL}/api/v1/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      deviceType: metadata.deviceType,
      browser: metadata.browser,
      operatingSystem: metadata.operatingSystem,
      currentPage: window.location.pathname,
      authenticationMethod: 'GUEST',
    }),
  }).catch(() => {});
}

export function notifySessionAuthenticated(customerId: string, authenticationMethod = 'CUSTOMER_PASSWORD'): void {
  const sessionId = getOrCreateShopSessionId();
  const metadata = getSessionMetadata();
  fetch(`${BACKEND_URL}/api/v1/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      customerId,
      deviceType: metadata.deviceType,
      browser: metadata.browser,
      operatingSystem: metadata.operatingSystem,
      currentPage: window.location.pathname,
      authenticationMethod,
    }),
  }).catch(() => {});
}

export function notifySessionActivity(page: string, action?: string): void {
  const sessionId = getOrCreateShopSessionId();
  const metadata = getSessionMetadata();
  let customerId: string | undefined;
  try {
    const raw = localStorage.getItem('shopsphere_customer_profile');
    if (raw) customerId = JSON.parse(raw)?.customerId;
  } catch {}
  fetch(`${BACKEND_URL}/api/v1/sessions/${sessionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      currentPage: page,
      currentAction: action,
      customerId,
      deviceType: metadata.deviceType,
      browser: metadata.browser,
      operatingSystem: metadata.operatingSystem,
    }),
  }).catch(() => {});
}

export function notifySessionLogout(): void {
  const sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) return;
  fetch(`${BACKEND_URL}/api/v1/sessions/${sessionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionStatus: 'LOGGED_OUT' }),
  }).catch(() => {});
}
