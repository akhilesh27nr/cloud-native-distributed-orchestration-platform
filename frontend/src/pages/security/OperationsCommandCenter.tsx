import { apiClient } from '../../api/client';
import { commerceClient } from '../../api/commerce';
import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Users, Box, Truck, Cpu, CheckCircle } from 'lucide-react';
import { Card, CardContent } from '@mui/material';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export function OperationsCommandCenter() {
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const [eventData, setEventData] = useState<{ time: string, count: number }[]>([]);

  // 1. Fetch Live Users
  const { data: usersData } = useQuery<{ count: number, customers: any[] }>({
    queryKey: ['active-customers-cmd'],
    queryFn: async () => {
      const res = await commerceClient.get('/customers/active');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // 2. Fetch Workers
  const { data: workersData } = useQuery<any[]>({
    queryKey: ['workers-cmd'],
    queryFn: async () => {
      const res = await apiClient.get('/workers');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // 3. Fetch Deliveries
  const { data: deliveriesData } = useQuery<{ deliveries: any[] }>({
    queryKey: ['deliveries-cmd'],
    queryFn: async () => {
      const res = await commerceClient.get('/deliveries?size=100');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // 4. Fetch Orders
  const { data: ordersData } = useQuery<{ orders: any[] }>({
    queryKey: ['orders-cmd'],
    queryFn: async () => {
      const res = await commerceClient.get('/orders?size=100');
      return res.data;
    },
    refetchInterval: 5000,
  });

  // SSE for Live Ticker
  useEffect(() => {
    const baseUrl = import.meta.env.VITE_COMMERCE_API_BASE_URL || 'http://localhost:3001/api/v1';
    const eventSource = new EventSource(`${baseUrl}/events/stream`);
    
    eventSource.onmessage = (event) => {
      try {
        const raw = JSON.parse(event.data);
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== 'object') return;
        setLiveEvents(prev => [parsed, ...prev].slice(0, 50));
        
        // Update Chart Data (Events per minute approx)
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setEventData(prev => {
          const newData = [...prev];
          if (newData.length > 0 && newData[newData.length - 1].time === time) {
            newData[newData.length - 1].count += 1;
          } else {
            newData.push({ time, count: 1 });
          }
          return newData.slice(-20); // Keep last 20 ticks
        });
      } catch (e) {}
    };

    return () => eventSource.close();
  }, []);

  // Calculations
  const workersAny = workersData as any;
  const deliveriesAny = deliveriesData as any;
  const ordersAny = ordersData as any;

  const onlineWorkers = workersAny?.items ? workersAny.items.filter((w: any) => ['ONLINE', 'ACTIVE', 'IDLE', 'BUSY', 'FULL'].includes(String(w.status || '').toUpperCase())) : [];
  const activeWorkers = onlineWorkers.filter((w: any) => (w.activeExecutionCount || 0) > 0).length;
  const idleWorkers = onlineWorkers.filter((w: any) => (w.activeExecutionCount || 0) === 0).length;
  const totalWorkers = onlineWorkers.length;
  const activeExecutions = workersAny?.items ? workersAny.items.reduce((sum: any, w: any) => sum + (w.activeExecutionCount || 0), 0) : 0;
  
  const inTransit = deliveriesAny?.items?.filter((d: any) => d.currentStatus !== 'DELIVERED').length || 0;
  const completedDeliveries = deliveriesAny?.items?.filter((d: any) => d.currentStatus === 'DELIVERED').length || 0;
  
  const packing = ordersAny?.items?.filter((o: any) => o.packingStatus === 'IN_PROGRESS' || o.packingStatus === 'PENDING').length || 0;
  const packed = ordersAny?.items?.filter((o: any) => o.packingStatus === 'COMPLETED').length || 0;

  return (
    <div className="space-y-4 text-slate-200">
      <div className="flex justify-between items-end">
        <h1 className="text-2xl font-bold text-emerald-400 flex items-center gap-2 tracking-wide font-mono">
          <Activity size={28} className="animate-pulse" />
          OPERATIONS COMMAND CENTER
        </h1>
        <div className="text-sm font-mono text-emerald-500/70">
          SYS_STATUS: <span className="text-emerald-400">ONLINE</span> | SYNC: {new Date().toLocaleTimeString()}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* KPI: Users */}
        <Card className="bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(16,185,129,0.1)]">
          <CardContent className="flex justify-between items-start">
            <div>
              <p className="text-xs text-slate-400 font-mono">ACTIVE SESSIONS</p>
              <h2 className="text-3xl font-bold text-cyan-400 mt-1">{usersData?.count || 0}</h2>
            </div>
            <Users className="text-cyan-500/50" size={32} />
          </CardContent>
        </Card>

        {/* KPI: Workers */}
        <Card className="bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(139,92,246,0.1)]">
          <CardContent className="flex justify-between items-start">
            <div>
              <p className="text-xs text-slate-400 font-mono">WORKER NODES</p>
              <h2 className="text-3xl font-bold text-purple-400 mt-1">{totalWorkers}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-purple-300 bg-purple-500/20 px-1 rounded">{activeWorkers} active</span>
                <span className="text-xs text-slate-400 bg-slate-700/50 px-1 rounded">{idleWorkers} idle</span>
              </div>
            </div>
            <Cpu className="text-purple-500/50" size={32} />
          </CardContent>
        </Card>

        {/* KPI: Logistics */}
        <Card className="bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(245,158,11,0.1)]">
          <CardContent className="flex justify-between items-start">
            <div>
              <p className="text-xs text-slate-400 font-mono">IN TRANSIT</p>
              <h2 className="text-3xl font-bold text-amber-400 mt-1">{inTransit}</h2>
              <p className="text-xs text-amber-300 mt-1">{completedDeliveries} completed</p>
            </div>
            <Truck className="text-amber-500/50" size={32} />
          </CardContent>
        </Card>

        {/* KPI: Packaging */}
        <Card className="bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(59,130,246,0.1)]">
          <CardContent className="flex justify-between items-start">
            <div>
              <p className="text-xs text-slate-400 font-mono">PACKING QUEUE</p>
              <h2 className="text-3xl font-bold text-blue-400 mt-1">{packing}</h2>
              <p className="text-xs text-blue-300 mt-1">{packed} packed</p>
            </div>
            <Box className="text-blue-500/50" size={32} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[500px]">
        {/* Main Chart */}
        <Card className="col-span-1 md:col-span-2 bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(16,185,129,0.05)] h-full">
          <CardContent className="h-full w-full">
            <div className="h-[400px] w-full pt-4">
              {eventData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={eventData}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="time" stroke="#475569" fontSize={12} tickLine={false} />
                    <YAxis stroke="#475569" fontSize={12} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#10b981' }}
                      itemStyle={{ color: '#10b981' }}
                    />
                    <Area type="monotone" dataKey="count" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-slate-500 font-mono text-sm">
                  Waiting for telemetry...
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live Ticker */}
        <Card className="col-span-1 bg-slate-900 border-slate-700 shadow-[0_0_15px_rgba(225,29,72,0.05)] flex flex-col h-full" sx={{ color: 'white' }}>
          <CardContent className="flex flex-col h-full p-4 overflow-hidden">
            <h3 className="text-sm text-slate-400 font-mono mb-4">Telemetry Stream</h3>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {liveEvents.length > 0 ? (
                liveEvents.map((evt, i) => (
                  <div key={i} className="text-xs font-mono p-2 bg-slate-800/50 rounded border-l-2 border-emerald-500 shadow-sm flex flex-col gap-1">
                    <div className="flex justify-between text-slate-400">
                      <span className="text-emerald-400">{evt.eventType}</span>
                      <span>{new Date(evt.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-slate-300 truncate">
                      {evt.payload ? JSON.stringify(evt.payload).substring(0, 100) : "No payload"}
                    </div>
                    {evt.orderId && (
                      <div className="text-cyan-400">Order: {evt.orderId.split('-')[1]}</div>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center p-8 text-slate-500 font-mono">
                  Listening for events...
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #475569; 
        }
      `}</style>
    </div>
  );
}
