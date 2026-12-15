import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchCustomerAnalytics, fetchFunnelAnalytics, fetchFulfillmentAnalytics } from '../../api/analytics';
import { Users, ShoppingBag, TrendingUp, AlertCircle, Activity, Box, Truck } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

export function CustomerAnalyticsPage() {
  const { data: customerData, isLoading: customerLoading } = useQuery({
    queryKey: ['customer-analytics'],
    queryFn: fetchCustomerAnalytics,
    refetchInterval: 30000
  });

  const { data: funnelData, isLoading: funnelLoading } = useQuery({
    queryKey: ['funnel-analytics'],
    queryFn: fetchFunnelAnalytics,
    refetchInterval: 30000
  });

  const { data: fulfillmentData, isLoading: fulfillmentLoading } = useQuery({
    queryKey: ['fulfillment-analytics'],
    queryFn: fetchFulfillmentAnalytics,
    refetchInterval: 30000
  });

  if (customerLoading || funnelLoading || fulfillmentLoading) return <div className="p-8 text-center text-slate-400">Loading customer telemetry...</div>;

  const data = customerData;
  const backendFunnel = funnelData || {};
  const fulfillmentList = fulfillmentData || [];

  const e2eFunnelData = [
    { name: 'Sessions', value: data?.activeSessions || 0 },
    { name: 'Active Carts', value: data?.funnel?.activeCarts || 0 },
    { name: 'Checkouts', value: data?.funnel?.checkouts || 0 },
    { name: 'Orders Placed', value: backendFunnel.orders_placed || 0 },
    { name: 'Paid', value: backendFunnel.payments_successful || 0 },
    { name: 'Picked', value: backendFunnel.picked || 0 },
    { name: 'Packed', value: backendFunnel.packed || 0 },
    { name: 'Delivered', value: backendFunnel.delivered || 0 }
  ];

  const fulfillmentChartData = fulfillmentList.map((f: any) => ({
    step: f.task_key,
    avgTime: parseFloat((f.avg_duration_seconds / 60).toFixed(2)) // convert to minutes
  }));

  const COLORS = ['#94a3b8', '#38bdf8', '#f59e0b', '#10b981', '#6366f1', '#ec4899', '#8b5cf6', '#14b8a6'];

  return (
    <div className="flex flex-col gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Users className="text-emerald-400" size={28} />
        <h1 className="text-2xl font-bold">Customer Analytics</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow text-center">
          <div className="text-slate-400 text-sm mb-2 flex items-center justify-center gap-1"><Users size={16}/> Total Users</div>
          <div className="text-3xl font-bold font-mono text-slate-200">{data?.activeUsers || 0}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow text-center">
          <div className="text-slate-400 text-sm mb-2 flex items-center justify-center gap-1"><Activity size={16}/> Active Sessions</div>
          <div className="text-3xl font-bold font-mono text-cyan-400">{data?.activeSessions || 0}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow text-center">
          <div className="text-slate-400 text-sm mb-2 flex items-center justify-center gap-1"><TrendingUp size={16}/> Conv. Rate</div>
          <div className="text-3xl font-bold font-mono text-emerald-400">{data?.conversionRate || '0.0%'}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow text-center">
          <div className="text-slate-400 text-sm mb-2 flex items-center justify-center gap-1"><AlertCircle size={16}/> Abandoned Carts</div>
          <div className="text-3xl font-bold font-mono text-amber-400">{data?.abandonedCarts || 0}</div>
        </div>
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-4 shadow text-center">
          <div className="text-slate-400 text-sm mb-2 flex items-center justify-center gap-1"><ShoppingBag size={16}/> Avg Order Value</div>
          <div className="text-3xl font-bold font-mono text-pink-400">${(data?.avgOrderValue || 0).toFixed(2)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow h-80 flex flex-col">
          <h3 className="font-bold mb-4">E2E Customer Funnel (Sessions to Delivery)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={e2eFunnelData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
              <XAxis type="number" stroke="#94a3b8" />
              <YAxis dataKey="name" type="category" width={100} stroke="#94a3b8" />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
              />
              <Bar dataKey="value" fill="#38bdf8" radius={[0, 4, 4, 0]}>
                {e2eFunnelData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="border border-slate-700 bg-slate-800 rounded-xl p-5 shadow overflow-y-auto">
          <h3 className="font-bold mb-4">Fulfillment Average Times (Minutes)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={fulfillmentChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="step" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <RechartsTooltip 
                contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#f1f5f9' }}
                cursor={{ fill: '#334155' }}
              />
              <Bar dataKey="avgTime" name="Minutes" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-4 p-4 bg-slate-900 rounded border border-slate-700">
            <p className="text-sm text-slate-400 italic">
              "End-to-End operations view linking ShopSphere E-Commerce telemetry with Control Plane workflows and Fulfillment Worker task executions."
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}


