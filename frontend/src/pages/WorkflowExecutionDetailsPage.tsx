import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ReactFlow, Controls, Background, MiniMap, MarkerType, type Node, type Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getWorkflowExecution, getWorkflowGraph, pauseWorkflow, resumeWorkflow, replayWorkflow, cancelWorkflow } from '../api/workflows';
import { useGlobalEventsContext } from '../app/providers/GlobalEventsProvider';
import { ArrowLeft, XCircle, X, Clock, Activity, List, AlertCircle, RotateCcw, Play, PauseCircle, PlayCircle } from 'lucide-react';
import dagre from 'dagre';
import { StatusLight } from '../components/ui/StatusLight';
import { Button } from '@mui/material';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ResourceActionBar } from '../components/ui/ResourceActionBar';
import { RequireRole } from '../components/auth/RequireRole';

const dagreGraph = new dagre.graphlib.Graph();
dagreGraph.setDefaultEdgeLabel(() => ({}));

const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = 'LR') => {
  dagreGraph.setGraph({ rankdir: direction });
  nodes.forEach((node) => dagreGraph.setNode(node.id, { width: 220, height: 90 }));
  edges.forEach((edge) => dagreGraph.setEdge(edge.source, edge.target));
  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = direction === 'LR' ? 'left' as any : 'top' as any;
    node.sourcePosition = direction === 'LR' ? 'right' as any : 'bottom' as any;
    node.position = { x: nodeWithPosition.x - 110, y: nodeWithPosition.y - 45 };
    return node;
  });

  return { nodes, edges };
};

