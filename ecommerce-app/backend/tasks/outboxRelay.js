const axios = require('axios');
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';

function scheduleOutboxRelay(db) {
  const timer = setInterval(async () => {
    if (db && db.open === false) return;
    try {
      const messages = db.prepare(`
        SELECT * FROM outbox_events 
        WHERE status = 'PENDING' 
        ORDER BY createdAt ASC 
        LIMIT 50
      `).all();

      for (const msg of messages) {
        try {
          const payload = JSON.parse(msg.payload);
          
          await axios.post(
            `${ORCHESTRATOR_URL}/api/v1/events/track`,
            { input: JSON.stringify(payload) },
            {
              headers: { 
                  'X-Tenant-ID': payload.tenantId || PLATFORM_TENANT_ID,
                  'X-Correlation-ID': payload.correlationId || require('crypto').randomUUID() 
              },
              timeout: 5000
            }
          );

          db.prepare(`
            UPDATE outbox_events 
            SET status = 'PUBLISHED', publishedAt = ? 
            WHERE id = ?
          `).run(new Date().toISOString(), msg.id);
          
        } catch (err) {
          console.warn(`[Outbox] Failed to forward event ${msg.id}:`, err.message);
          const attemptCount = (msg.attemptCount || 0) + 1;
          const status = attemptCount > 5 ? 'FAILED' : 'PENDING';
          db.prepare(`
            UPDATE outbox_events 
            SET attemptCount = ?, status = ? 
            WHERE id = ?
          `).run(attemptCount, status, msg.id);
        }
      }
    } catch (e) {
      console.error('[Outbox] Relay error:', e.message);
    }
  }, 3000);
  timer.unref();
}

module.exports = scheduleOutboxRelay;
