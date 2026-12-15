import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Package, Tag, Calculator } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';
import { fetchActiveCarts } from '../../api/commerce';
import { useGlobalEventsContext } from '../../app/providers/GlobalEventsProvider';

interface CartItem {
  productId: string;
  sku: string;
  productNameSnapshot: string;
  productImageSnapshot: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
}

interface ActiveCart {
  cartId: string;
  sessionId: string;
  customerId: string | null;
  displayName: string | null;
  status: string;
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  updatedAt: string;
  items: CartItem[];
}

export function LiveShoppingCartsPage() {
  const { categorizedEvents } = useGlobalEventsContext();

  const { data, isLoading, error } = useQuery<{ items: ActiveCart[], totalItems: number }>({
    queryKey: ['active-carts'],
    queryFn: fetchActiveCarts,
    refetchInterval: 5000, // Re-sync every 5s, SSE handles intermediate updates
  });

  const columns: Column<ActiveCart>[] = [
    {
      header: 'Cart ID',
      width: '180px',
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="font-mono text-sm text-cyan-400 truncate max-w-[150px]">{row.cartId}</span>
          <span className="text-xs text-slate-400 font-mono mt-0.5">
            {row.displayName ? `${row.displayName} (User)` : 'Guest Session'}
          </span>
        </div>
      )
    },
    {
      header: 'Products',
      width: '350px',
      accessor: (row) => (
        <div className="flex flex-col gap-2 my-1">
          {row.items?.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 bg-slate-800/50 p-1.5 rounded border border-slate-700/50">
              <img src={item.productImageSnapshot || '/fallback.png'} alt="img" className="w-8 h-8 rounded bg-slate-800 object-cover" />
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-xs font-semibold text-slate-200 truncate">{item.productNameSnapshot || item.sku}</span>
                <span className="text-[10px] text-slate-400 font-mono">SKU: {item.sku}</span>
              </div>
              <div className="flex flex-col items-end whitespace-nowrap">
                <span className="text-xs text-emerald-400">{item.quantity}x @ ₹{item.unitPrice}</span>
                {item.discount > 0 && <span className="text-[10px] text-rose-400">(-₹{item.discount})</span>}
              </div>
            </div>
          ))}
          {(!row.items || row.items.length === 0) && <span className="text-sm text-slate-500 italic">Cart is empty</span>}
        </div>
      )
    },
    {
      header: 'Financials',
      width: '200px',
      accessor: (row) => (
        <div className="flex flex-col text-xs space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Subtotal</span><span className="text-slate-200">₹{row.subtotal}</span></div>
          {row.discount > 0 && <div className="flex justify-between"><span className="text-slate-400">Discount</span><span className="text-rose-400">-₹{row.discount}</span></div>}
          <div className="flex justify-between"><span className="text-slate-400">Tax</span><span className="text-slate-200">₹{row.tax}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Shipping</span><span className="text-slate-200">₹{row.deliveryFee}</span></div>
          <div className="w-full h-px bg-slate-700 my-1"></div>
          <div className="flex justify-between font-semibold"><span className="text-slate-300">Total</span><span className="text-emerald-400 text-sm">₹{row.total}</span></div>
        </div>
      )
    },
    {
      header: 'Last Modified',
      width: '120px',
      accessor: (row) => (
        <span className="text-sm text-slate-300">
          {new Date(row.updatedAt).toLocaleTimeString()}
        </span>
      )
    },
    {
      header: 'Status',
      width: '120px',
      accessor: (row) => {
        let isCheckoutReady = row.items?.length > 0 && row.total > 0;
        return (
          <span className={`flex items-center justify-center px-2 py-1 rounded text-xs font-semibold ${isCheckoutReady ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-700/50 text-slate-400'}`}>
            {isCheckoutReady ? 'READY TO CHECKOUT' : 'BROWSING'}
          </span>
        );
      }
    }
  ];

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <ShoppingCart size={28} className="text-cyan-400 animate-pulse" />
          <h1 className="text-xl font-bold text-cyan-400 tracking-wide font-mono">LIVE SHOPPING CARTS</h1>
        </div>
        <div className="flex gap-4">
          <div className="text-sm font-mono text-cyan-500/80 bg-cyan-500/10 px-3 py-1 rounded flex items-center gap-2">
            <Package size={14} /> {data?.totalItems || 0} ACTIVE CARTS
          </div>
        </div>
      </div>
      
      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-lg shadow-lg overflow-hidden custom-scrollbar">
        {isLoading ? (
          <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Loading active carts...</div>
        ) : error ? (
          <div className="p-8 text-red-400 font-mono text-center border border-red-500/30 bg-red-500/10 rounded m-4">FAILED TO LOAD CARTS</div>
        ) : (
          <StreamingTable 
            data={data?.items || []}
            columns={columns}
            keyExtractor={(row) => row.cartId}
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
