import React, { useMemo } from 'react';
import { ReactFlow, MiniMap, Controls, Background, BackgroundVariant, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Server } from 'lucide-react';
import { useGlobalEventsContext } from '../app/providers/GlobalEventsProvider';
import { useDependencyMap, useInfrastructureHealth, useQueueMetrics, useWorkerList } from '../api/hooks/useObservability';

export function InfrastructurePage() {
  useGlobalEventsContext();
  const { data: depMap } = useDependencyMap();
  const { data: infraHealth } = useInfrastructureHealth();
  const { data: queues } = useQueueMetrics();
  const { data: workersPage } = useWorkerList();

  const workerCount = workersPage?.items?.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(w.status)).length || 0;

  const { nodes, edges } = useMemo(() => {
    const depNodes = depMap?.nodes || [
      { id: 'shopsphere', label: 'ShopSphere UI', type: 'frontend', status: 'HEALTHY' },
      { id: 'backend', label: 'ShopSphere Backend', type: 'api', status: 'HEALTHY' },
      { id: 'control-plane', label: 'Control Plane', type: 'service', status: infraHealth?.['control-plane']?.status === 'UP' ? 'HEALTHY' : 'UNKNOWN' },
      { id: 'postgresql', label: 'PostgreSQL', type: 'database', status: infraHealth?.postgresql?.status === 'UP' ? 'HEALTHY' : 'UNKNOWN' },
      { id: 'redis', label: 'Redis Bus', type: 'cache', status: infraHealth?.redis?.status === 'UP' ? 'HEALTHY' : 'UNKNOWN' },
      { id: 'rabbitmq', label: 'RabbitMQ', type: 'queue', status: 'HEALTHY' },
      { id: 'workers', label: `Worker Fleet (${workerCount} online)`, type: 'compute', status: workerCount > 0 ? 'HEALTHY' : 'DEGRADED' },
    ];

    const flowNodes = depNodes.map((n, idx) => ({
      id: n.id,
      type: 'default',
      position: { x: 80 + (idx % 4) * 260, y: 80 + Math.floor(idx / 4) * 180 },
      data: { label: `${n.label} (${n.status})` },
      style: {
        background: 'var(--bg-secondary)',
        color: 'white',
        border: n.status === 'HEALTHY' ? '1px solid var(--status-green)' : n.status === 'DEGRADED' ? '1px solid var(--status-amber)' : '1px solid var(--border-subtle)',
      },
    }));

    const depEdges = depMap?.edges || [
      { source: 'shopsphere', target: 'backend', label: 'HTTP/SSE' },
      { source: 'backend', target: 'control-plane', label: 'REST' },
      { source: 'control-plane', target: 'postgresql', label: 'JDBC' },
      { source: 'control-plane', target: 'rabbitmq', label: 'AMQP' },
      { source: 'control-plane', target: 'redis', label: 'Pub/Sub' },
      { source: 'rabbitmq', target: 'workers', label: 'Tasks' },
    ];

    const flowEdges = depEdges.map((e, idx) => ({
      id: `edge-${idx}`,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed },
    }));

    return { nodes: flowNodes, edges: flowEdges };
  }, [depMap, infraHealth, workerCount]);

  return (
    <div className="flex-col h-full gap-4">
      <div className="flex-row items-center gap-2" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
        <Server size={24} color="var(--accent-primary)" />
        Service Topology
      </div>

      <div className="glass-panel" style={{ height: '500px', width: '100%', position: 'relative' }}>
        <ReactFlow nodes={nodes} edges={edges} fitView colorMode="dark">
          <Background variant={BackgroundVariant.Dots} gap={12} size={1} color="rgba(255,255,255,0.1)" />
          <Controls style={{ backgroundColor: 'var(--bg-secondary)', fill: 'white' }} />
          <MiniMap style={{ backgroundColor: 'var(--bg-secondary)' }} nodeColor="var(--accent-primary)" maskColor="rgba(0,0,0,0.5)" />
        </ReactFlow>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px' }}>
        <div className="glass-panel" style={{ padding: '16px' }}>
          <div style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px', color: 'white' }}>Live Infrastructure Health</div>
          <div className="space-y-3">
            {[
              { label: 'Control Plane (Spring Boot)', status: infraHealth?.['control-plane']?.status || 'UNKNOWN' },
              { label: 'PostgreSQL Primary', status: infraHealth?.postgresql?.status || 'UNKNOWN' },
              { label: 'Redis Cache / Event Bus', status: infraHealth?.redis?.status || 'UNKNOWN' },
              { label: `Worker Fleet (${workerCount} Online)`, status: workerCount > 0 ? 'UP' : 'DOWN' },
            ].map(item => (
              <div key={item.label} className="flex justify-between items-center bg-slate-800/50 p-3 rounded">
                <span className="text-slate-300">{item.label}</span>
                <span className={`px-2 py-1 text-xs rounded border ${item.status === 'UP' ? 'bg-green-900/50 text-green-400 border-green-800' : 'bg-amber-900/50 text-amber-400 border-amber-800'}`}>
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px' }}>
          <div style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '16px', color: 'white' }}>Live RabbitMQ Queue Depth</div>
          <div className="space-y-3 max-h-[260px] overflow-y-auto">
            {!queues || queues.length === 0 ? (
              <div className="text-slate-400 text-sm">No active queues reported.</div>
            ) : (
              queues.slice(0, 8).map((q: any) => (
                <div key={q.queueName || q.name} className="flex justify-between items-center bg-slate-800/50 p-3 rounded border-l-2 border-blue-500">
                  <span className="text-slate-300 font-mono text-sm">{q.queueName || q.name}</span>
                  <div className="flex gap-3 text-xs font-mono">
                    <span className="text-slate-400">{q.consumerCount ?? 0} consumers</span>
                    <span className="font-bold text-white">{q.readyMessageCount ?? q.messages ?? 0} queued</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
