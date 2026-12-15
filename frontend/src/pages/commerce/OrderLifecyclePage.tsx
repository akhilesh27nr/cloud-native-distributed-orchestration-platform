import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Route, Clock, CheckCircle, AlertCircle, XCircle } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';
import { fetchActiveOrders, fetchOrderTimeline } from '../../api/commerce';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

const STAGES = [
  'ORDER_CREATED',
  'PAYMENT',
  'INVENTORY_RESERVING',
  'PICKING',
  'PACKING',
  'APPROVAL',
  'DISPATCH',
  'DELIVERY'
];

export function OrderLifecyclePage() {
  const { categorizedEvents } = useGlobalEventsContext();
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['active-orders-lifecycle'],
    queryFn: fetchActiveOrders,
    refetchInterval: 5000,
  });

  const { data: timelineData, isLoading: timelineLoading } = useQuery({
    queryKey: ['order-timeline', selectedOrderId],
    queryFn: () => fetchOrderTimeline(selectedOrderId!),
    enabled: !!selectedOrderId,
    refetchInterval: 5000,
  });

  const columns: Column<any>[] = [
    {
      header: 'Order',
      width: '140px',
      accessor: (row) => (
        <span className="font-mono text-sm text-blue-400 cursor-pointer hover:underline" onClick={() => setSelectedOrderId(row.orderId)}>
          ORD-{row.orderId.substring(0, 8)}
        </span>
      )
    },
    {
      header: 'Customer',
      width: '120px',
      accessor: (row) => row.displayName || row.customerId || 'Guest'
    },
    {
      header: 'Overall State',
      width: '150px',
      accessor: (row) => (
        <span className="px-2 py-1 rounded text-xs font-semibold bg-blue-500/20 text-blue-400">
          {row.orderStatus}
        </span>
      )
    },
    {
      header: 'Actions',
      width: '100px',
      accessor: (row) => (
        <a href={`/operations/investigate?id=${row.orderId}`} className="px-2 py-1 text-xs bg-cyan-600 hover:bg-cyan-500 rounded text-white flex items-center justify-center">
          Trace
        </a>
      )
    },
    {
      header: 'Pipeline Progress',
      accessor: (row) => {
        // Simple heuristic for pipeline visualization
        let currentIdx = -1;
        if (row.orderStatus === 'ORDER_CREATED') currentIdx = 0;
        else if (row.orderStatus === 'PAYMENT_PROCESSING' || row.orderStatus === 'PAYMENT_COMPLETED') currentIdx = 1;
        else if (row.orderStatus === 'INVENTORY_RESERVING') currentIdx = 2;
        else if (row.orderStatus === 'PICKING') currentIdx = 3;
        else if (row.orderStatus === 'PACKING') currentIdx = 4;
        else if (row.orderStatus === 'PENDING_APPROVAL') currentIdx = 5;
        else if (row.orderStatus === 'SHIPPING' || row.dispatchStatus === 'DISPATCHED') currentIdx = 6;
        else if (row.orderStatus === 'DELIVERED') currentIdx = 7;
        else currentIdx = 0;

        return (
          <div className="flex items-center gap-1 w-full max-w-lg">
            {STAGES.map((s, idx) => (
              <React.Fragment key={s}>
                <div 
                  className={`w-3 h-3 rounded-full flex-shrink-0 ${idx < currentIdx ? 'bg-emerald-400' : idx === currentIdx ? 'bg-blue-400 animate-pulse' : 'bg-slate-700'}`}
                  title={s}
                ></div>
                {idx < STAGES.length - 1 && (
                  <div className={`h-0.5 flex-1 ${idx < currentIdx ? 'bg-emerald-400/50' : 'bg-slate-700'}`}></div>
                )}
              </React.Fragment>
            ))}
          </div>
        );
      }
    }
  ];

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Route size={28} className="text-blue-400" />
          <h1 className="text-xl font-bold text-blue-400 tracking-wide font-mono">ORDER LIFECYCLE MONITORING</h1>
        </div>
      </div>
      
      <div className="grid grid-cols-3 gap-4 flex-1 overflow-hidden">
        {/* Active Orders List */}
        <div className="col-span-2 bg-slate-900 border border-slate-700 rounded-lg shadow-lg flex flex-col overflow-hidden custom-scrollbar">
          {ordersLoading ? (
            <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Loading orders...</div>
          ) : (
            <StreamingTable 
              data={ordersData?.items || []}
              columns={columns}
              keyExtractor={(row) => row.orderId}
              autoScroll={false}
              onRowClick={(row) => setSelectedOrderId(row.orderId)}
            />
          )}
        </div>

        {/* Timeline Panel */}
        <div className="col-span-1 bg-slate-900 border border-slate-700 rounded-lg shadow-lg p-4 flex flex-col overflow-y-auto custom-scrollbar">
          <h2 className="text-lg font-bold text-slate-300 font-mono mb-4 border-b border-slate-700 pb-2 flex items-center gap-2">
            <Clock size={18} />
            TIMELINE DETAILS
          </h2>
          
          {!selectedOrderId ? (
            <div className="text-slate-500 text-sm italic text-center mt-10">Select an order to view its timeline</div>
          ) : timelineLoading ? (
            <div className="text-slate-400 text-sm animate-pulse text-center mt-10">Loading timeline...</div>
          ) : timelineData?.timeline?.length > 0 ? (
            <div className="flex flex-col relative pl-4 mt-2">
              <div className="absolute left-6 top-2 bottom-4 w-px bg-slate-700 z-0"></div>
              {timelineData.timeline.map((event: any, i: number) => {
                const isError = event.stage?.includes('FAIL') || event.stage?.includes('ERROR');
                return (
                  <div key={i} className="flex gap-4 relative z-10 mb-6 group">
                    <div className={`mt-1 bg-slate-900 p-0.5 rounded-full ${isError ? 'text-red-400' : 'text-emerald-400'}`}>
                      {isError ? <XCircle size={16} /> : <CheckCircle size={16} />}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-200 text-sm capitalize">{event.stage.replace(/_/g, ' ')}</span>
                      <span className="text-xs text-slate-400 font-mono">{new Date(event.at).toLocaleString()}</span>
                      {event.source && <span className="text-[10px] text-slate-500 uppercase mt-1">Source: {event.source}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-slate-500 text-sm italic text-center mt-10">No timeline events found.</div>
          )}
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
}
