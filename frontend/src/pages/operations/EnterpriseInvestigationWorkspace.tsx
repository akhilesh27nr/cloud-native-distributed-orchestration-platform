import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Loader, ShieldAlert, Activity, Users, Box, Truck, FileCode2, Network, ArrowRight, Package, Settings, CreditCard, ShoppingCart } from 'lucide-react';
import { 
  fetchOrderInvestigation, fetchOrderTimeline, fetchOrderWorkflow,
  fetchAllOrders, fetchAllPackages, fetchAllDeliveries, fetchCustomerSession
} from '../../api/commerce';

// Helper component for the horizontal graph nodes
function GraphNode({ title, icon, data, highlight, statusColor, onClick, selected }: { title: string, icon: React.ReactNode, data: any, highlight?: boolean, statusColor?: string, onClick?: () => void, selected?: boolean }) {
  if (!data) return null;

  return (
    <div 
      onClick={onClick}
      className={`p-3 rounded-lg border cursor-pointer transition-all ${selected ? 'ring-2 ring-cyan-500 bg-slate-800' : 'bg-slate-900/50 hover:bg-slate-800/80'} ${highlight ? 'border-rose-500/50' : 'border-slate-700/50'}`}
      style={{ borderColor: statusColor }}
    >
      <div className="flex items-center gap-3 mb-2 border-b border-slate-700/50 pb-2">
        <div className={highlight ? 'text-rose-400' : ''} style={{ color: !highlight && statusColor ? statusColor : undefined }}>
          {icon}
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-200">{title}</p>
        </div>
      </div>
      <div className="space-y-1">
        {Object.entries(data).map(([k, v]) => (
          <div key={k} className="flex justify-between text-[11px]">
            <span className="text-slate-500">{k}:</span>
            <span className="text-slate-300 font-mono font-medium max-w-[120px] truncate" title={String(v)}>{String(v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EnterpriseInvestigationWorkspace() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawId = searchParams.get('id');
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState(rawId || '');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // Search resolution queries
  const { data: ordersData } = useQuery({ queryKey: ['orders-all'], queryFn: () => fetchAllOrders(), enabled: searchInput.length > 5 && !activeOrderId });
  const { data: deliveriesData } = useQuery({ queryKey: ['deliveries-all'], queryFn: () => fetchAllDeliveries(), enabled: searchInput.startsWith('TRK-') && !activeOrderId });
  const { data: packagesData } = useQuery({ queryKey: ['packages-all'], queryFn: () => fetchAllPackages(), enabled: searchInput.startsWith('PKG-') && !activeOrderId });

  // Resolve ID
  useEffect(() => {
    if (!rawId) return;
    let resolved = null;
    if (rawId.startsWith('ORD-') || (rawId.length > 10 && !rawId.startsWith('TRK-') && !rawId.startsWith('PKG-'))) {
      resolved = rawId;
    } else if (rawId.startsWith('TRK-') && deliveriesData?.items) {
      const d = deliveriesData.items.find((x: any) => x.trackingId === rawId);
      if (d) resolved = d.orderId;
    } else if (rawId.startsWith('PKG-') && packagesData?.items) {
      const p = packagesData.items.find((x: any) => x.packageId === rawId);
      if (p) resolved = p.orderId;
    } else if (ordersData?.items) {
      const o = ordersData.items.find((x: any) => x.sessionId === rawId || x.customerId === rawId || x.workflowExecutionId === rawId);
      if (o) resolved = o.orderId;
    }

    if (resolved && resolved !== activeOrderId) {
      setActiveOrderId(resolved);
    }
  }, [rawId, deliveriesData, packagesData, ordersData, activeOrderId]);

  const handleSearch = () => {
    if (searchInput) {
      setSearchParams({ id: searchInput });
      setActiveOrderId(null); // Reset to re-resolve
      setSelectedNode(null);
    }
  };

  // Main Data Queries
  const { data: order, isLoading: orderLoading } = useQuery({
    queryKey: ['investigation-order', activeOrderId],
    queryFn: () => fetchOrderInvestigation(activeOrderId!),
    enabled: !!activeOrderId,
    refetchInterval: 5000
  });

  const { data: timelineData } = useQuery({
    queryKey: ['investigation-timeline', activeOrderId],
    queryFn: () => fetchOrderTimeline(activeOrderId!),
    enabled: !!activeOrderId,
    refetchInterval: 5000
  });

  const { data: workflowData } = useQuery({
    queryKey: ['investigation-workflow', activeOrderId],
    queryFn: () => fetchOrderWorkflow(activeOrderId!),
    enabled: !!activeOrderId,
    refetchInterval: 5000
  });

  const { data: session } = useQuery({
    queryKey: ['investigation-session', order?.sessionId],
    queryFn: () => fetchCustomerSession(order!.sessionId),
    enabled: !!order?.sessionId
  });

  // Since we don't have dedicated endpoints to fetch package by orderId yet in commerce.ts,
  // we rely on the full lists or we can assume fetchAllPackages returns all for the tenant.
  const { data: allPkgs } = useQuery({ queryKey: ['packages-all-poll'], queryFn: () => fetchAllPackages(), enabled: !!activeOrderId, refetchInterval: 10000 });
  const { data: allDlvs } = useQuery({ queryKey: ['deliveries-all-poll'], queryFn: () => fetchAllDeliveries(), enabled: !!activeOrderId, refetchInterval: 10000 });

  const relatedPackage = allPkgs?.items?.find((p: any) => p.orderId === activeOrderId);
  const relatedDelivery = allDlvs?.items?.find((d: any) => d.orderId === activeOrderId);

  // Unified Timeline Construction
  const unifiedTimeline = useMemo(() => {
    if (!activeOrderId) return [];
    let events: any[] = [];
    
    // Order timeline events
    if (timelineData?.timeline) {
      events = [...events, ...timelineData.timeline.map((e: any) => ({
        id: e.id || Math.random().toString(),
        timestamp: new Date(e.at).getTime(),
        displayTime: new Date(e.at).toLocaleTimeString(),
        title: e.type === 'STATUS_TRANSITION' ? `Status: ${e.stage.replace(/_/g, ' ')}` : e.stage,
        description: e.reason || (e.previousStage ? `Moved from ${e.previousStage}` : ''),
        source: e.source || 'ORDER_SYS',
        color: e.stage?.includes('FAIL') ? 'bg-rose-400' : 'bg-blue-400',
        raw: e
      }))];
    }

    // Workflow tasks
    if (workflowData?.taskExecutions) {
      events = [...events, ...workflowData.taskExecutions.map((t: any) => ({
        id: t.taskExecutionId,
        timestamp: new Date(t.startedAt || t.scheduledAt).getTime(),
        displayTime: new Date(t.startedAt || t.scheduledAt).toLocaleTimeString(),
        title: `Task: ${t.taskName}`,
        description: `Status: ${t.status}`,
        source: 'WORKFLOW',
        color: t.status === 'FAILED' ? 'bg-rose-400' : t.status === 'COMPLETED' ? 'bg-emerald-400' : 'bg-purple-400',
        raw: t
      }))];
    }

    // Deliveries don't expose full event list here unless we fetch delivery details, but we'll show created
    if (relatedDelivery) {
      events.push({
        id: relatedDelivery.trackingId,
        timestamp: new Date(relatedDelivery.dispatchedAt || Date.now()).getTime(),
        displayTime: new Date(relatedDelivery.dispatchedAt || Date.now()).toLocaleTimeString(),
        title: `Delivery ${relatedDelivery.currentStatus}`,
        description: `Tracking ID: ${relatedDelivery.trackingId}`,
        source: 'LOGISTICS',
        color: 'bg-emerald-400',
        raw: relatedDelivery
      });
    }

    return events.sort((a, b) => a.timestamp - b.timestamp);
  }, [timelineData, workflowData, relatedDelivery, activeOrderId]);

  // Selected Node Details
  const getSelectedNodeDetails = () => {
    switch (selectedNode) {
      case 'customer': return session || { status: 'Unavailable' };
      case 'order': return order || { status: 'Unavailable' };
      case 'workflow': return workflowData || { status: 'Unavailable' };
      case 'package': return relatedPackage || { status: 'Unavailable' };
      case 'delivery': return relatedDelivery || { status: 'Unavailable' };
      default: return null;
    }
  };

  if (!activeOrderId && !rawId) {
    return (
      <div className="p-8 max-w-6xl mx-auto text-center mt-20">
        <Network size={64} className="mx-auto text-cyan-400 mb-6 opacity-50" />
        <h1 className="text-3xl font-bold text-slate-100 mb-4">Enterprise Operations Trace</h1>
        <p className="text-slate-400 mb-8 max-w-2xl mx-auto">
          Enter a Customer ID, Session ID, Order ID, Workflow Execution ID, Package ID, or Tracking ID to generate a full end-to-end journey trace.
        </p>
        <div className="flex gap-2 max-w-xl mx-auto">
          <input 
            type="text"
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-slate-200 focus:outline-none focus:border-cyan-500"
            placeholder="Search e.g. ORD-..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button onClick={handleSearch} className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 rounded-lg text-white font-medium flex items-center gap-2">
            <Search size={20} /> Trace
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 h-[calc(100vh-4rem)] flex flex-col gap-6">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-3">
            <Network className="text-cyan-400" />
            End-to-End Customer Journey
          </h1>
          <p className="text-slate-400 mt-1 flex items-center gap-2">
            Tracing for Entity: <span className="font-mono text-cyan-400">{rawId}</span>
            {activeOrderId && activeOrderId !== rawId && (
              <span className="text-slate-500 text-sm">(Resolved to Order: {activeOrderId})</span>
            )}
          </p>
        </div>
        <div className="flex gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg p-1 pr-2">
            <input 
              type="text"
              className="bg-transparent border-none outline-none text-slate-200 px-3 text-sm w-48"
              placeholder="Search another ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button onClick={handleSearch} className="p-1.5 hover:bg-slate-800 rounded text-slate-400 hover:text-cyan-400">
              <Search size={16} />
            </button>
          </div>
        </div>
      </div>

      {orderLoading && !order ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader className="animate-spin text-cyan-500" size={48} />
        </div>
      ) : activeOrderId && order ? (
        <div className="flex-1 grid grid-cols-12 gap-6 min-h-0">
          
          {/* Left/Top: Graph Visualization */}
          <div className="col-span-3 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2">
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Trace Graph</h3>
              <div className="space-y-3">
                <GraphNode 
                  title="Customer Session"
                  icon={<Users size={18} />}
                  selected={selectedNode === 'customer'}
                  onClick={() => setSelectedNode('customer')}
                  data={{
                    Customer: order.customerId || 'Guest',
                    Session: order.sessionId?.substring(0,8) + '...',
                    Device: session?.deviceType || 'Unknown'
                  }}
                  statusColor="#60a5fa"
                />
                <div className="flex justify-center"><ArrowRight size={16} className="text-slate-600 rotate-90" /></div>
                
                <GraphNode 
                  title="Order Created"
                  icon={<ShoppingCart size={18} />}
                  selected={selectedNode === 'order'}
                  onClick={() => setSelectedNode('order')}
                  data={{
                    ID: order.orderId.substring(0,8) + '...',
                    Status: order.orderStatus,
                    Value: (order.totalAmount || 0) + ' ' + (order.currency || 'INR')
                  }}
                  statusColor="#38bdf8"
                />
                <div className="flex justify-center"><ArrowRight size={16} className="text-slate-600 rotate-90" /></div>
                
                <GraphNode 
                  title="Workflow Execution"
                  icon={<Settings size={18} />}
                  selected={selectedNode === 'workflow'}
                  onClick={() => setSelectedNode('workflow')}
                  highlight={order.workflowStatus === 'FAILED'}
                  data={{
                    ID: order.workflowExecutionId?.substring(0,8) || 'Not Linked',
                    Status: order.workflowStatus || workflowData?.overallStatus || 'PENDING'
                  }}
                  statusColor={order.workflowStatus === 'FAILED' ? '#fb7185' : '#c084fc'}
                />
                <div className="flex justify-center"><ArrowRight size={16} className="text-slate-600 rotate-90" /></div>
                
                <GraphNode 
                  title="Packaging"
                  icon={<Package size={18} />}
                  selected={selectedNode === 'package'}
                  onClick={() => setSelectedNode('package')}
                  data={relatedPackage ? {
                    ID: relatedPackage.packageId,
                    Status: relatedPackage.packageStatus,
                    Approval: relatedPackage.approvalStatus
                  } : { Status: 'Not created yet' }}
                  statusColor={relatedPackage ? '#facc15' : '#475569'}
                />
                <div className="flex justify-center"><ArrowRight size={16} className="text-slate-600 rotate-90" /></div>
                
                <GraphNode 
                  title="Delivery"
                  icon={<Truck size={18} />}
                  selected={selectedNode === 'delivery'}
                  onClick={() => setSelectedNode('delivery')}
                  data={relatedDelivery ? {
                    ID: relatedDelivery.trackingId,
                    Status: relatedDelivery.currentStatus
                  } : { Status: 'Not dispatched yet' }}
                  statusColor={relatedDelivery ? '#34d399' : '#475569'}
                />
              </div>
            </div>
          </div>

          {/* Center Column: Unified Timeline */}
          <div className="col-span-6 bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/80 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Unified Operational Timeline</h3>
              <div className="flex gap-2">
                <span className="px-2 py-1 rounded bg-slate-900 text-xs text-slate-400 border border-slate-700">{unifiedTimeline.length} Events</span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
              {unifiedTimeline.length === 0 ? (
                <div className="text-center text-slate-500 mt-10">No events found for this journey.</div>
              ) : (
                <div className="space-y-6">
                  {unifiedTimeline.map((ev, idx) => (
                    <div key={ev.id + idx} className="relative pl-6 border-l-2 border-slate-700 group">
                      <div className={`absolute w-3 h-3 ${ev.color} rounded-full -left-[7px] top-1`}></div>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs text-slate-500 mb-1">{ev.displayTime}</p>
                          <p className={`text-sm font-medium ${ev.color.replace('bg-', 'text-')}`}>{ev.title}</p>
                          {ev.description && <p className="text-xs text-slate-400 mt-1">{ev.description}</p>}
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-500 font-mono">
                          {ev.source}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Deep Diagnostics */}
          <div className="col-span-3 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
            <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col h-full overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/80">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <FileCode2 size={16}/> Diagnostics Payload
                </h3>
              </div>
              <div className="flex-1 p-4 overflow-y-auto custom-scrollbar bg-slate-900/50">
                {!selectedNode ? (
                  <div className="text-center text-slate-500 text-sm mt-10">
                    Click a node in the Trace Graph to view its raw operational payload.
                  </div>
                ) : (
                  <pre className="text-[11px] text-slate-300 font-mono whitespace-pre-wrap break-all">
                    {JSON.stringify(getSelectedNodeDetails(), null, 2)}
                  </pre>
                )}
              </div>
            </div>
          </div>

        </div>
      ) : (
         <div className="flex-1 flex items-center justify-center flex-col gap-4">
           <ShieldAlert size={48} className="text-rose-500/50" />
           <p className="text-slate-400">Could not resolve the entity to an Order, or Order not found.</p>
         </div>
      )}
    </div>
  );
}
