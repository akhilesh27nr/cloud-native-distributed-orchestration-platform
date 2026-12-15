import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Truck, MapPin, AlertCircle, Clock } from 'lucide-react';
import { StreamingTable, type Column } from '../../components/ui/StreamingTable';
import { Link } from 'react-router-dom';
import { fetchActiveDeliveries } from '../../api/commerce';

export function DeliveryTrackingPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['active-deliveries'],
    queryFn: fetchActiveDeliveries,
    refetchInterval: 5000,
  });

  const deliveries = data?.items || [];

  const columns: Column<any>[] = [
    {
      header: 'Tracking / Order',
      width: '200px',
      accessor: (row) => (
        <div className="flex flex-col">
          <Link to={`/deliveries/${row.trackingId}`} className="font-mono text-sm text-purple-400 hover:underline">
            {row.trackingId}
          </Link>
          <span className="text-xs text-slate-400 font-mono mt-0.5">ORD-{row.orderId.substring(0, 8)}</span>
        </div>
      )
    },
    {
      header: 'Status',
      width: '180px',
      accessor: (row) => {
        let color = 'bg-slate-700 text-slate-300';
        if (row.currentStatus === 'AWAITING_DISPATCH') color = 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30';
        else if (row.currentStatus === 'IN_TRANSIT') color = 'bg-blue-500/20 text-blue-400';
        else if (row.currentStatus === 'OUT_FOR_DELIVERY') color = 'bg-purple-500/20 text-purple-400';
        else if (row.currentStatus === 'DELIVERED') color = 'bg-emerald-500/20 text-emerald-400';
        else if (row.currentStatus === 'FAILED_ATTEMPT') color = 'bg-rose-500/20 text-rose-400';
        
        return (
          <span className={`px-2 py-1 rounded text-xs font-semibold ${color}`}>
            {row.currentStatus.replace(/_/g, ' ')}
          </span>
        );
      }
    },
    {
      header: 'Customer Contact',
      width: '150px',
      accessor: (row) => (
        <span className="text-xs text-slate-300 font-mono">
          {row.customerPhone || 'N/A'}
        </span>
      )
    },
    {
      header: 'Last Location',
      width: '200px',
      accessor: (row) => (
        <div className="flex flex-col">
          <span className="flex items-center gap-1 text-xs text-slate-200 truncate">
            <MapPin size={12} className="text-purple-400" /> 
            {row.lastLocationName || 'Unknown Location'}
          </span>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5">
            {row.currentLatitude && row.currentLongitude ? `${row.currentLatitude.toFixed(4)}, ${row.currentLongitude.toFixed(4)}` : 'GPS N/A'}
          </span>
        </div>
      )
    },
    {
      header: 'Dispatched At',
      width: '150px',
      accessor: (row) => (
        <span className="flex items-center gap-1 text-xs text-slate-400">
          <Clock size={12} /> {row.dispatchedAt ? new Date(row.dispatchedAt).toLocaleString() : 'N/A'}
        </span>
      )
    },
    {
      header: 'Action',
      accessor: (row) => (
        <Link to={`/deliveries/${row.trackingId}`} className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/40 text-purple-400 border border-purple-500/50 text-xs font-bold rounded shadow transition-colors">
          Track Live
        </Link>
      )
    }
  ];

  const awaitingDispatch = deliveries.filter((d: any) => d.currentStatus === 'AWAITING_DISPATCH').length;
  const inTransit = deliveries.filter((d: any) => d.currentStatus === 'IN_TRANSIT').length;
  const outForDelivery = deliveries.filter((d: any) => d.currentStatus === 'OUT_FOR_DELIVERY').length;

  return (
    <div className="flex flex-col h-full gap-4 text-slate-200">
      <div className="flex justify-between items-end border-b border-slate-700 pb-2">
        <div className="flex items-center gap-3">
          <Truck size={28} className="text-purple-400 animate-pulse" />
          <h1 className="text-xl font-bold text-purple-400 tracking-wide font-mono">FLEET OPERATIONS DASHBOARD</h1>
        </div>
      </div>
      
      <div className="grid grid-cols-4 gap-4 mb-2">
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-slate-100">{deliveries.length}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Total Active</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-yellow-400">{awaitingDispatch}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Awaiting Dispatch</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-blue-400">{inTransit}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">In Transit</span>
        </div>
        <div className="bg-slate-800/50 border border-slate-700 p-4 rounded-lg flex flex-col justify-center items-center">
          <span className="text-3xl font-bold text-purple-400">{outForDelivery}</span>
          <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">Out For Delivery</span>
        </div>
      </div>

      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-lg shadow-lg overflow-hidden custom-scrollbar">
        {isLoading ? (
          <div className="p-8 text-slate-400 font-mono animate-pulse text-center">Loading fleet data...</div>
        ) : error ? (
          <div className="p-8 text-red-400 font-mono text-center border border-red-500/30 bg-red-500/10 rounded m-4">FAILED TO LOAD FLEET QUEUE</div>
        ) : (
          <StreamingTable 
            data={deliveries}
            columns={columns}
            keyExtractor={(row) => row.trackingId}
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
