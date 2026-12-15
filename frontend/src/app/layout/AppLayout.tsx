import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { 
  Activity, Users, ShoppingCart, Share2, 
  Settings, ShieldAlert, ShieldCheck, FileText, Server, Monitor, Sun, Moon, Menu, User, BrainCircuit, BarChart3, Bell, Network
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '../../hooks/useAppStore';
import { useAuth } from '../providers/AuthProvider';
import { useGlobalEventsContext } from '../providers/GlobalEventsProvider';
import { CommandPalette } from '../../components/layout/CommandPalette';
import { NotificationDropdown } from '../../components/layout/NotificationDropdown';
import { ConnectionBadge } from '../../components/layout/ConnectionBadge';
import { fetchTenants, type Tenant } from '../../api/tenants';

export function AppLayout() {
  const { sidebarCollapsed, setSidebarCollapsed, mobileNavOpen, setMobileNavOpen, themeMode, toggleTheme, namespaceId, setNamespaceId, tenantId, setTenantId } = useAppStore();
  const { operatorName, operatorUsername, roles, logout } = useAuth();
  const { connectionState, lastEventAt, reconnectAttempts, reconnect } = useGlobalEventsContext();
  const location = useLocation();
  const queryClient = useQueryClient();
  
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [namespaces, setNamespaces] = useState<{id: string, key?: string, name: string}[]>([]);
  const [namespacesLoading, setNamespacesLoading] = useState(true);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const autoPreferredShopRef = React.useRef(false);

  const env = import.meta.env.VITE_ENVIRONMENT || 'production';

  useEffect(() => {
    let active = true;
    const loadContexts = async () => {
      setNamespacesLoading(true);
      try {
        const { apiClient } = await import('../../api/client');
        const [nsRes, tenRes] = await Promise.all([
          apiClient.get('/namespaces'),
          fetchTenants(0, 100)
        ]);
        if (!active) return;

        const nsList = Array.isArray(nsRes.data) ? nsRes.data : (nsRes.data?.items || []);
        setNamespaces(nsList);

        if (nsList.length > 0) {
          const shopNs = nsList.find((n: any) => n.key === 'shopsphere-alpha' || n.name === 'ShopSphere Namespace');
          const currentMatches = namespaceId && nsList.find((n: any) => n.id === namespaceId);
          if (!currentMatches) {
            setNamespaceId((shopNs || nsList[0]).id);
          } else if (
            !autoPreferredShopRef.current &&
            shopNs &&
            namespaceId === '44444444-4444-4444-4444-444444444444' &&
            shopNs.id !== namespaceId
          ) {
            setNamespaceId(shopNs.id);
          }
          autoPreferredShopRef.current = true;
        }

        if (tenRes && tenRes.items) {
          setTenants(tenRes.items);
          const tenantMatches = tenantId && tenRes.items.find(t => t.id === tenantId);
          if (!tenantMatches && tenRes.items.length > 0) {
            const alphaTenant = tenRes.items.find(t => t.key === 'tenant-alpha' || t.id === '11111111-1111-1111-1111-111111111111');
            setTenantId((alphaTenant || tenRes.items[0]).id);
          }
        }
      } catch (err) {
        console.error('Failed to fetch contexts', err);
      } finally {
        if (active) setNamespacesLoading(false);
      }
    };
    loadContexts();
    return () => { active = false; };
  }, [namespaceId, setNamespaceId, tenantId, setTenantId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(open => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleTenantChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTenant = e.target.value;
    setNamespaces([]);
    setNamespaceId('');
    setTenantId(newTenant);
    queryClient.clear(); // Clear cache on tenant change
  };

  const handleNamespaceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    autoPreferredShopRef.current = true;
    const newNamespace = e.target.value;
    setNamespaceId(newNamespace);
    queryClient.invalidateQueries(); // Clear cache on namespace change
  };

  const navigation = [
    { section: 'Overview', items: [
      { name: 'Business Intelligence', path: '/operations/analytics', icon: <BarChart3 size={18} /> },
      { name: 'AI Insights', path: '/operations/insights', icon: <BrainCircuit size={18} /> },
      { name: 'Operator Action Center', path: '/operations/action-center', icon: <Activity size={18} /> },
      { name: 'Notification Center', path: '/operations/notifications', icon: <Bell size={18} /> },
      { name: 'Operations Dashboard', path: '/dashboard', icon: <Monitor size={18} /> },
      { name: 'Live Activity', path: '/live-activity', icon: <Activity size={18} /> },
    ]},
    { section: 'Customers', items: [
      { name: 'Live Customers', path: '/customers/live', icon: <Users size={18} /> },
    ]},
    { section: 'Commerce', items: [
      { name: 'Orders', path: '/orders', icon: <ShoppingCart size={18} /> },
    ]},
    { section: 'Orchestration', items: [
      { name: 'Workflow Executions', path: '/orchestration/workflows', icon: <Share2 size={18} /> },
      { name: 'Task Executions', path: '/orchestration/tasks', icon: <FileText size={18} /> },
    ]},
    { section: 'Infrastructure', roles: ['ADMIN', 'PLATFORM_ADMIN', 'OPERATOR'], items: [
      { name: 'Production Readiness', path: '/infrastructure/readiness', icon: <ShieldAlert size={18} /> },
      { name: 'Workers', path: '/infrastructure/workers', icon: <Server size={18} /> },
      { name: 'Service Topology', path: '/infrastructure', icon: <Activity size={18} /> },
    ]},
    { section: 'Observability', roles: ['ADMIN', 'PLATFORM_ADMIN', 'OPERATOR'], items: [
      { name: 'System Health', path: '/observability/dashboard', icon: <Activity size={18} /> },
      { name: 'Worker Fleet', path: '/observability/workers', icon: <Server size={18} /> },
      { name: 'Failure Intel', path: '/observability/failure-intelligence', icon: <ShieldAlert size={18} /> },
      { name: 'Alerts', path: '/security/alerts', icon: <ShieldAlert size={18} /> },
      { name: 'Incidents', path: '/observability/incidents', icon: <ShieldAlert size={18} /> },
      { name: 'Logs', path: '/observability/logs', icon: <FileText size={18} /> },
    ]},
    { section: 'Security', roles: ['ADMIN', 'SECURITY_ADMIN', 'PLATFORM_ADMIN'], items: [
      { name: 'Cybersecurity', path: '/security', icon: <ShieldAlert size={18} /> },
      { name: 'Data Governance', path: '/security/governance', icon: <ShieldCheck size={18} /> },
      { name: 'Settings', path: '/settings', icon: <Settings size={18} /> },
    ]}
  ];

  const hasAccess = (requiredRoles?: string[]) => {
    if (!requiredRoles || requiredRoles.length === 0) return true;
    return requiredRoles.some(req => roles.some(userRole => userRole.toUpperCase() === req.toUpperCase()));
  };

  const envColor = env.toLowerCase() === 'production' ? 'bg-rose-500' : 'bg-emerald-500';

  return (
    <div className="app-layout">
      {/* Mobile overlay */}
      {mobileNavOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`app-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileNavOpen ? 'mobile-open' : ''} z-50 transition-all duration-300 ease-in-out`}>
        <div className="app-sidebar-header flex items-center justify-between" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{cursor: 'pointer'}}>
          <span className="truncate">{sidebarCollapsed ? 'SOC' : 'SHOPSPHERE SOC'}</span>
        </div>
        
        <nav className="app-sidebar-nav overflow-y-auto">
          {navigation.filter(group => hasAccess(group.roles)).map((group) => (
            <div key={group.section}>
              {!sidebarCollapsed && <div className="nav-section-title">{group.section}</div>}
              {group.items.map((item) => {
                const isActive = location.pathname === item.path || (item.path !== '/' && item.path !== '/dashboard' && location.pathname.startsWith(item.path));
                return (
                  <Link 
                    key={item.name} 
                    to={item.path} 
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    title={sidebarCollapsed ? item.name : undefined}
                    onClick={() => setMobileNavOpen(false)}
                  >
                    {item.icon}
                    {!sidebarCollapsed && <span>{item.name}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="app-main flex flex-col min-h-0 min-w-0">
        {/* Global Header */}
        <header className="app-header flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] z-30">
          <div className="flex items-center gap-4 flex-1">
            <button 
              className="lg:hidden text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
            >
              <Menu size={20} />
            </button>
            
            <div className={`text-[10px] font-bold px-2 py-0.5 rounded text-white ${envColor} uppercase tracking-wider`}>
              {env}
            </div>

            <div className="hidden md:flex items-center gap-2">
              <select 
                className="header-search bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded px-2 py-1 text-sm focus:border-[var(--accent-primary)] focus:outline-none w-32"
                value={tenantId || ''}
                onChange={handleTenantChange}
                title="Tenant"
              >
                {tenants.length === 0 && <option value="">Loading Tenants...</option>}
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>{t.displayName}</option>
                ))}
              </select>

              <select 
                className="header-search bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded px-2 py-1 text-sm focus:border-[var(--accent-primary)] focus:outline-none w-44"
                value={namespaceId || ''}
                onChange={handleNamespaceChange}
                title="Namespace"
              >
                {namespaces.length === 0 && (
                  <option value="">{namespacesLoading ? 'Loading Namespaces...' : 'No Namespaces'}</option>
                )}
                {namespaces.map((ns) => (
                  <option key={ns.id} value={ns.id}>{ns.name}</option>
                ))}
              </select>
            </div>

            <input 
              type="text" 
              className="header-search hidden sm:block flex-1 max-w-md bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded px-3 py-1 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
              placeholder="Search... (Ctrl+K)" 
              onFocus={() => setIsSearchOpen(true)}
              readOnly
            />
          </div>
          
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:block">
              <ConnectionBadge state={connectionState} reconnectAttempts={reconnectAttempts} />
            </div>
            
            <div className="flex items-center border-l border-[var(--border-subtle)] pl-3 gap-2">
              <button onClick={toggleTheme} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors p-1" title="Toggle Theme">
                {themeMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <NotificationDropdown />
            </div>
            
            <div className="flex items-center gap-3 border-l border-[var(--border-subtle)] pl-3">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-bold text-[var(--text-primary)] leading-tight">{operatorName || operatorUsername}</span>
                <span className="text-[10px] text-[var(--text-secondary)] leading-tight uppercase tracking-wide">
                  {['PLATFORM_ADMIN', 'OPERATOR', 'VIEWER'].find((r) => roles.some((ur) => ur.toUpperCase() === r)) || roles[0] || 'Operator'}
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] flex items-center justify-center font-bold border border-[var(--accent-primary)]/50">
                {operatorName ? operatorName.charAt(0).toUpperCase() : <User size={16} />}
              </div>
              
              <button 
                onClick={logout}
                className="text-xs text-[var(--text-secondary)] hover:text-rose-400 border border-[var(--border-subtle)] hover:border-rose-400/50 px-2 py-1 rounded transition-colors ml-1"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {connectionState === 'OFFLINE' && (
          <div className="bg-rose-500 text-white text-sm px-4 py-2 flex items-center justify-between shadow-lg z-20">
            <div className="flex items-center gap-2 font-medium">
              <ShieldAlert size={16} />
              <span>Connection lost. Working offline. Retrying...</span>
            </div>
            <button 
              onClick={reconnect}
              className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded text-xs font-bold transition-colors"
            >
              Reconnect Now
            </button>
          </div>
        )}

        <div className="app-content flex-1 overflow-y-auto bg-[var(--bg-primary)] p-4 lg:p-6 relative">
          <Outlet />
        </div>
      </main>
      <CommandPalette isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  );
}
