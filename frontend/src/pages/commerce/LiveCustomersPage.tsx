import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Users, ShoppingBag, Package, Truck, AlertTriangle } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';

interface CartItem {
  productId: string;
  productName: string;
  quantity: number;
  lineTotal: number;
}

interface ActiveOrder {
  orderId: string;
  orderStatus: string;
  packingStatus: string;
  deliveryStatus: string;
  totalAmount: number;
}

interface CustomerSession {
  customerId: string;
  displayName: string;
  maskedEmail: string;
  accountType: string;
  sessionId: string;
  sessionStatus: string;
  currentAction: string;
  lastActivityAt: string;
  currentPage: string;
  deviceType: string;
  browser: string;
  operatingSystem?: string;
  cartItems: CartItem[];
  activeOrder: (ActiveOrder & { orderNumber?: string }) | null;
}

export function LiveCustomersPage() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useQuery<{ items: CustomerSession[], totalItems: number }>({
    queryKey: ['active-customers'],
    queryFn: async () => {
      const { fetchActiveSessions } = await import('../../api/commerce');
      return fetchActiveSessions();
    },
    refetchInterval: 3000,
  });

  const columns: Column<CustomerSession>[] = [
    {
      header: 'Customer',
      width: '210px',
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-emerald-400">{row.displayName || 'Guest User'}</span>
          <span className="text-xs text-slate-400 font-mono">
            {row.sessionId.split('-')[0]} | {row.maskedEmail || 'anonymous'}
          </span>
          <span className="text-[11px] text-slate-500">
            {row.accountType || 'GUEST'}
          </span>
        </div>
      )
    },
    {
      header: 'Current Action & Page',
      width: '260px',
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="text-sm text-slate-200">{row.currentAction || `Viewing ${row.currentPage || '/'}`}</span>
          <span className="text-xs text-cyan-400/80 font-mono truncate max-w-[240px]">{row.currentPage || '/'}</span>
          <span className="text-xs text-slate-500">
            {Math.max(0, Math.floor((new Date().getTime() - new Date(row.lastActivityAt).getTime()) / 1000))}s ago via {row.browser || 'Browser'} / {row.operatingSystem || row.deviceType || 'Web'}
          </span>
        </div>
      )
    },
    {
      header: 'Cart',
      width: '200px',
      accessor: (row) => {
        if (!row.cartItems || row.cartItems.length === 0) return <span className="text-slate-500 text-sm">Empty</span>;
        const totalItems = row.cartItems.reduce((acc, item) => acc + item.quantity, 0);
        const totalValue = row.cartItems.reduce((acc, item) => acc + item.lineTotal, 0);
        return (
          <div className="flex flex-col text-sm">
            <span className="flex items-center gap-1 text-cyan-400"><ShoppingBag size={14}/> {totalItems} items — ₹{totalValue.toLocaleString()}</span>
            <span className="text-xs text-slate-400 truncate max-w-[180px]">
              {row.cartItems.map(i => `${i.quantity}x ${i.productName || i.productId}`).join(', ')}
            </span>
          </div>
        );
      }
    },
    {
      header: 'Order State',
      accessor: (row) => {
        if (!row.activeOrder) return <span className="text-slate-500 text-sm">Not started</span>;
        const o = row.activeOrder;
        return (
          <div className="flex flex-col text-sm space-y-1">
            <span className="font-mono text-xs text-slate-300">{o.orderNumber || `ORD-${o.orderId.substring(0, 8)}`} — ₹{(o.totalAmount || 0).toLocaleString()}</span>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-xs ${o.orderStatus === 'DELIVERED' ? 'bg-emerald-500/20 text-emerald-400' : o.orderStatus === 'FAILED' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}`}>
                {o.orderStatus}
              </span>
              {o.packingStatus && o.packingStatus !== 'PENDING' && <span className="flex items-center gap-1 text-amber-400 text-xs"><Package size={12}/> {o.packingStatus}</span>}
              {o.deliveryStatus && o.deliveryStatus !== 'PENDING' && <span className="flex items-center gap-1 text-purple-400 text-xs"><Truck size={12}/> {o.deliveryStatus}</span>}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Risk',
      width: '100px',
      accessor: () => (
        <span className="flex items-center gap-1 text-emerald-500 text-sm">
          <AlertTriangle size={14} className="opacity-50" /> Normal
        </span>
      )
    }
  ];

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Users size={28} className="text-emerald-400 animate-pulse" />
          <h1 className="text-xl font-bold text-emerald-400 tracking-wide font-mono">LIVE CUSTOMER MONITORING</h1>
        </div>
        <div className="text-sm font-mono text-emerald-500/80 bg-emerald-500/10 px-3 py-1 rounded">
          {data?.totalItems || 0} SESSIONS ONLINE
        </div>
      </div>
      
      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-lg shadow-lg overflow-hidden custom-scrollbar">
        {isLoading ? (
          <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Scanning active sessions...</div>
        ) : error ? (
          <div className="p-8 text-red-400 font-mono text-center border border-red-500/30 bg-red-500/10 rounded m-4">CONNECTION FAILED: Unable to synchronize with Edge Router</div>
        ) : (
          <StreamingTable 
            data={data?.items || []}
            columns={columns}
            keyExtractor={(row) => row.sessionId}
            onRowClick={(row) => navigate(`/customers/sessions/${row.sessionId}`)}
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
