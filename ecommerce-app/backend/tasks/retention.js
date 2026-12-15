const scheduleRetentionTask = (db) => {
  const RETENTION_EVENTS_DAYS = parseInt(process.env.RETENTION_EVENTS_DAYS) || 30;
  const RETENTION_SESSIONS_DAYS = parseInt(process.env.RETENTION_SESSIONS_DAYS) || 90;
  const RETENTION_SECURITY_DAYS = parseInt(process.env.RETENTION_SECURITY_DAYS) || 180;
  
  // Run once a day (24 hours)
  const INTERVAL_MS = 24 * 60 * 60 * 1000;

  const runCleanup = () => {
    try {
      console.log('[Retention] Starting scheduled cleanup task...');
      
      const now = new Date();
      
      const eventsCutoff = new Date(now.getTime() - RETENTION_EVENTS_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const eventsRes = db.prepare('DELETE FROM customer_events WHERE timestamp < ?').run(eventsCutoff);
      console.log(`[Retention] Cleaned up ${eventsRes.changes} old customer_events (older than ${RETENTION_EVENTS_DAYS} days)`);

      const sessionsCutoff = new Date(now.getTime() - RETENTION_SESSIONS_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const sessionsRes = db.prepare('DELETE FROM customer_sessions WHERE lastActivityAt < ?').run(sessionsCutoff);
      console.log(`[Retention] Cleaned up ${sessionsRes.changes} old customer_sessions (older than ${RETENTION_SESSIONS_DAYS} days)`);

      const securityCutoff = new Date(now.getTime() - RETENTION_SECURITY_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const securityRes = db.prepare('DELETE FROM security_alerts WHERE timestamp < ?').run(securityCutoff);
      console.log(`[Retention] Cleaned up ${securityRes.changes} old security_alerts (older than ${RETENTION_SECURITY_DAYS} days)`);
      
    } catch (e) {
      console.error('[Retention] Error during cleanup task:', e.message);
    }
  };

  // Run on startup, then periodically
  setTimeout(runCleanup, 5000).unref(); // delay 5 seconds on startup
  setInterval(runCleanup, INTERVAL_MS).unref();
};

module.exports = scheduleRetentionTask;
