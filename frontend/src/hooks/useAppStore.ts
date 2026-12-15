import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AppState {
  themeMode: 'light' | 'dark';
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  tableDensity: 'compact' | 'standard' | 'comfortable';
  liveUpdateEnabled: boolean;
  tenantId: string;
  namespaceId: string;
  // Actions
  toggleTheme: () => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setTableDensity: (density: 'compact' | 'standard' | 'comfortable') => void;
  toggleLiveUpdate: () => void;
  setTenantId: (id: string) => void;
  setNamespaceId: (id: string) => void;
}

export const DEFAULT_PLATFORM_TENANT_ID =
  import.meta.env.VITE_PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';
export const DEFAULT_PLATFORM_NAMESPACE_ID =
  import.meta.env.VITE_PLATFORM_NAMESPACE_ID || '44444444-4444-4444-4444-444444444444';

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      themeMode: 'dark', // default to dark
      sidebarCollapsed: false,
      mobileNavOpen: false,
      tableDensity: 'standard',
      liveUpdateEnabled: true,
      tenantId: DEFAULT_PLATFORM_TENANT_ID,
      namespaceId: DEFAULT_PLATFORM_NAMESPACE_ID,
      toggleTheme: () => set((state) => ({ themeMode: state.themeMode === 'dark' ? 'light' : 'dark' })),
      setThemeMode: (mode) => set({ themeMode: mode }),
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      setTableDensity: (density) => set({ tableDensity: density }),
      toggleLiveUpdate: () => set((state) => ({ liveUpdateEnabled: !state.liveUpdateEnabled })),
      setTenantId: (id) => set({ tenantId: id }),
      setNamespaceId: (id) => set({ namespaceId: id }),
    }),
    {
      name: 'orchestrator-ui-storage', // unique name
      version: 2,
      migrate: (persistedState: any, version: number) => {
        if (!persistedState || version < 2) {
          return {
            ...(persistedState || {}),
            tenantId: DEFAULT_PLATFORM_TENANT_ID,
            namespaceId: DEFAULT_PLATFORM_NAMESPACE_ID,
          };
        }
        return persistedState;
      },
      partialize: (state) => ({ 
        themeMode: state.themeMode, 
        sidebarCollapsed: state.sidebarCollapsed,
        tableDensity: state.tableDensity,
        liveUpdateEnabled: state.liveUpdateEnabled,
        tenantId: state.tenantId,
        namespaceId: state.namespaceId
      }), // only persist these fields
    }
  )
);
