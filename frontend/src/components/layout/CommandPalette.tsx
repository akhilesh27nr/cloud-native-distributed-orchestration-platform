import React, { useState, useEffect, useRef } from 'react';
import { Search, Command, X, ArrowRight, Layers, LayoutDashboard, ShoppingCart, Server, Settings, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchGlobalSearch } from '../../api/analytics';
import { useAppStore } from '../../hooks/useAppStore';
import { useAuth } from '../../app/providers/AuthProvider';

interface StaticCommand {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  route?: string;
  action?: () => void;
  roles?: string[];
}

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { namespaceId } = useAppStore();
  const { roles } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const staticCommands: StaticCommand[] = [
    { id: 'nav-dashboard', title: 'Dashboard', subtitle: 'Go to overview', icon: LayoutDashboard, route: '/' },
    { id: 'nav-orders', title: 'Orders', subtitle: 'View customer orders', icon: ShoppingCart, route: '/orders' },
    { id: 'nav-workflows', title: 'Workflows', subtitle: 'View orchestrations', icon: Activity, route: '/orchestration/workflows' },
    { id: 'nav-workers', title: 'Workers', subtitle: 'View infrastructure workers', icon: Server, route: '/infrastructure/workers' },
    { id: 'nav-settings', title: 'Platform Settings', subtitle: 'Manage configuration', icon: Settings, route: '/operations/platform', roles: ['admin'] },
  ];

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      setSelectedIndex(0);
    } else {
      setQuery('');
      setDebouncedQuery('');
    }
  }, [isOpen]);

  const { data: searchResults, isLoading } = useQuery({
    queryKey: ['global-search', namespaceId, debouncedQuery],
    queryFn: () => fetchGlobalSearch(namespaceId, debouncedQuery),
    enabled: debouncedQuery.length > 2 && isOpen
  });

  const filteredCommands = staticCommands.filter(cmd => {
    if (cmd.roles && !cmd.roles.some(r => roles.includes(r))) return false;
    if (debouncedQuery.length > 0) {
      return cmd.title.toLowerCase().includes(debouncedQuery.toLowerCase());
    }
    return true;
  });

  const combinedResults: any[] = React.useMemo(() => [
    ...(debouncedQuery.length > 0 ? filteredCommands : staticCommands.filter(c => !c.roles || c.roles.some(r => roles.includes(r)))),
    ...(searchResults || []).map((r: any) => ({
      id: `${r.type}-${r.id}`,
      title: r.title,
      subtitle: r.subtitle,
      icon: Layers,
      route: r.route,
      isSearch: true,
      type: r.type
    }))
  ], [debouncedQuery, filteredCommands, searchResults, roles]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [combinedResults.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, combinedResults.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selected = combinedResults[selectedIndex];
        if (selected) {
          if (selected.route) navigate(selected.route);
          else if (selected.action) selected.action();
          onClose();
        }
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, combinedResults, navigate, onClose]);

  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.children[selectedIndex] as HTMLElement;
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-slate-900/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-slate-800 border border-slate-700 w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-700">
          <Search size={20} className="text-slate-400" />
          <input 
            ref={inputRef}
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders, customers, workflows, or type a command... (Cmd+K)" 
            className="flex-1 bg-transparent border-none text-slate-100 text-lg focus:outline-none placeholder:text-slate-500"
            aria-activedescendant={combinedResults[selectedIndex]?.id}
          />
          <div className="flex gap-2">
            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-mono text-slate-400 bg-slate-900 border border-slate-700 rounded">
              <Command size={12} /> K
            </kbd>
            <button onClick={onClose} className="p-1 hover:bg-slate-700 text-slate-400 rounded-md" aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar" ref={listRef} role="listbox">
          {isLoading && query.length > 2 && (
            <div className="p-8 text-center text-slate-400 animate-pulse">Searching enterprise platforms...</div>
          )}
          
          {!isLoading && combinedResults.length === 0 && (
            <div className="p-8 text-center text-slate-500">No results found for "{query}"</div>
          )}

          {!isLoading && combinedResults.length > 0 && (
            <div className="p-2">
              {combinedResults.map((result, idx) => {
                const isSelected = idx === selectedIndex;
                const Icon = result.icon;
                return (
                  <button
                    key={result.id}
                    id={result.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      if (result.route) navigate(result.route);
                      else if (result.action) result.action();
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center justify-between p-3 rounded-lg text-left group transition-colors ${isSelected ? 'bg-slate-700' : 'hover:bg-slate-700/50'}`}
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        {result.isSearch ? (
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-900 text-cyan-400 border border-slate-700">
                            {result.type}
                          </span>
                        ) : (
                          <Icon size={16} className={isSelected ? 'text-cyan-400' : 'text-slate-400'} />
                        )}
                        <span className="text-slate-200 font-medium">{result.title}</span>
                      </div>
                      <span className={`text-sm mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>{result.subtitle}</span>
                    </div>
                    <ArrowRight size={16} className={`${isSelected ? 'text-cyan-400 opacity-100' : 'text-slate-500 opacity-0'} transition-all transform ${isSelected ? 'translate-x-1' : ''}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
