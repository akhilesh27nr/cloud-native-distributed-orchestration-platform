import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Clock, AlertTriangle, CheckCircle, Loader } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';
import { fetchActiveOrders } from '../../api/commerce';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

interface OrderItem {
  productId: string;
  quantity: number;
}

interface ActiveOrder {
  orderId: string;
  customerId: string;
  displayName: string | null;
  orderStatus: string;
  workflowStatus: string;
  workflowExecutionId: string | null;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export function CheckoutOperationsPage() {
  const { categorizedEvents } = useGlobalEventsContext();

  const { data, isLoading, error } = useQuery<{ items: ActiveOrder[], totalItems: number }>({
    queryKey: ['active-orders-checkout'],
    queryFn: fetchActiveOrders,
    refetchInterval: 5000,
  });

  const columns: Column<ActiveOrder>[] = [
    {
      header: 'Order Number',
      width: '180px',
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="font-mono text-sm text-fuchsia-400">ORD-{row.orderId.substring(0, 8)}</span>
          <span className="text-xs text-slate-400 font-mono mt-0.5">
            {row.displayName || row.customerId || 'Guest Customer'}
          </span>
        </div>
      )
    },
    {
      header: 'Workflow ID',
      width: '150px',
      accessor: (row) => (
        <span className="font-mono text-xs text-slate-300 truncate max-w-[140px]">
          {row.workflowExecutionId ? row.workflowExecutionId.split('-')[0] + '...' : 'Pending Assignment'}
        </span>
      )
    },
    {
      header: 'Current Node / Task',
      width: '200px',
      accessor: (row) => {
        let taskName = row.orderStatus;
        if (row.orderStatus === 'ORDER_CREATED') taskName = 'waiting payment';
        else if (row.orderStatus === 'PAYMENT_PROCESSING') taskName = 'processing payment';
        else if (row.orderStatus === 'INVENTORY_RESERVING') taskName = 'reserving inventory';
        else if (row.orderStatus === 'PICKING') taskName = 'warehouse picking';
        
        return (
          <div className="flex items-center gap-2">
            <Loader size={14} className="text-fuchsia-400 animate-spin" />
            <span className="text-sm font-semibold text-slate-200 capitalize">{taskName.replace('_', ' ')}</span>
          </div>
        );
      }
    },
    {
      header: 'Assigned Worker',
      width: '150px',
      accessor: (row) => (
        <span className="text-xs font-mono text-slate-400">
          {row.workflowExecutionId ? 'Auto-routed (Cell)' : 'Unassigned'}
        </span>
      )
    },
    {
      header: 'Duration',
      width: '100px',
      accessor: (row) => {
        const durationSeconds = Math.floor((new Date().getTime() - new Date(row.createdAt).getTime()) / 1000);
        const isSlow = durationSeconds > 300; // > 5 minutes
        return (
          <span className={`flex items-center gap-1 text-sm font-mono ${isSlow ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
            <Clock size={12} /> {durationSeconds}s
          </span>
        );
      }
    },
    {
      header: 'Status',
      width: '140px',
      accessor: (row) => {
        const durationSeconds = Math.floor((new Date().getTime() - new Date(row.createdAt).getTime()) / 1000);
        const isSlow = durationSeconds > 300; 
        
        return (
          <div className="flex items-center gap-2">
            <span className={`px-2 py-1 rounded text-xs font-semibold ${row.orderStatus === 'FAILED' ? 'bg-red-500/20 text-red-400' : 'bg-fuchsia-500/20 text-fuchsia-400 border border-fuchsia-500/30'}`}>
              {row.workflowStatus || row.orderStatus}
            </span>
            {isSlow && <AlertTriangle size={14} className="text-rose-400 animate-pulse" />}
          </div>
        );
      }
    }
  ];

  // Derive counts
  const checkouts = data?.items || [];
  const waitingPayment = checkouts.filter(o => o.orderStatus === 'ORDER_CREATED' || o.orderStatus === 'PAYMENT_PENDING').length;
  const paymentProcessing = checkouts.filter(o => o.orderStatus === 'PAYMENT_PROCESSING').length;
  const inventoryReserving = checkouts.filter(o => o.orderStatus === 'INVENTORY_RESERVING').length;

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Activity size={28} className="text-fuchsia-400 animate-pulse" />
          <h1 className="text-xl font-bold text-fuchsia-400 tracking-wide font-mono">LIVE CHECKOUT MONITORING</h1>
        </div>
        <div className="flex gap-4">
          <div className="text-sm font-mono text-fuchsia-500/80 bg-fuchsia-500/10 px-3 py-1 rounded">
            {checkouts.length} ACTIVE WORKFLOWS
          </div>
        </div>
      </div>
      
      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4 mb-2">
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-slate-100">{checkouts.length}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Total Active</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-amber-400">{waitingPayment}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Waiting Payment</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-blue-400">{paymentProcessing}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Payment Processing</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-purple-400">{inventoryReserving}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Inventory Reserving</span>
        </div>
      </div>

      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-lg shadow-lg overflow-hidden custom-scrollbar">
        {isLoading ? (
          <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Tracking checkout workflows...</div>
        ) : error ? (
          <div className="p-8 text-red-400 font-mono text-center border border-red-500/30 bg-red-500/10 rounded m-4">FAILED TO LOAD CHECKOUTS</div>
        ) : (
          <StreamingTable 
            data={checkouts}
            columns={columns}
            keyExtractor={(row) => row.orderId}
            autoScroll={false}
          />
        )}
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
