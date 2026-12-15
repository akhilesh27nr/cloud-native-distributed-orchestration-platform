import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { getOrCreateShopSessionId } from '../utils/session';
import { trackAnalytics } from '../utils/analytics';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
const POLL_INTERVAL_MS = 4000;
const SSE_RECONNECT_DELAY_MS = 3000;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type NodeStatus =
  | 'BLOCKED' | 'PENDING' | 'READY' | 'QUEUED'
  | 'CLAIMED' | 'RUNNING' | 'RETRY_WAIT'
  | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'LOST' | 'SKIPPED';

type WorkflowStatus = 'CREATED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'UNKNOWN';

interface WorkflowNode {
  nodeKey?: string;
  displayName?: string;
  status: NodeStatus;
  attemptCount?: number;
  errorMessage?: string;
  workflowNode?: { nodeKey: string; displayName: string };
  latestTaskExecution?: { startedAt?: string; finishedAt?: string };
}

interface WorkflowGraph {
  execution?: { status: WorkflowStatus; createdAt?: string; completedAt?: string };
  nodes: WorkflowNode[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function isTerminalWorkflowStatus(status: string): boolean {
  return ['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(status);
}

const NODE_STEP_LABELS: Record<string, string> = {
  'process_payment':   'Process Payment',
  'update_inventory':  'Update Inventory',
  'send_order_email':  'Confirmation Email',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const OrderSuccess: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const locationState = (location.state as any) || {};

  const [workflowExecutionId, setWorkflowExecutionId] = useState<string | null>(
    locationState.workflowExecutionId || null
  );
  const [graph, setGraph] = useState<WorkflowGraph | null>(null);
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatus>('UNKNOWN');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sseRef = useRef<EventSource | null>(null);
  const pollRef = useRef<number | null>(null);

  const sessionId = getOrCreateShopSessionId();

  // -----------------------------------------------------------------------
  // Fetch the workflow graph snapshot
  // -----------------------------------------------------------------------
  const fetchGraph = useCallback(async (execId: string) => {
    try {
      const resp = await fetch(`${BACKEND_URL}/api/v1/orchestrator/workflow-executions/${execId}/graph`, {
        headers: { 'X-Session-ID': sessionId }
      });
      if (!resp.ok) throw new Error(`Graph fetch failed: ${resp.status}`);
      const data = await resp.json();
      setGraph(data);
      if (data.execution?.status) {
        setWorkflowStatus(data.execution.status);
      }
    } catch (e: any) {
      console.warn('[OrderSuccess] Graph fetch error:', e.message);
    }
  }, [sessionId]);

  // -----------------------------------------------------------------------
  // Poll fallback
  // -----------------------------------------------------------------------
  const startPolling = useCallback((execId: string) => {
    if (pollRef.current) return;
    pollRef.current = window.setInterval(async () => {
      await fetchGraph(execId);
      // Also refresh order status
      try {
        const resp = await fetch(`${BACKEND_URL}/api/v1/orders/${orderId}`, {
          headers: { 'X-Session-ID': sessionId }
        });
        if (resp.ok) {
          const order = await resp.json();
          if (order.workflowStatus) setWorkflowStatus(order.workflowStatus);
        }
      } catch (_) {}
    }, POLL_INTERVAL_MS);
  }, [fetchGraph, orderId, sessionId]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  // -----------------------------------------------------------------------
  // SSE connection
  // -----------------------------------------------------------------------
  const connectSSE = useCallback((execId: string) => {
    if (sseRef.current) {
      sseRef.current.close();
    }

    const sseUrl = `${BACKEND_URL}/api/v1/orchestrator/workflow-executions/${execId}/events`;
    const sse = new EventSource(sseUrl);
    sseRef.current = sse;

    sse.addEventListener('connected', () => {
      console.log('[SSE] Connected for workflow', execId);
      stopPolling();
    });

    const handleStatusEvent = () => {
      // Refetch the full graph on any status change for accurate state
      fetchGraph(execId);
    };

    sse.onmessage = handleStatusEvent;
    sse.addEventListener('task-status-updated', handleStatusEvent);
    sse.addEventListener('TASK_STATUS_UPDATED', handleStatusEvent);
    sse.addEventListener('workflow-status-updated', handleStatusEvent);
    sse.addEventListener('WORKFLOW_STATUS_UPDATED', handleStatusEvent);
    sse.addEventListener('workflow-node-updated', handleStatusEvent);
    sse.addEventListener('execution-update', handleStatusEvent);
    sse.addEventListener('workflow-completed', () => {
      fetchGraph(execId);
      setWorkflowStatus('SUCCEEDED');
      sse.close();
      stopPolling();
    });
    sse.addEventListener('WORKFLOW_SUCCEEDED', () => {
      fetchGraph(execId);
      setWorkflowStatus('SUCCEEDED');
      sse.close();
      stopPolling();
    });
    sse.addEventListener('workflow-failed', () => {
      fetchGraph(execId);
      setWorkflowStatus('FAILED');
      sse.close();
      stopPolling();
    });
    sse.addEventListener('WORKFLOW_FAILED', () => {
      fetchGraph(execId);
      setWorkflowStatus('FAILED');
      sse.close();
      stopPolling();
    });
    sse.addEventListener('heartbeat', () => {
      // Connection alive — no action needed
    });

    sse.onerror = () => {
      console.warn('[SSE] Connection lost. Starting poll fallback and scheduling reconnect.');
      sse.close();
      sseRef.current = null;
      startPolling(execId);
      // Attempt reconnect after delay
      setTimeout(() => {
        if (!isTerminalWorkflowStatus(workflowStatus)) {
          connectSSE(execId);
        }
      }, SSE_RECONNECT_DELAY_MS);
    };
  }, [fetchGraph, startPolling, stopPolling, workflowStatus]);

  // -----------------------------------------------------------------------
  // Mount: fetch order then connect to SSE
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!orderId) return;

    const init = async () => {
      setLoading(true);
      try {
        // Always fetch order from backend (survives page refresh)
        const resp = await fetch(`${BACKEND_URL}/api/v1/orders/${orderId}`, {
          headers: { 'X-Session-ID': sessionId }
        });
        if (!resp.ok) throw new Error('Order not found or access denied.');
        const order = await resp.json();
        const execId = order.workflowExecutionId;
        setWorkflowExecutionId(execId);
        if (order.workflowStatus) setWorkflowStatus(order.workflowStatus);

        if (execId) {
          // Fetch initial graph snapshot
          await fetchGraph(execId);
          // Connect SSE for live updates (falls back to polling if unavailable)
          connectSSE(execId);
        }
      } catch (e: any) {
        setError(e.message || 'Failed to load order details.');
      } finally {
        setLoading(false);
      }
    };

    init();

    return () => {
      sseRef.current?.close();
      stopPolling();
    };
  }, [orderId]);

  // Stop SSE and polling when terminal state reached
  useEffect(() => {
    if (isTerminalWorkflowStatus(workflowStatus)) {
      stopPolling();
      if (workflowStatus === 'SUCCEEDED') trackAnalytics('ORDER_COMPLETED', 'ORDER', orderId);
      if (workflowStatus === 'FAILED') trackAnalytics('ORDER_FAILED', 'ORDER', orderId);
      if (workflowExecutionId) {
        // Fetch one final graph to show complete state
        fetchGraph(workflowExecutionId);
      }
    }
  }, [workflowStatus]);

  const getTerminalMessage = () => {
    if (workflowStatus === 'SUCCEEDED') return null; // Handled in header
    if (workflowStatus === 'FAILED') {
      const failedNode = graph?.nodes?.find(n => n.status === 'FAILED');
      const nodeLabel = failedNode
        ? NODE_STEP_LABELS[failedNode.workflowNode?.nodeKey || ''] || failedNode.workflowNode?.displayName
        : null;
      if (nodeLabel === 'Process Payment') {
        return 'Payment was not approved. No charge has been made. Please try again or use a different payment method.';
      } else if (nodeLabel === 'Update Inventory') {
        return 'We could not reserve the items in your order (out of stock). Your payment has not been charged.';
      } else if (nodeLabel) {
        return `A problem occurred during "${nodeLabel}". Our team has been notified.`;
      }
      return 'An unexpected issue occurred while processing your order. You have not been charged.';
    }
    return null;
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <h2 style={{ color: '#64748b' }}>Loading your order...</h2>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container" style={{ padding: '60px 20px', maxWidth: '600px', textAlign: 'center' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
        <h2>Unable to load order</h2>
        <p style={{ color: '#64748b' }}>{error}</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', padding: '40px 20px' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>

        {/* Header */}
        <div style={{
          background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px',
          padding: '40px', textAlign: 'center', marginBottom: '24px'
        }}>
          {workflowStatus === 'SUCCEEDED' ? (
            <>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>🎉</div>
              <h1 style={{ color: '#fff', fontSize: '28px', marginBottom: '8px' }}>Order placed successfully!</h1>
              <p style={{ color: '#94a3b8' }}>Your payment is confirmed and your order is on its way.</p>
            </>
          ) : workflowStatus === 'FAILED' ? (
            <>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>❌</div>
              <h1 style={{ color: '#fff', fontSize: '28px', marginBottom: '8px' }}>We could not complete your order.</h1>
              <p style={{ color: '#fca5a5' }}>{getTerminalMessage()}</p>
            </>
          ) : (
            <>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>📦</div>
              <h1 style={{ color: '#fff', fontSize: '28px', marginBottom: '8px' }}>Your order has been received!</h1>
              <p style={{ color: '#94a3b8' }}>We are confirming your payment and preparing your order.</p>
            </>
          )}

          <div style={{ marginTop: '20px', padding: '12px 20px', background: 'rgba(255,255,255,0.08)', borderRadius: '8px', display: 'inline-block' }}>
            <span style={{ color: '#64748b', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>Order ID</span>
            <div style={{ color: '#38bdf8', fontFamily: 'monospace', fontSize: '14px', marginTop: '4px' }}>{orderId}</div>
          </div>

          <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Link
              to="/account"
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                background: 'rgba(56,189,248,0.16)',
                border: '1px solid rgba(56,189,248,0.35)',
                color: '#38bdf8',
                fontWeight: 600,
                textDecoration: 'none',
                fontSize: '14px'
              }}
            >
              View My Orders
            </Link>
            <Link
              to="/"
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                background: '#f59e0b',
                color: '#0f172a',
                fontWeight: 600,
                textDecoration: 'none',
                fontSize: '14px'
              }}
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;
