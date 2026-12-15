import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '../../hooks/useAppStore';
import { fetchSystemDiagnostics, fetchHighAvailabilityStatus, fetchQueueMetrics, fetchHealthScore } from '../system';
import { fetchWorkerAnalytics, fetchHistoricalAnalytics, fetchAlerts } from '../analytics';
import { getWorkers } from '../workers';
import { fetchApiMetrics, fetchInfrastructureHealth, fetchDatabaseAnalytics, fetchSlaAnalytics } from '../analytics';
import { getDependencyMap } from '../observability';

export const useSystemDiagnostics = () => {
  return useQuery({
    queryKey: ['system-diagnostics'],
    queryFn: fetchSystemDiagnostics,
    refetchInterval: 30000,
  });
};

export const useHighAvailabilityStatus = () => {
  return useQuery({
    queryKey: ['system-ha'],
    queryFn: fetchHighAvailabilityStatus,
    refetchInterval: 15000,
  });
};

export const useQueueMetrics = () => {
  return useQuery({
    queryKey: ['system-queues'],
    queryFn: fetchQueueMetrics,
    refetchInterval: 10000,
  });
};

export const useHealthScore = () => {
  return useQuery({
    queryKey: ['system-health-score'],
    queryFn: fetchHealthScore,
    refetchInterval: 60000,
  });
};

export const useWorkerAnalytics = () => {
  return useQuery({
    queryKey: ['workers-analytics'],
    queryFn: fetchWorkerAnalytics,
    refetchInterval: 15000,
  });
};

export const useHistoricalAnalytics = (granularity: string = 'daily') => {
  const namespaceId = useAppStore(state => state.namespaceId);
  return useQuery({
    queryKey: ['analytics-historical', namespaceId, granularity],
    queryFn: async () => {
      if (!namespaceId) return [];
      return fetchHistoricalAnalytics(namespaceId, granularity);
    },
    enabled: !!namespaceId,
    refetchInterval: 60000,
  });
};

export const useWorkerList = () => {
  const namespaceId = useAppStore(state => state.namespaceId);
  return useQuery({
    queryKey: ['workers', namespaceId],
    queryFn: async () => {
      // Workers might be platform-global or namespace-scoped depending on the backend,
      // but getWorkers allows passing namespaceId. We pass it if needed.
      return getWorkers();
    },
    refetchInterval: 10000,
  });
};

export const useApiMetrics = () => {
  return useQuery({
    queryKey: ['observability-api-metrics'],
    queryFn: fetchApiMetrics,
    refetchInterval: 10000,
  });
};

export const useInfrastructureHealth = () => {
  return useQuery({
    queryKey: ['observability-infrastructure-health'],
    queryFn: fetchInfrastructureHealth,
    refetchInterval: 15000,
  });
};

export const useDatabaseAnalytics = () => {
  return useQuery({
    queryKey: ['observability-database'],
    queryFn: fetchDatabaseAnalytics,
    refetchInterval: 30000,
  });
};

export const useSlaAnalytics = () => {
  const namespaceId = useAppStore(state => state.namespaceId);
  return useQuery({
    queryKey: ['observability-sla', namespaceId],
    queryFn: async () => {
      if (!namespaceId) return null;
      return fetchSlaAnalytics(namespaceId);
    },
    enabled: !!namespaceId,
    refetchInterval: 60000,
  });
};

export const useDependencyMap = () => {
  return useQuery({
    queryKey: ['observability-dependencies'],
    queryFn: getDependencyMap,
    retry: 1, // Only retry once as we expect it might 404/500 if missing
    refetchInterval: 60000,
  });
};

export const useAllAlerts = (page = 0, size = 100) => {
  return useQuery({
    queryKey: ['observability-all-alerts', page, size],
    queryFn: () => fetchAlerts(page, size),
    refetchInterval: 15000,
  });
};
