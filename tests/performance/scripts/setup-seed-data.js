/**
 * setup-seed-data.js
 * ---------------------------------------------------------
 * Shared k6 utility that provisions the minimum required
 * seed data (namespace + task definitions) before tests run.
 *
 * Usage (imported by other scripts):
 *   import { setupSeedData, NAMESPACE_ID, TASK_IDS } from '../scripts/setup-seed-data.js';
 *
 * Or run standalone to seed a fresh stack:
 *   k6 run tests/performance/scripts/setup-seed-data.js \
 *       -e BASE_URL=http://localhost:8081 \
 *       -e NAMESPACE_KEY=perf-ns
 */

import http from 'k6/http';
import { check, fail } from 'k6';

export const BASE_URL   = __ENV.BASE_URL   || 'http://localhost:8081';
export const API_V1     = `${BASE_URL}/api/v1`;
export const TENANT_ID  = __ENV.PLATFORM_TENANT_ID || '';   // leave empty when security disabled
export const NS_KEY     = __ENV.NAMESPACE_KEY || 'perf-ns';

// Populated by setupSeedData()
export let NAMESPACE_ID = '';
export const TASK_IDS   = {};  // { 'hello-task': '<uuid>', 'progress-task': '<uuid>', ... }

/** Build standard headers. */
export function headers(extra = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (TENANT_ID) h['X-Tenant-ID'] = TENANT_ID;
  return Object.assign(h, extra);
}

/**
 * Must be called from the k6 `setup()` hook.
 * Returns a data object that k6 passes to each VU as the `data` argument.
 */
export function setupSeedData() {
  /* ── 1. Ensure namespace exists ─────────────────────────────── */
  let nsRes = http.post(
    `${API_V1}/namespaces`,
    JSON.stringify({ key: NS_KEY, name: 'Perf Test Namespace', description: 'k6 load test data' }),
    { headers: headers() }
  );

  let nsId;
  if (nsRes.status === 201) {
    nsId = nsRes.json('id');
  } else if (nsRes.status === 409) {
    // Already exists — fetch it
    const listRes = http.get(`${API_V1}/namespaces`, { headers: headers() });
    const ns = JSON.parse(listRes.body).find(n => n.key === NS_KEY);
    if (!ns) fail(`Namespace "${NS_KEY}" exists (409) but not found in list`);
    nsId = ns.id;
  } else {
    fail(`Failed to create namespace: ${nsRes.status} ${nsRes.body}`);
  }

  /* ── 2. Define task types ────────────────────────────────────── */
  const taskDefs = [
    { taskKey: 'hello-task',           handlerKey: 'hello-task',           name: 'Hello Task' },
    { taskKey: 'progress-task',        handlerKey: 'progress-task',        name: 'Progress Task' },
    { taskKey: 'failure-task',         handlerKey: 'failure-task',         name: 'Failure Task' },
    { taskKey: 'flaky-task',           handlerKey: 'flaky-task',           name: 'Flaky Task' },
    { taskKey: 'slow-task',            handlerKey: 'slow-task',            name: 'Slow Task' },
    { taskKey: 'cpu-demo-task',        handlerKey: 'cpu-demo-task',        name: 'CPU Demo Task' },
    { taskKey: 'file-processing-task', handlerKey: 'file-processing-task', name: 'File Processing Task' },
  ];

  const taskIds = {};
  for (const def of taskDefs) {
    // Create definition
    let createRes = http.post(
      `${API_V1}/tasks?namespaceId=${nsId}`,
      JSON.stringify({ taskKey: def.taskKey, name: def.name, description: `k6 ${def.name}` }),
      { headers: headers() }
    );

    let taskId;
    if (createRes.status === 201) {
      taskId = createRes.json('id');
    } else if (createRes.status === 409) {
      // Already exists — skip version creation, just record id from list
      const listRes = http.get(`${API_V1}/tasks?namespaceId=${nsId}&size=100`, { headers: headers() });
      const content = listRes.json('items') || [];
      const found = content.find(t => t.taskKey === def.taskKey);
      if (found) {
        taskId = found.id;
        taskIds[def.taskKey] = taskId;
        continue;
      }
    } else {
      console.warn(`Warning: failed to create task "${def.taskKey}": ${createRes.status}`);
      continue;
    }

    taskIds[def.taskKey] = taskId;

    // Create version
    http.post(
      `${API_V1}/tasks/${taskId}/versions`,
      JSON.stringify({
        executionType:  'JAVA_HANDLER',
        handlerKey:     def.handlerKey,
        queueKey:       'default',
        timeoutSeconds: 60,
        maxRetries:     3,
        defaultInput:   JSON.stringify({ source: 'k6' }),
      }),
      { headers: headers() }
    );
  }

  console.log(`Seed complete. Namespace: ${nsId}, Tasks: ${JSON.stringify(taskIds)}`);
  return { nsId, taskIds };
}
