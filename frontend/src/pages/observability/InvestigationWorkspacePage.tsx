import React, { useState } from 'react';
import { Search, Compass, ShieldAlert, GitBranch, Terminal, Activity, FileText, Share2, Package } from 'lucide-react';

export function InvestigationWorkspacePage() {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasResults, setHasResults] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query) return;
    
    setIsSearching(true);
    // Simulate complex cross-system graph query
    setTimeout(() => {
      setIsSearching(false);
      setHasResults(true);
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200 p-2">
      <div className="flex items-center gap-3 mb-2">
        <Compass className="text-blue-500" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Investigation Workspace</h1>
          <p className="text-slate-400 text-sm mt-1">Cross-correlate any Order, Workflow, Task, or Incident ID.</p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="flex gap-4 bg-slate-800 border border-slate-700 rounded-xl p-4 shadow-lg">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-400" size={20} />
          <input 
            type="text" 
            placeholder="Enter Order ID, Workflow ID, Trace ID, Correlation ID, Incident ID..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-12 pr-4 py-3 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono text-lg"
          />
        </div>
        <button 
          type="submit"
          disabled={!query || isSearching}
          className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-blue-500/20"
        >
          {isSearching ? 'Correlating...' : 'Investigate'}
        </button>
      </form>

      {!hasResults && !isSearching && (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-700 rounded-xl bg-slate-800/50">
          <Compass size={64} className="mb-4 text-slate-600" />
          <h2 className="text-xl font-bold mb-2 text-slate-400">Ready to Investigate</h2>
          <p className="max-w-md text-center text-sm">
            Enter an identifier above to instantly build a complete picture across ShopSphere, Orchestrator, Workers, and Infrastructure logs.
          </p>
        </div>
      )}

      {hasResults && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 space-y-6">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
              <h3 className="font-bold text-slate-300 flex items-center gap-2 mb-4 pb-2 border-b border-slate-700">
                <Package size={16} className="text-emerald-400" /> ShopSphere Order
              </h3>
              <div className="space-y-3 text-sm">
                <div><span className="text-slate-500 block text-xs">Order ID</span><span className="font-mono">{query}</span></div>
                <div><span className="text-slate-500 block text-xs">Status</span><span className="text-amber-400 font-bold">PAYMENT_FAILED</span></div>
                <div><span className="text-slate-500 block text-xs">Customer</span><span>john.doe@example.com</span></div>
              </div>
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
              <h3 className="font-bold text-slate-300 flex items-center gap-2 mb-4 pb-2 border-b border-slate-700">
                <ShieldAlert size={16} className="text-red-400" /> Related Incident
              </h3>
              <div className="space-y-3 text-sm">
                <div><span className="text-slate-500 block text-xs">Incident ID</span><span className="font-mono text-blue-400 cursor-pointer hover:underline">INC-9942</span></div>
                <div><span className="text-slate-500 block text-xs">Status</span><span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded font-bold">OPEN</span></div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6 flex flex-col">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg flex-1 flex flex-col">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-700">
                <h3 className="font-bold text-slate-300 flex items-center gap-2">
                  <GitBranch size={16} className="text-indigo-400" /> Workflow Execution
                </h3>
                <button className="text-xs flex items-center gap-1 text-slate-400 hover:text-slate-200"><Share2 size={12}/> Share Graph</button>
              </div>
              
              <div className="flex-1 flex items-center justify-center bg-slate-900 rounded-lg border border-slate-700 relative p-4">
                {/* Simplified visual representation of the workflow */}
                <div className="flex flex-col items-center w-full">
                  <div className="bg-slate-800 border-2 border-emerald-500 px-4 py-2 rounded shadow-lg text-sm mb-4">Inventory Reservation</div>
                  <div className="w-0.5 h-6 bg-slate-600 mb-4"></div>
                  <div className="bg-red-500/20 border-2 border-red-500 px-4 py-2 rounded shadow-lg text-sm text-red-200 mb-4 animate-pulse">Payment Processing (FAILED)</div>
                  <div className="w-0.5 h-6 bg-slate-600 mb-4"></div>
                  <div className="bg-slate-800 border-2 border-slate-600 text-slate-500 px-4 py-2 rounded shadow-lg text-sm opacity-50">Fulfillment</div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg h-64 flex flex-col">
              <h3 className="font-bold text-slate-300 flex items-center gap-2 mb-4 pb-2 border-b border-slate-700">
                <Terminal size={16} className="text-emerald-400" /> Correlated Logs
              </h3>
              <div className="flex-1 overflow-y-auto bg-slate-900 rounded border border-slate-700 p-3 font-mono text-xs space-y-2">
                <div className="text-slate-400"><span className="text-slate-500">10:42:01</span> [ShopSphere] Order placed</div>
                <div className="text-slate-400"><span className="text-slate-500">10:42:02</span> [ControlPlane] Workflow started</div>
                <div className="text-slate-400"><span className="text-slate-500">10:42:05</span> [Worker-1] Payment processing initiated</div>
                <div className="text-red-400 bg-red-500/10 p-1 rounded"><span className="text-red-500">10:42:15</span> [Worker-1] ERROR: Payment Gateway Timeout</div>
                <div className="text-slate-400"><span className="text-slate-500">10:42:16</span> [ControlPlane] Task failed, triggering incident</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
              <h3 className="font-bold text-slate-300 flex items-center gap-2 mb-4 pb-2 border-b border-slate-700">
                <Activity size={16} className="text-purple-400" /> Infrastructure Metrics
              </h3>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Worker-1 CPU</span>
                    <span className="text-red-400 font-bold">98%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5">
                    <div className="bg-red-500 h-1.5 rounded-full" style={{ width: '98%' }}></div>
                  </div>
                </div>
                
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Payment API Latency</span>
                    <span className="text-red-400 font-bold">5400ms</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5">
                    <div className="bg-red-500 h-1.5 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
              <h3 className="font-bold text-slate-300 flex items-center gap-2 mb-4 pb-2 border-b border-slate-700">
                <FileText size={16} className="text-amber-400" /> Action Hub
              </h3>
              <div className="space-y-2">
                <button className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2 rounded text-sm transition-colors">Acknowledge Incident</button>
                <button className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2 rounded text-sm transition-colors">Retry Payment Task</button>
                <button className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2 rounded text-sm transition-colors">Cancel Order</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
