import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Filter, ArrowRight, Loader } from 'lucide-react';
import { useGlobalSearch } from '../../hooks/useGlobalSearch';
import { useAppStore } from '../../hooks/useAppStore';

export function AdvancedSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const { namespaceId } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      if (query) {
        setSearchParams({ q: query });
      } else {
        setSearchParams({});
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [query, setSearchParams]);

  const { data, isLoading } = useGlobalSearch(debouncedQuery, namespaceId || undefined);

  return (
    <div className="p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-3">
            <Search className="text-cyan-400" />
            Enterprise Search
          </h1>
          <p className="text-slate-400 mt-2">
            Search across all operational resources, workflows, customers, and incidents.
          </p>
        </div>

        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 text-slate-500" size={20} />
            <input 
              type="text"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-10 pr-4 text-slate-200 focus:outline-none focus:border-cyan-500"
              placeholder="Search by ID, Customer Name, Correlation ID..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <button className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-200 flex items-center gap-2">
            <Filter size={18} />
            Filters
          </button>
        </div>

        <div className="space-y-4">
          {isLoading && (
            <div className="flex items-center justify-center p-12 text-slate-400">
              <Loader className="animate-spin mr-2" /> Searching...
            </div>
          )}

          {!isLoading && data?.items && data.items.length === 0 && debouncedQuery.length > 1 && (
            <div className="bg-slate-800 rounded-xl p-12 border border-slate-700 text-center text-slate-400">
              No results found for "{debouncedQuery}". Try refining your search.
            </div>
          )}

          {!isLoading && data?.items && data.items.length > 0 && (
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
                <h2 className="text-lg font-semibold text-slate-200">Results ({data.totalItems})</h2>
              </div>
              <div className="divide-y divide-slate-700/50">
                {data.items.map((item, idx) => (
                  <div key={idx} className="p-4 hover:bg-slate-700/30 transition-colors flex items-center justify-between group">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-cyan-400 border border-slate-700 text-xs font-mono">
                          {item.type}
                        </span>
                        <span className="text-slate-200 font-medium">{item.title}</span>
                      </div>
                      <span className="text-slate-400 text-sm">{item.subtitle}</span>
                    </div>
                    <button 
                      onClick={() => {
                        if (item.type === 'ORDER' || item.type === 'WORKFLOW') {
                          navigate(`/operations/investigate?id=${item.id}&type=${item.type}`);
                        } else {
                          navigate(item.route);
                        }
                      }}
                      className="p-2 text-slate-400 hover:text-cyan-400 hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      <ArrowRight size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
