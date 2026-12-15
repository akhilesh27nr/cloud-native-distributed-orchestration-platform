const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';

async function runReconciliation(db) {
  console.log('[Reconciliation] Starting automated data consistency check...');
  
  // Create tables if not exists
  db.prepare(`
    CREATE TABLE IF NOT EXISTS reconciliation_reports (
      reportId TEXT PRIMARY KEY,
      status TEXT DEFAULT 'COMPLETED',
      timestamp TEXT,
      tenantId TEXT,
      namespaceId TEXT,
      totalOrders INTEGER,
      orphanedOrders INTEGER,
      mismatchedStates INTEGER,
      duplicateEvents INTEGER,
      details TEXT
    )
  `).run();

  const now = new Date().toISOString();
  
  // Find orders created in the last day that are not COMPLETED/FAILED
  const activeOrders = db.prepare(`
    SELECT orderId, orderStatus, workflowExecutionId, tenantId, namespaceId 
    FROM orders 
    WHERE orderStatus NOT IN ('DELIVERED', 'FAILED', 'CANCELLED')
    AND createdAt >= datetime('now', '-1 day')
  `).all();

  const tenantIds = [...new Set(activeOrders.map(o => o.tenantId))];

  for (const tenantId of tenantIds) {
    const ordersForTenant = activeOrders.filter(o => o.tenantId === tenantId);
    let orphanedCount = 0;
    let mismatchedCount = 0;
    let details = [];

    for (const order of ordersForTenant) {
      if (!order.workflowExecutionId) {
        orphanedCount++;
        details.push(`Order ${order.orderId} missing workflowExecutionId`);
        continue;
      }

      try {
        const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/workflow-executions/${order.workflowExecutionId}`, {
          headers: { 'X-Tenant-ID': tenantId }
        });

        const workflowStatus = resp.data.status;
        
        // Very basic mapping check: If workflow is FAILED, order should eventually fail.
        if (workflowStatus === 'FAILED' && !['FAILED', 'CANCELLED'].includes(order.orderStatus)) {
          mismatchedCount++;
          details.push(`Order ${order.orderId} is ${order.orderStatus} but Workflow is FAILED`);
        }
      } catch (err) {
        if (err.response && err.response.status === 404) {
          orphanedCount++;
          details.push(`Order ${order.orderId} linked to missing workflow ${order.workflowExecutionId}`);
        }
      }
    }

    db.prepare(`
      INSERT INTO reconciliation_reports (
        reportId, status, timestamp, tenantId, namespaceId, totalOrders, orphanedOrders, mismatchedStates, duplicateEvents, details
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), 'COMPLETED', now, tenantId, process.env.PLATFORM_NAMESPACE_ID || 'default', ordersForTenant.length, orphanedCount, mismatchedCount, 0, JSON.stringify(details)
    );
  }

  console.log('[Reconciliation] Check complete.');
}

function scheduleReconciliation(db) {
  // Run immediately on start, then every 15 minutes
  setTimeout(() => runReconciliation(db).catch(console.error), 10000).unref();
  setInterval(() => runReconciliation(db).catch(console.error), 15 * 60 * 1000).unref();
}

module.exports = { scheduleReconciliation, runReconciliation };