export function WorkflowExecutionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  useGlobalEventsContext(); // re-render on SSE events

  const [selectedNode, setSelectedNode] = useState<any | null>(null);
  const [viewMode, setViewMode] = useState<'graph' | 'timeline' | 'failures'>('graph');
  const [confirmAction, setConfirmAction] = useState<'PAUSE' | 'RESUME' | 'CANCEL' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleConfirmAction = async () => {
    if (!execution) return;
    setIsProcessing(true);
    try {
      if (confirmAction === 'PAUSE') await pauseWorkflow(execution.id);
      if (confirmAction === 'RESUME') await resumeWorkflow(execution.id);
      if (confirmAction === 'CANCEL') await cancelWorkflow(execution.id);
      window.location.reload();
    } catch (e) {
      console.error(e);
      setConfirmAction(null);
      setIsProcessing(false);
    }
  };

  const { data: execution, isLoading: execLoading, isError: execError } = useQuery({
    queryKey: ['workflow-execution', id],
    queryFn: () => getWorkflowExecution(id!),
    enabled: !!id,
    retry: false,
  });

  const { data: graphData, isError: graphError, error: graphErrorObj } = useQuery({
    queryKey: ['workflow-graph', id],
    queryFn: () => getWorkflowGraph(id!),
    enabled: !!id,
    retry: false,
  });

  const isGraphUnavailable = graphError && (graphErrorObj as any)?.response?.status === 404;

  const { nodes: layoutedNodes, edges: layoutedEdges } = useMemo(() => {
    if (!graphData || !graphData.nodes || !graphData.edges) return { nodes: [], edges: [] };

    const initialNodes: Node[] = graphData.nodes.map((n: any) => {
      let bg = 'var(--bg-secondary)';
      let border = 'var(--border-subtle)';
      let statusColor = 'var(--status-amber)';
      
      if (n.status === 'SUCCEEDED') { border = 'var(--status-green)'; statusColor = 'var(--status-green)'; }
      if (n.status === 'FAILED') { border = 'var(--status-red)'; statusColor = 'var(--status-red)'; }
      if (n.status === 'RUNNING') { border = 'var(--status-blue)'; statusColor = 'var(--status-blue)'; }

      return {
        id: n.id,
        data: { 
          label: (
            <div style={{ padding: '8px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'white', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: statusColor, boxShadow: n.status === 'RUNNING' ? `0 0 8px ${statusColor}` : 'none' }}></div>
                {n.node?.nodeKey || n.id.substring(0,8)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', fontFamily: 'monospace' }}>
                {n.status}
              </div>
              {n.taskExecutionId && (
                <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)' }}>
                  Task: {n.taskExecutionId.substring(0,8)}
                </div>
              )}
              {n.workerId && (
                <div style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)' }}>
                  Worker: {n.workerId.substring(0,8)}
                </div>
              )}
            </div>
          ),
          rawNode: n
        },
        position: { x: 0, y: 0 },
        style: {
          background: bg,
          border: `1px solid ${border}`,
          borderRadius: '4px',
          color: '#fff',
          width: 220,
        }
      };
    });

    const initialEdges: Edge[] = graphData.edges.map((e: any) => {
      const sourceNode = graphData.nodes.find((n: any) => n.node?.id === e.sourceNodeId);
      const targetNode = graphData.nodes.find((n: any) => n.node?.id === e.targetNodeId);
      if (!sourceNode || !targetNode) return null;

      const isRunning = sourceNode.status === 'RUNNING' || targetNode.status === 'RUNNING';
      const isFailed = sourceNode.status === 'FAILED';

      return {
        id: e.id,
        source: sourceNode.id,
        target: targetNode.id,
        animated: isRunning,
        markerEnd: { type: MarkerType.ArrowClosed, color: isFailed ? 'var(--status-red)' : 'var(--accent-primary)' },
        style: { stroke: isFailed ? 'var(--status-red)' : 'var(--accent-primary)', strokeWidth: isRunning ? 2 : 1 }
      };
    }).filter(Boolean) as Edge[];

    return getLayoutedElements(initialNodes, initialEdges, 'LR');
  }, [graphData]);

  const onNodeClick = (_: any, node: Node) => {
    setSelectedNode(node.data.rawNode);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCEEDED': return 'green';
      case 'FAILED': return 'red';
      case 'RUNNING': return 'blue';
      default: return 'amber';
    }
  };

  if (execLoading) return <div>Loading execution...</div>;
  if (execError || !execution) return <div style={{ color: 'var(--status-red)' }}>Failed to load workflow execution {id}.</div>;

  return (
    <div className="flex-col h-full gap-4 relative">
      <div className="flex-row items-center gap-4">
        <button 
          onClick={() => navigate('/orchestration/workflows')}
          style={{ background: 'transparent', border: '1px solid var(--border-subtle)', color: 'white', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>Workflow Execution: {id?.substring(0,8)}</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '4px', borderRadius: '8px' }}>
          <button onClick={() => setViewMode('graph')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: viewMode === 'graph' ? 'var(--accent-primary)' : 'transparent', color: viewMode === 'graph' ? 'black' : 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}>
            <Activity size={16} /> Graph
          </button>
          <button onClick={() => setViewMode('timeline')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: viewMode === 'timeline' ? 'var(--accent-primary)' : 'transparent', color: viewMode === 'timeline' ? 'black' : 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}>
            <List size={16} /> Timeline
          </button>
          <button onClick={() => setViewMode('failures')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: viewMode === 'failures' ? 'var(--status-red)' : 'transparent', color: viewMode === 'failures' ? 'white' : 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}>
            <AlertCircle size={16} /> Failures
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
        <div className="glass-panel flex-col gap-4" style={{ padding: '24px' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>Status</div>
            <div className="flex-row items-center gap-2" style={{ fontWeight: 600 }}>
              <StatusLight status={getStatusColor(execution.status)} pulse={execution.status === 'RUNNING'} />
              {execution.status}
            </div>
            
            <div style={{ marginTop: '16px' }}>
              <ResourceActionBar>
                <RequireRole roles={['ADMIN', 'OPERATOR']}>
                  {execution.status === 'RUNNING' && (
                    <Button size="small" variant="outlined" color="warning" startIcon={<PauseCircle size={14} />} onClick={() => setConfirmAction('PAUSE')}>
                      Pause
                    </Button>
                  )}
                  {execution.status === 'PAUSED' && (
                    <Button size="small" variant="outlined" color="success" startIcon={<PlayCircle size={14} />} onClick={() => setConfirmAction('RESUME')}>
                      Resume
                    </Button>
                  )}
                  {(execution.status === 'RUNNING' || execution.status === 'PAUSED') && (
                    <Button size="small" variant="outlined" color="error" startIcon={<XCircle size={14} />} onClick={() => setConfirmAction('CANCEL')}>
                      Cancel
                    </Button>
                  )}
                  {(execution.status === 'FAILED' || execution.status === 'CANCELLED' || execution.status === 'TIMED_OUT') && (
                    <Button size="small" variant="outlined" color="primary" startIcon={<RotateCcw size={14} />} onClick={() => replayWorkflow(execution.id).then((res) => navigate(`/orchestration/workflows/${res.executionId}`))}>
                      Replay
                    </Button>
                  )}
                </RequireRole>
              </ResourceActionBar>
            </div>
          </div>
          
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>Business Reference</div>
            <div style={{ fontWeight: 600 }}>{execution.businessReference || 'N/A'}</div>
          </div>

          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>Started At</div>
            <div>{execution.startedAt ? new Date(execution.startedAt as string).toLocaleString() : '-'}</div>
          </div>
        </div>

        <div className="glass-panel flex-col" style={{ padding: '24px' }}>
          <div style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px' }}>Execution Context</div>
          <pre style={{ margin: 0, padding: '16px', background: 'rgba(0,0,0,0.3)', borderRadius: '4px', color: 'var(--color-text-secondary)', fontSize: '0.8rem', overflowX: 'auto' }}>
            {JSON.stringify(execution, null, 2)}
          </pre>
        </div>
      </div>

      <div className="glass-panel" style={{ flex: 1, minHeight: '500px', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {viewMode === 'graph' && (
          isGraphUnavailable ? (
            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
              <XCircle size={48} color="rgba(255,255,255,0.2)" style={{ marginBottom: 16 }} />
              <div style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-text-secondary)' }}>Graph Endpoint Unavailable</div>
            </div>
          ) : (
            <ReactFlow
              nodes={layoutedNodes}
              edges={layoutedEdges}
              onNodeClick={onNodeClick}
              fitView
              colorMode="dark"
            >
              <Background gap={12} size={1} color="rgba(255,255,255,0.05)" />
              <Controls style={{ background: 'var(--bg-secondary)', fill: 'white' }} />
              <MiniMap style={{ background: 'var(--bg-secondary)' }} maskColor="rgba(0,0,0,0.5)" />
            </ReactFlow>
          )
        )}

        {viewMode === 'timeline' && (
          <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
            {!graphData?.nodes?.length ? (
              <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', marginTop: '40px' }}>No timeline data available</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative' }}>
                <div style={{ position: 'absolute', left: '16px', top: '24px', bottom: '24px', width: '2px', background: 'rgba(255,255,255,0.1)' }} />
                {[...graphData.nodes].sort((a: any, b: any) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()).map((node: any, idx: number) => (
                  <div key={node.id} style={{ display: 'flex', gap: '24px', position: 'relative', zIndex: 1 }}>
                    <div style={{ 
                      width: '34px', height: '34px', borderRadius: '50%', 
                      background: 'var(--bg-secondary)', border: `2px solid ${getStatusColor(node.status)}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <Clock size={16} color={getStatusColor(node.status)} />
                    </div>
                    <div className="glass-panel" style={{ flex: 1, padding: '16px', cursor: 'pointer', borderColor: selectedNode?.id === node.id ? 'var(--accent-primary)' : undefined }} onClick={() => setSelectedNode(node)}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{node.node?.nodeKey || node.id.substring(0,8)}</div>
                        <div className="flex-row gap-2 items-center">
                          <StatusLight status={getStatusColor(node.status)} />
                          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{node.status}</span>
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                        <div><strong>Created:</strong> {node.createdAt ? new Date(node.createdAt).toLocaleString() : 'Unknown'}</div>
                        <div><strong>Started:</strong> {node.startedAt ? new Date(node.startedAt).toLocaleString() : '-'}</div>
                        <div><strong>Completed:</strong> {node.completedAt ? new Date(node.completedAt).toLocaleString() : '-'}</div>
                        {node.workerId && <div><strong>Worker:</strong> {node.workerId.substring(0,8)}</div>}
                      </div>
                      {node.context?.failureMessage && (
                        <div style={{ marginTop: '12px', padding: '8px', background: 'rgba(255,0,0,0.1)', color: 'var(--status-red)', borderRadius: '4px', fontSize: '0.8rem' }}>
                          {node.context.failureMessage}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {viewMode === 'failures' && (
          <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
            {graphData?.nodes?.filter((n: any) => n.status === 'FAILED' || n.status === 'TIMED_OUT' || n.status === 'LOST').length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--status-green)', marginTop: '40px', fontWeight: 600, fontSize: '1.2rem' }}>No Failures Detected</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {graphData?.nodes?.filter((n: any) => n.status === 'FAILED' || n.status === 'TIMED_OUT' || n.status === 'LOST').map((node: any) => (
                  <div key={node.id} className="glass-panel" style={{ padding: '20px', borderLeft: '4px solid var(--status-red)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '1.2rem' }}>{node.node?.nodeKey || node.id.substring(0,8)}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                          Task Execution: {node.taskExecutionId || 'None'}
                        </div>
                      </div>
                      <div className="flex-row gap-2 items-center">
                        <StatusLight status="red" />
                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--status-red)' }}>{node.status}</span>
                      </div>
                    </div>
                    
                    <div style={{ background: 'rgba(255,0,0,0.1)', padding: '12px', borderRadius: '4px', border: '1px solid rgba(255,0,0,0.2)', marginBottom: '16px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--status-red)', marginBottom: '4px', fontSize: '0.9rem' }}>Failure Details</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap' }}>
                        {node.context?.failureMessage || 'No specific failure message recorded.'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                      <button 
                        onClick={() => navigate(`/orchestration/tasks/${node.taskExecutionId}`)}
                        style={{ padding: '6px 16px', background: 'var(--accent-primary)', color: 'black', fontWeight: 600, border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                        disabled={!node.taskExecutionId}
                      >
                        Inspect Task
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side Drawer for Node Details */}
      {selectedNode && (
        <div style={{
          position: 'absolute', top: 0, right: 0, bottom: 0, width: '400px',
          background: 'var(--bg-secondary)',
          borderLeft: '1px solid var(--border-subtle)',
          display: 'flex', flexDirection: 'column',
          boxShadow: '-4px 0 24px rgba(0,0,0,0.5)',
          zIndex: 10
        }}>
          <div className="flex-row justify-between items-center" style={{ padding: '20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>Node Details</div>
            <X size={20} style={{ cursor: 'pointer', color: 'var(--color-text-muted)' }} onClick={() => setSelectedNode(null)} />
          </div>
          
          <div className="flex-col gap-4" style={{ padding: '20px', overflowY: 'auto' }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Node Key</div>
              <div style={{ fontWeight: 600 }}>{selectedNode.node?.nodeKey || 'Unknown'}</div>
            </div>
            
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Status</div>
              <div className="flex-row items-center gap-2" style={{ fontWeight: 600 }}>
                <StatusLight status={getStatusColor(selectedNode.status)} />
                {selectedNode.status}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Context</div>
              <pre style={{ margin: 0, padding: '12px', background: 'rgba(0,0,0,0.3)', borderRadius: '4px', color: 'var(--color-text-secondary)', fontSize: '0.75rem', overflowX: 'auto' }}>
                {JSON.stringify(selectedNode.context, null, 2)}
              </pre>
            </div>

            {selectedNode.taskExecutionId && (
              <button 
                onClick={() => navigate(`/orchestration/tasks/${selectedNode.taskExecutionId}`)}
                style={{
                  background: 'var(--accent-primary)',
                  color: 'black',
                  fontWeight: 600,
                  padding: '10px',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  marginTop: '16px'
                }}
              >
                View Task Execution
              </button>
            )}
          </div>
        </div>
      )}
      
      <ConfirmDialog
        open={confirmAction !== null}
        title={`${confirmAction === 'CANCEL' ? 'Cancel' : confirmAction === 'PAUSE' ? 'Pause' : 'Resume'} Workflow?`}
        content={`Are you sure you want to ${confirmAction?.toLowerCase()} this workflow execution?`}
        confirmText={`Yes, ${confirmAction === 'CANCEL' ? 'Cancel' : confirmAction === 'PAUSE' ? 'Pause' : 'Resume'}`}
        isProcessing={isProcessing}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
        destructive={confirmAction === 'CANCEL'}
      />
    </div>
  );
}
