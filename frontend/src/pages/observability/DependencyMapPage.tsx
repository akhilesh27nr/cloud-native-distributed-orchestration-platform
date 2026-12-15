import React, { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDependencyMap } from '../../api/observability';
import { Network, Activity, Server, Database, Globe, Box, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function DependencyMapPage() {
  const { tenantId } = useAppStore();

  const { data: mapData, isLoading } = useQuery({
    queryKey: ['dependency-map', tenantId],
    queryFn: () => getDependencyMap(),
    enabled: !!tenantId,
    refetchInterval: 10000
  });

  const getStatusIcon = (status: string) => {
    switch(status) {
      case 'HEALTHY': return <CheckCircle className="text-emerald-500" size={16} />;
      case 'DEGRADED': return <AlertTriangle className="text-amber-500" size={16} />;
      case 'FAILED': return <XCircle className="text-red-500" size={16} />;
      default: return <Activity className="text-slate-500" size={16} />;
    }
  };

  const getStatusBorder = (status: string) => {
    switch(status) {
      case 'HEALTHY': return 'border-emerald-500/50 shadow-emerald-500/20';
      case 'DEGRADED': return 'border-amber-500/50 shadow-amber-500/20';
      case 'FAILED': return 'border-red-500/50 shadow-red-500/20 animate-pulse';
      default: return 'border-slate-500/50';
    }
  };

  const getNodeIcon = (type: string) => {
    switch(type) {
      case 'frontend': return <Globe size={24} className="text-blue-400" />;
      case 'api': return <Server size={24} className="text-indigo-400" />;
      case 'service': return <Activity size={24} className="text-purple-400" />;
      case 'database': return <Database size={24} className="text-emerald-400" />;
      case 'cache': return <Database size={24} className="text-red-400" />;
      case 'queue': return <Server size={24} className="text-orange-400" />;
      case 'compute': return <Box size={24} className="text-amber-400" />;
      default: return <Box size={24} className="text-slate-400" />;
    }
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3 mb-2">
        <Network className="text-emerald-500" size={28} />
        <h1 className="text-2xl font-bold">Service Dependency Map</h1>
      </div>

      <div className="flex-1 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden relative shadow-inner">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center text-slate-400">Building topology map...</div>
        ) : mapData ? (
          <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-8">
            {/* Simple grid representation for demo since rendering a true SVG graph needs external libs */}
            {mapData.nodes.map(node => (
              <div key={node.id} className={`bg-slate-800 rounded-xl p-6 border-2 shadow-lg flex flex-col items-center text-center transition-all hover:scale-105 ${getStatusBorder(node.status)}`}>
                <div className="mb-4 bg-slate-900 p-4 rounded-full shadow-inner">
                  {getNodeIcon(node.type)}
                </div>
                <h3 className="font-bold text-lg text-slate-200 mb-1">{node.label}</h3>
                <p className="text-xs text-slate-400 font-mono mb-4">{node.id}</p>
                <div className="flex items-center gap-2 bg-slate-900/50 px-3 py-1.5 rounded-full border border-slate-700/50">
                  {getStatusIcon(node.status)}
                  <span className="text-xs font-bold text-slate-300">{node.status}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-slate-400">No dependency data available.</div>
        )}
        
        {/* Overlay showing connections list */}
        <div className="absolute bottom-4 left-4 right-4 bg-slate-800/90 backdrop-blur border border-slate-700 p-4 rounded-xl flex gap-4 overflow-x-auto max-h-32">
          <div className="font-bold text-sm text-slate-400 shrink-0 flex items-center">Active Connections:</div>
          {mapData?.edges.map((edge, i) => (
            <div key={i} className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded text-xs shrink-0 border border-slate-700">
              <span className="text-slate-300">{edge.source}</span>
              <span className="text-slate-500">→</span>
              <span className="text-slate-300">{edge.target}</span>
              <span className="text-indigo-400 font-mono ml-2">[{edge.label}]</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
