/**
 * setup-orchestrator-v2.js
 * Creates all 14 task definitions + the expanded shopsphere-order-v2 workflow
 * with the full order lifecycle DAG.
 *
 * Run: node setup-orchestrator-v2.js
 */
require('dotenv').config();
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ORCHESTRATOR_BASE = (process.env.CONTROL_PLANE_URL || process.env.ORCHESTRATOR_URL || 'http://localhost:8081')
  .replace(/\/api\/v1\/?$/, '')
  .replace(/\/+$/, '');
const ORCHESTRATOR_URL = `${ORCHESTRATOR_BASE}/api/v1`;
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
const NAMESPACE_KEY = process.env.PLATFORM_NAMESPACE_KEY || (PLATFORM_TENANT_ID === '11111111-1111-1111-1111-111111111111' ? 'shopsphere-alpha' : 'shopsphere');

async function setup() {
  console.log('\n🔧  ShopSphere Orchestrator v2 Setup');
  console.log('──────────────────────────────────────');

  // ─── 1. Resolve Namespace ────────────────────────────────────────────────
  let nsId;
  try {
    const nsRes = await axios.post(`${ORCHESTRATOR_URL}/namespaces`, {
      key: NAMESPACE_KEY,
      name: 'ShopSphere Namespace',
      description: 'Namespace for ShopSphere E-Commerce Workflows',
    }, { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } });
    nsId = nsRes.data.id;
    console.log('✅  Namespace created:', nsId);
  } catch (e) {
    if (e.response && e.response.status === 409) {
      const nsList = await axios.get(`${ORCHESTRATOR_URL}/namespaces`, { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } });
      const ns = nsList.data.find(n => n.key === NAMESPACE_KEY);
      if (!ns) throw new Error(`Namespace "${NAMESPACE_KEY}" not found after 409.`);
      nsId = ns.id;
      console.log('ℹ️   Namespace already exists:', nsId);
    } else throw e;
  }

  // ─── 2. Helper: create + publish a task definition ───────────────────────
  const withRetry429 = async (fn) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await fn();
      } catch (e) {
        if (e.response && e.response.status === 429 && attempt < 4) {
          const waitMs = (parseInt(e.response.headers?.['retry-after'] || '1', 10) || 1) * 1000;
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        throw e;
      }
    }
  };

  const createTask = async (taskKey, name, description, handlerKey = null, timeoutSeconds = 60, maxRetries = 2, executionType = 'JAVA_HANDLER', requiredCapabilities = null, inputSchema = null) => {
    let taskId;
    try {
      const taskRes = await withRetry429(() => axios.post(
        `${ORCHESTRATOR_URL}/tasks?namespaceId=${nsId}`,
        { taskKey, name, description },
        { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } }
      ));
      taskId = taskRes.data.id;
      console.log(`✅  Task ${taskKey}: ${taskId}`);
    } catch (e) {
      if (e.response && e.response.status === 409) {
        const list = await withRetry429(() => axios.get(`${ORCHESTRATOR_URL}/tasks?namespaceId=${nsId}&size=200`, { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } }));
        const found = list.data.items.find((t) => t.taskKey === taskKey);
        if (!found) throw new Error(`Task ${taskKey} not found after 409.`);
        taskId = found.id;
        console.log(`ℹ️   Task ${taskKey} already exists: ${taskId}`);
      } else throw e;
    }

    // Publish version
    try {
      const payload = {
        executionType,
        handlerKey: handlerKey || taskKey,
        queueKey: 'default',
        timeoutSeconds,
        maxRetries,
      };
      if (requiredCapabilities) {
        payload.requiredCapabilities = requiredCapabilities;
      }
      if (inputSchema) {
        payload.inputSchema = inputSchema;
      }
      await withRetry429(() => axios.post(`${ORCHESTRATOR_URL}/tasks/${taskId}/versions`, payload, { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } }));
      console.log(`   ↳ Version published for ${taskKey}`);
    } catch (e) {
      console.log(`   ↳ Version may already exist for ${taskKey}:`, e.message);
    }
    return { id: taskId, taskKey };
  };

  // ─── 3. Create all 14 task definitions ───────────────────────────────────
  console.log('\n📋  Creating 14 Task Definitions...');

  const paymentSchema = JSON.stringify({
    "$schema": "http://json-schema.org/draft-07/schema#",
    "type": "object",
    "properties": {
      "orderId": { "type": "string" },
      "totalAmount": { "type": "number", "minimum": 0.01 }
    },
    "required": ["orderId", "totalAmount"]
  });

  const taskSpecs = [
    ['track_analytics',           'Analytics Tracker',         'Logs user activity events',                   'track_analytics',           30,    1],
    ['validate_order',            'Order Validator',           'Validates order contents and pricing',        'validate_order',            30,    0],
    ['fraud_risk_check',          'Fraud & Risk Check',        'Evaluates order for fraud risk',              'fraud_risk_check',          45,    0],
    ['process_payment',           'Payment Processor',         'Processes payment via gateway',               'process_payment',           60,    2, 'JAVA_HANDLER', null, paymentSchema],
    ['reserve_inventory',         'Inventory Reservation',     'Reserves warehouse stock for order',          'reserve_inventory',         60,    2],
    ['create_picking_task',       'Create Picking Task',       'Creates warehouse picking manifest',          'create_picking_task',       30,    2, 'JAVA_HANDLER', JSON.stringify({ "role": "warehouse_picker" })],
    ['pack_products',             'Pack Products',             'Packs products into shipping box',            'pack_products',             60,    1],
    ['approval_decision',         'Approval Decision',         'Evaluates packing result and risk',           'approval_decision',         30,    0],
    ['manual_packaging_approval', 'Manual Packaging Review',   'Human review for exception packages',         'manual_packaging_approval', 300,   0, 'WAIT_FOR_EVENT'],
    ['generate_shipping_label',   'Generate Shipping Label',   'Generates tracking label and barcode',        'generate_shipping_label',   30,    2],
    ['dispatch_package',          'Dispatch Package',          'Hands over package to delivery partner',      'dispatch_package',          30,    2],
    ['track_delivery',            'Wait for Delivery',         'Durable wait for terminal delivery event',    'track_delivery',            86400, 2, 'WAIT_FOR_EVENT'],
    ['complete_delivery',         'Complete Delivery',         'Marks order as delivered to customer',        'complete_delivery',         30,    1],
    ['send_order_notification',   'Send Order Notification',   'Sends order updates to customer',             'send_order_notification',   30,    2],
    ['refund_payment',            'Refund Payment',            'Refunds the processed payment (compensation)','refund_payment',            30,    2],
    ['release_inventory',         'Release Inventory',         'Releases reserved inventory (compensation)',  'release_inventory',         30,    2],
    ['fail_validation',           'Validation Failure',        'Handle validation failure',                   'order_failure',             30,    1],
    ['fail_fraud',                'Fraud Failure',             'Handle fraud failure',                        'order_failure',             30,    1],
    ['fail_picking',              'Picking Failure',           'Handle picking failure',                      'order_failure',             30,    1],
    ['fail_packing',              'Packing Failure',           'Handle packing failure',                      'order_failure',             30,    1],
    ['fail_approval',             'Approval Failure',          'Handle approval failure',                     'order_failure',             30,    1],
    ['fail_shipping',             'Shipping Failure',          'Handle shipping failure',                     'order_failure',             30,    1],
    ['fail_dispatch',             'Dispatch Failure',          'Handle dispatch failure',                     'order_failure',             30,    1],
    ['fail_delivery',             'Delivery Failure',          'Handle delivery failure',                     'order_failure',             30,    1],
  ];

  const createdTasks = [];
  for (const spec of taskSpecs) {
    createdTasks.push(await createTask(...spec));
  }

  const [
    trackingTask,
    validateOrderTask,
    fraudRiskTask,
    paymentTask,
    reserveInventoryTask,
    createPickingTask,
    packProductsTask,
    autoApprovalTask,
    manualApprovalTask,
    shippingLabelTask,
    dispatchPackageTask,
    trackDeliveryTask,
    completeDeliveryTask,
    send_order_notificationTask,
    refundPaymentTask,
    releaseInventoryTask,
    failValidationTask,
    failFraudTask,
    failPickingTask,
    failPackingTask,
    failApprovalTask,
    failShippingTask,
    failDispatchTask,
    failDeliveryTask,
  ] = createdTasks;

  // ─── 4. Create workflow definition ───────────────────────────────────────
  console.log('\n🔀  Creating shopsphere-order-v2 Workflow...');
  let wfId;
  try {
    const wfRes = await axios.post(
      `${ORCHESTRATOR_URL}/workflows?namespaceId=${nsId}`,
      {
        workflowKey: 'shopsphere-order-v2',
        name: 'ShopSphere Order Lifecycle v2',
        description: 'Full 14-stage order workflow: validate → fraud → payment → inventory → pick → pack → approve → label → dispatch → track → deliver → confirm',
      },
      { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } }
    );
    wfId = wfRes.data.id;
    console.log('✅  Workflow created:', wfId);
  } catch (e) {
    if (e.response && e.response.status === 409) {
      const list = await axios.get(`${ORCHESTRATOR_URL}/workflows?namespaceId=${nsId}&size=200`, { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } });
      const wf = list.data.items.find((w) => w.workflowKey === 'shopsphere-order-v2');
      if (!wf) throw new Error(`Workflow shopsphere-order-v2 not found after 409.`);
      wfId = wf.id;
      console.log('ℹ️   Workflow already exists:', wfId);
    } else throw e;
  }

  // ─── 5. Publish 14-node DAG version ──────────────────────────────────────
  console.log('\n🗺️   Publishing 14-node DAG...');

  // Generate stable node IDs
  const nodeIds = {
    validate:       crypto.randomUUID(),
    fraudRisk:      crypto.randomUUID(),
    payment:        crypto.randomUUID(),
    inventory:      crypto.randomUUID(),
    picking:        crypto.randomUUID(),
    packing:        crypto.randomUUID(),
    autoApproval:   crypto.randomUUID(),
    manualApproval: crypto.randomUUID(),
    shippingLabel:  crypto.randomUUID(),
    dispatch:       crypto.randomUUID(),
    tracking:       crypto.randomUUID(),
    delivery:       crypto.randomUUID(),
    confirm:        crypto.randomUUID(),
    analytics:      crypto.randomUUID(),
  };

  try {
    await axios.post(
      `${ORCHESTRATOR_URL}/workflows/${wfId}/versions`,
      {
        failureStrategy: 'FAIL_FAST',
        nodes: [
          {
            id: nodeIds.validate,
            nodeKey: 'validate_order',
            displayName: 'Validate Order',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 50,  positionY: 200,
            taskDefinition: { id: validateOrderTask.id },
            compensationNodeId: nodeIds.failValidation,
          },
          {
            id: nodeIds.fraudRisk,
            nodeKey: 'fraud_risk_check',
            displayName: 'Fraud & Risk Check',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 250, positionY: 200,
            taskDefinition: { id: fraudRiskTask.id },
            compensationNodeId: nodeIds.failFraud,
          },
          {
            id: nodeIds.payment,
            nodeKey: 'process_payment',
            displayName: 'Process Payment',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 450, positionY: 200,
            taskDefinition: { id: paymentTask.id },
            compensationNodeId: nodeIds.refundPayment,
          },
          {
            id: nodeIds.inventory,
            nodeKey: 'reserve_inventory',
            displayName: 'Reserve Inventory',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 650, positionY: 200,
            taskDefinition: { id: reserveInventoryTask.id },
            compensationNodeId: nodeIds.releaseInventory,
          },
          {
            id: nodeIds.picking,
            nodeKey: 'create_picking_task',
            displayName: 'Create Picking Task',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 850, positionY: 200,
            taskDefinition: { id: createPickingTask.id },
            compensationNodeId: nodeIds.failPicking,
          },
          {
            id: nodeIds.packing,
            nodeKey: 'pack_products',
            displayName: 'Pack Products',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 1050, positionY: 200,
            taskDefinition: { id: packProductsTask.id },
            compensationNodeId: nodeIds.failPacking,
          },
          {
            id: nodeIds.autoApproval,
            nodeKey: 'approval_decision',
            displayName: 'Approval Decision',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 1250, positionY: 200,
            taskDefinition: { id: autoApprovalTask.id },
            compensationNodeId: nodeIds.failApproval,
          },
          {
            id: nodeIds.manualApproval,
            nodeKey: 'manual_packaging_approval',
            displayName: 'Manual Review',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 1250, positionY: 350,
            taskDefinition: { id: manualApprovalTask.id },
            compensationNodeId: nodeIds.failApproval,
          },
          {
            id: nodeIds.shippingLabel,
            nodeKey: 'generate_shipping_label',
            displayName: 'Generate Shipping Label',
            dependencyRule: 'ANY_SUCCESS',
            continueOnFailure: false,
            positionX: 1450, positionY: 200,
            taskDefinition: { id: shippingLabelTask.id },
            compensationNodeId: nodeIds.failShipping,
          },
          {
            id: nodeIds.dispatch,
            nodeKey: 'dispatch_package',
            displayName: 'Dispatch Package',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 1650, positionY: 200,
            taskDefinition: { id: dispatchPackageTask.id },
            compensationNodeId: nodeIds.failDispatch,
          },
          {
            id: nodeIds.tracking,
            nodeKey: 'track_delivery',
            displayName: 'Track Delivery',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 1850, positionY: 200,
            taskDefinition: { id: trackDeliveryTask.id },
            compensationNodeId: nodeIds.failDelivery,
          },
          {
            id: nodeIds.delivery,
            nodeKey: 'complete_delivery',
            displayName: 'Complete Delivery',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: false,
            positionX: 2050, positionY: 200,
            taskDefinition: { id: completeDeliveryTask.id },
          },
          {
            id: nodeIds.confirm,
            nodeKey: 'send_order_notification',
            displayName: 'Send Notification',
            dependencyRule: 'ALL_SUCCESS',
            continueOnFailure: true,
            positionX: 2250, positionY: 100,
            taskDefinition: { id: send_order_notificationTask.id },
          },
          {
            id: nodeIds.analytics,
            nodeKey: 'track_analytics',
            displayName: 'Track Analytics',
            dependencyRule: 'ALL_DONE', // Runs regardless of delivery outcome
            continueOnFailure: true,
            positionX: 2250, positionY: 300,
            taskDefinition: { id: trackingTask.id },
          },
        ],
        edges: [
          // Main success path
          { sourceNode: { id: nodeIds.validate,    nodeKey: 'validate_order'              }, targetNode: { id: nodeIds.fraudRisk,    nodeKey: 'fraud_risk_check'            } },
          { sourceNode: { id: nodeIds.fraudRisk,   nodeKey: 'fraud_risk_check'            }, targetNode: { id: nodeIds.payment,      nodeKey: 'process_payment'             } },
          { sourceNode: { id: nodeIds.payment,     nodeKey: 'process_payment'             }, targetNode: { id: nodeIds.inventory,    nodeKey: 'reserve_inventory'           } },
          { sourceNode: { id: nodeIds.inventory,   nodeKey: 'reserve_inventory'           }, targetNode: { id: nodeIds.picking,      nodeKey: 'create_picking_task'         } },
          { sourceNode: { id: nodeIds.picking,     nodeKey: 'create_picking_task'         }, targetNode: { id: nodeIds.packing,      nodeKey: 'pack_products'               } },
          { sourceNode: { id: nodeIds.packing,     nodeKey: 'pack_products'               }, targetNode: { id: nodeIds.autoApproval, nodeKey: 'approval_decision'           } },
          
          // Approval routing:
          // In a real system with conditional routing, this would depend on the output.
          // For now we map approval_decision -> manual_review -> label_generation (if manual review is hit)
          // Wait, Orchestrator requires static DAG. If approval_decision passes (AUTO_APPROVED), we can skip manual_review if continueOnFailure/dependencyRule supports it.
          // Or we can just connect approval_decision -> generate_shipping_label AND approval_decision -> manual_review.
          // Since the DAG must be static, if approval_decision returns SUCCEEDED (AUTO_APPROVED), it triggers shippingLabel.
          // If it fails (MANUAL_REVIEW_REQUIRED), it could trigger a compensation or we can just have it succeed and pass a payload to trigger manual_review.
          // For simplicity in DAG: approval_decision -> manual_approval -> shippingLabel, but manual_approval only waits if required.
          { sourceNode: { id: nodeIds.autoApproval,   nodeKey: 'approval_decision'            }, targetNode: { id: nodeIds.shippingLabel, nodeKey: 'generate_shipping_label'} },
          { sourceNode: { id: nodeIds.autoApproval,   nodeKey: 'approval_decision'            }, targetNode: { id: nodeIds.manualApproval, nodeKey: 'manual_packaging_approval'} },
          { sourceNode: { id: nodeIds.manualApproval, nodeKey: 'manual_packaging_approval'    }, targetNode: { id: nodeIds.shippingLabel, nodeKey: 'generate_shipping_label'} },
          // Post-label path
          { sourceNode: { id: nodeIds.shippingLabel, nodeKey: 'generate_shipping_label'   }, targetNode: { id: nodeIds.dispatch,     nodeKey: 'dispatch_package'            } },
          { sourceNode: { id: nodeIds.dispatch,    nodeKey: 'dispatch_package'             }, targetNode: { id: nodeIds.tracking,     nodeKey: 'track_delivery'              } },
          { sourceNode: { id: nodeIds.tracking,    nodeKey: 'track_delivery'               }, targetNode: { id: nodeIds.delivery,     nodeKey: 'complete_delivery'           } },
          // Terminal nodes (ALL_DONE on delivery)
          { sourceNode: { id: nodeIds.delivery,    nodeKey: 'complete_delivery'            }, targetNode: { id: nodeIds.confirm,      nodeKey: 'send_order_notification'     } },
          { sourceNode: { id: nodeIds.delivery,    nodeKey: 'complete_delivery'            }, targetNode: { id: nodeIds.analytics,    nodeKey: 'track_analytics'             } },
        ],
      },
      { headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID } }
    );
    console.log('✅  14-node DAG published successfully!');
  } catch (e) {
    const errMsg = e.response ? JSON.stringify(e.response.data) : e.message;
    console.error('❌  Failed to publish workflow version:', errMsg);
    throw e;
  }

  // ─── 6. Save config ────────────────────────────────────────────────────────
  // Read existing config to preserve old checkoutWorkflowId
  const configPath = path.join(__dirname, 'orchestrator-config.json');
  let existingConfig = {};
  try {
    existingConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (e) { /* no existing config */ }

  const newConfig = {
    ...existingConfig,
    namespaceId: nsId,
    tenantId: PLATFORM_TENANT_ID,
    trackingTaskId: trackingTask.id,
    orderWorkflowV2Id: wfId,
    // Keep legacy checkoutWorkflowId if present for existing orders
    checkoutWorkflowId: existingConfig.checkoutWorkflowId || wfId,
  };

  fs.writeFileSync(configPath, JSON.stringify(newConfig, null, 2));
  console.log('\n✅  Configuration saved to orchestrator-config.json');

  console.log('\n🎉  Setup Complete!');
  console.log('   Namespace ID:      ', nsId);
  console.log('   Order Workflow v2: ', wfId);
  console.log('   Tracking Task ID:  ', trackingTask.id);
  console.log('\n   Start the backend:  node server.js');
  console.log('   Start the frontend: npm run dev\n');
}

setup().catch(err => {
  console.error('\n❌  Setup failed:', err.message);
  if (err.response) console.error('   API response:', JSON.stringify(err.response.data, null, 2));
  process.exit(1);
});
