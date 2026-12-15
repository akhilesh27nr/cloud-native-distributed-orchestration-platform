import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getIncidentRca } from '../../api/observability';
import { ArrowLeft, Activity, Search, AlertCircle, Crosshair, GitBranch } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

export function RootCauseAnalysisPage() {
  const { id } = useParams();
  const { tenantId } = useAppStore();

  const { data: rca, isLoading } = useQuery({
    queryKey: ['incident-rca', id],
    queryFn: () => getIncidentRca(id!),
    enabled: !!id
  });

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-2">
      <Link to={`/observability/incidents/${id}`} className="flex items-center gap-2 text-blue-400 hover:text-blue-300 w-fit">
        <ArrowLeft size={16} /> Back to Incident Details
      </Link>
      
      <div className="flex items-center gap-3 mb-2">
        <Activity className="text-indigo-500" size={28} />
        <h1 className="text-2xl font-bold">Root Cause Analysis (RCA)</h1>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20 text-slate-400">Running advanced correlation analysis...</div>
      ) : rca ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Crosshair size={100} />
              </div>
              <h2 className="font-semibold text-lg flex items-center gap-2 mb-4 text-slate-300">
                <Search size={18} /> Identified Root Cause
              </h2>
              <div className="text-2xl font-bold text-red-400 mb-2 leading-tight">
                {rca.rootCause}
              </div>
              <div className="flex items-center gap-2 mt-4">
                <div className="flex-1 bg-slate-900 rounded-full h-2 overflow-hidden">
                  <div className="bg-indigo-500 h-full" style={{ width: `${rca.confidence}%` }}></div>
                </div>
                <span className="text-xs font-bold text-indigo-400">{rca.confidence.toFixed(1)}% Confidence</span>
              </div>
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg">
              <h2 className="font-semibold text-lg flex items-center gap-2 mb-4 text-slate-300">
                <AlertCircle size={18} /> Contributing Factors
              </h2>
              <ul className="space-y-3">
                {rca.contributingFactors.map((factor, i) => (
                  <li key={i} className="flex items-start gap-2 bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-sm">
                    <span className="text-amber-500 font-bold">•</span> {factor}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg">
            <h2 className="font-semibold text-lg flex items-center gap-2 mb-6 text-slate-300">
              <GitBranch size={18} /> Failure Propagation Timeline
            </h2>
            <div className="space-y-0">
              {rca.timeline.events.map((event, idx) => (
                <div key={idx} className="flex gap-4 group">
                  <div className="flex flex-col items-center">
                    <div className={`w-3 h-3 rounded-full border-2 ${idx === rca.timeline.events.length - 1 ? 'bg-red-500 border-red-900' : 'bg-slate-700 border-slate-500'}`}></div>
                    {idx < rca.timeline.events.length - 1 && <div className="w-0.5 h-full bg-slate-700 my-1 group-hover:bg-indigo-500/50 transition-colors"></div>}
                  </div>
                  <div className="pb-8 pt-0">
                    <div className="text-xs text-slate-500 mb-1 font-mono">{new Date(event.timestamp).toLocaleTimeString()}</div>
                    <div className={`text-sm ${idx === 0 ? 'text-slate-200 font-bold' : 'text-slate-400'}`}>
                      {event.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-slate-400">No RCA data available for this incident.</div>
      )}
    </div>
  );
}
