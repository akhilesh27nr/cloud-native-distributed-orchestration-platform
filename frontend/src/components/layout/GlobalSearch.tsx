import React, { useState, useEffect, useRef } from 'react';
import { Search, Command, X, ArrowRight, History, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGlobalSearch, useSearchSuggestions } from '../../hooks/useGlobalSearch';
import { useAppStore } from '../../hooks/useAppStore';
import { apiClient } from '../../api/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function GlobalSearch({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const { namespaceId } = useAppStore();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
      setDebouncedQuery('');
    }
  }, [isOpen]);

  const { data: searchData, isLoading } = useGlobalSearch(debouncedQuery, namespaceId || undefined);
  const { data: suggestions } = useSearchSuggestions(debouncedQuery);

  const { data: history } = useQuery({
    queryKey: ['search-history'],
    queryFn: async () => {
      const res = await apiClient.get('/analytics/search/history?size=5');
      return res.data.content;
    },
    enabled: isOpen && query.length === 0
  });

  const saveHistoryMutation = useMutation({
    mutationFn: async (result: any) => {
      await apiClient.post('/analytics/search/history', {
        searchQuery: result.title || result.id,
        resourceType: result.type
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['search-history'] })
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-slate-900/80 backdrop-blur-sm">
      <div className="bg-slate-800 border border-slate-700 w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[80vh]">
        <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-700 shrink-0">
          <Search size={20} className="text-slate-400" />
          <input 
            ref={inputRef}
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders, customers, workflows, tasks... (Cmd+K)" 
            className="flex-1 bg-transparent border-none text-slate-100 text-lg focus:outline-none placeholder:text-slate-500"
          />
          <div className="flex gap-2 shrink-0">
            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-mono text-slate-400 bg-slate-900 border border-slate-700 rounded">
              <Command size={12} /> K
            </kbd>
            <button onClick={onClose} className="p-1 hover:bg-slate-700 text-slate-400 rounded-md">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto custom-scrollbar flex-1">
          {isLoading && query.length >= 2 && (
            <div className="p-8 text-center text-slate-400 animate-pulse">Searching enterprise platforms...</div>
          )}
          
          {!isLoading && searchData?.items?.length === 0 && query.length >= 2 && (
            <div className="p-8 text-center text-slate-500">No results found for "{query}"</div>
          )}

          {/* Suggestions */}
          {!isLoading && suggestions && suggestions.length > 0 && query.length >= 2 && (
             <div className="p-2 border-b border-slate-700/50 bg-slate-800/50">
                <div className="px-3 py-1 text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <Sparkles size={12}/> Suggestions
                </div>
                <div className="flex flex-wrap gap-2 p-2">
                  {suggestions.map((s: any, idx: number) => (
                    <button 
                      key={idx}
                      onClick={() => setQuery(s.id || s.text)}
                      className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-full text-sm text-slate-300 transition-colors"
                    >
                      <span className="opacity-50 mr-1 font-mono text-xs">{s.type}</span>
                      {s.text}
                    </button>
                  ))}
                </div>
             </div>
          )}

          {/* Search History */}
          {query.length === 0 && history && history.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                <div className="flex items-center gap-2"><History size={12}/> Recent Searches</div>
                <button 
                  onClick={() => apiClient.delete('/analytics/search/history').then(() => queryClient.invalidateQueries({ queryKey: ['search-history'] }))}
                  className="text-slate-400 hover:text-slate-300 transition-colors"
                >
                  Clear
                </button>
              </div>
              {history.map((h: any) => (
                <button
                  key={h.id}
                  onClick={() => setQuery(h.searchQuery)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-700/50 text-left group transition-colors"
                >
                  <History size={16} className="text-slate-500" />
                  <span className="text-slate-300">{h.searchQuery}</span>
                  <span className="text-xs text-slate-500 font-mono ml-auto">{h.resourceType}</span>
                </button>
              ))}
            </div>
          )}

          {/* Results */}
          {!isLoading && searchData?.items && searchData.items.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-2 flex justify-between items-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Results</span>
                <button onClick={() => {
                  navigate(`/operations/search?q=${encodeURIComponent(query)}`);
                  onClose();
                }} className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
                  Advanced Search <ArrowRight size={12}/>
                </button>
              </div>
              {searchData.items.map((result: any, idx: number) => (
                <button
                  key={`${result.type}-${result.id}-${idx}`}
                  onClick={() => {
                    saveHistoryMutation.mutate(result);
                    // Open Unified Investigation if it's an order or workflow, otherwise generic route
                    if (result.type === 'ORDER' || result.type === 'WORKFLOW') {
                       navigate(`/operations/investigate?id=${result.id}&type=${result.type}`);
                    } else {
                       navigate(result.route);
                    }
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-slate-700/50 text-left group transition-colors"
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-900 text-cyan-400 border border-slate-700 min-w-[80px] text-center">
                        {result.type}
                      </span>
                      <span className="text-slate-200 font-medium">{result.title}</span>
                    </div>
                    <span className="text-sm text-slate-400 mt-1">{result.subtitle}</span>
                  </div>
                  <ArrowRight size={16} className="text-slate-500 group-hover:text-cyan-400 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-x-1 shrink-0" />
                </button>
              ))}
            </div>
          )}
          
          {query.length < 2 && (!history || history.length === 0) && (
            <div className="p-6 text-center text-sm text-slate-500">
              Type at least 2 characters to search across Control Plane and ShopSphere.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
