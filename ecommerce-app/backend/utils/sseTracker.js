/**
 * utils/sseTracker.js
 * Tracks active Server-Sent Events (SSE) connections across the backend.
 * This allows the backend to forcefully close connections when a session
 * is logged out or expires.
 */

const activeConnections = new Map();

function addConnection(sessionId, res, upstreamReq, metadata = {}) {
  if (!sessionId) return;
  if (!activeConnections.has(sessionId)) {
    activeConnections.set(sessionId, new Set());
  }
  const conn = { 
    res, 
    upstreamReq,
    tenantId: metadata.tenantId,
    namespaceId: metadata.namespaceId,
    userId: metadata.userId,
    connectionStart: Date.now(),
    lastEvent: Date.now(),
    lastHeartbeat: Date.now(),
    reconnectCount: metadata.reconnectCount || 0
  };
  activeConnections.get(sessionId).add(conn);

  res.on('close', () => {
    const conns = activeConnections.get(sessionId);
    if (conns) {
      conns.delete(conn);
      if (conns.size === 0) {
        activeConnections.delete(sessionId);
      }
    }
  });
}

function closeConnectionsForSession(sessionId) {
  if (!sessionId) return;
  const conns = activeConnections.get(sessionId);
  if (conns) {
    console.log(`[SSE Tracker] Closing ${conns.size} active connections for session ${sessionId}`);
    for (const conn of conns) {
      if (conn.upstreamReq) {
        try { conn.upstreamReq.destroy(); } catch (e) {}
      }
      if (conn.res && !conn.res.writableEnded) {
        try { conn.res.end(); } catch (e) {}
      }
    }
    activeConnections.delete(sessionId);
  }
}

// Heartbeat mechanism to detect stale connections and cleanup
const heartbeatTimer = setInterval(() => {
  for (const [sessionId, conns] of activeConnections.entries()) {
    for (const conn of conns) {
      try {
        if (conn.res && !conn.res.writableEnded) {
          conn.res.write(':\n\n'); // SSE comment as heartbeat
          conn.lastHeartbeat = Date.now();
        } else {
          conns.delete(conn);
        }
      } catch (e) {
        conns.delete(conn);
      }
    }
    if (conns.size === 0) {
      activeConnections.delete(sessionId);
    }
  }
}, 30000); // 30 seconds
if (typeof heartbeatTimer.unref === 'function') {
  heartbeatTimer.unref();
}

function getSseMetrics() {
  let totalConnections = 0;
  const tenants = new Set();
  const namespaces = new Set();
  
  for (const conns of activeConnections.values()) {
    totalConnections += conns.size;
    for (const conn of conns) {
      if (conn.tenantId) tenants.add(conn.tenantId);
      if (conn.namespaceId) namespaces.add(conn.namespaceId);
    }
  }
  
  return {
    activeSessions: activeConnections.size,
    totalConnections,
    activeTenants: tenants.size,
    activeNamespaces: namespaces.size
  };
}

module.exports = {
  addConnection,
  closeConnectionsForSession,
  getSseMetrics
};
