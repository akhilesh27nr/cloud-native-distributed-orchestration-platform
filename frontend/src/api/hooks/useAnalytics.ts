import { useQuery } from '@tanstack/react-query';
import { 
  fetchQueueAnalytics, 
  fetchSlaAnalytics, 
  fetchGlobalSearch,
  fetchWorkflowAnalytics, 
  fetchFunnelAnalytics, 
  fetchFulfillmentAnalytics, 
  fetchWorkerAnalytics 
} from '../analytics';
import type { SearchResult } from '../analytics';
import { useAppStore } from '../../hooks/useAppStore';

export const useQueueAnalytics = () => {
  return useQuery({
    queryKey: ['queue-analytics'],
    queryFn: fetchQueueAnalytics,
    staleTime: 5000,
  });
};

export const useSlaAnalytics = () => {
  const { namespaceId } = useAppStore();
  
  return useQuery({
    queryKey: ['sla-analytics', namespaceId],
    queryFn: () => fetchSlaAnalytics(namespaceId!),
    enabled: !!namespaceId,
    staleTime: 30000,
  });
};

export const useGlobalSearch = (query: string) => {
  const { namespaceId } = useAppStore();
  
  return useQuery<SearchResult[]>({
    queryKey: ['global-search', namespaceId, query],
    queryFn: () => {
      return fetchGlobalSearch(namespaceId!, query).then(res => {
         if ((res as any).items) {
           return (res as any).items;
         }
         return res;
      });
    },
    enabled: !!namespaceId && query.length > 0,
    staleTime: 60000,
  });
};

export const useWorkflowAnalytics = () => {
  const { namespaceId } = useAppStore();
  return useQuery({
    queryKey: ['workflow-analytics', namespaceId],
    queryFn: () => fetchWorkflowAnalytics(namespaceId!),
    enabled: !!namespaceId,
    staleTime: 10000,
  });
};

export const useFunnelAnalytics = () => {
  return useQuery({
    queryKey: ['funnel-analytics'],
    queryFn: fetchFunnelAnalytics,
    staleTime: 30000,
  });
};

export const useFulfillmentAnalytics = () => {
  return useQuery({
    queryKey: ['fulfillment-analytics'],
    queryFn: fetchFulfillmentAnalytics,
    staleTime: 30000,
  });
};

export const useWorkerAnalytics = () => {
  return useQuery({
    queryKey: ['worker-analytics'],
    queryFn: fetchWorkerAnalytics,
    staleTime: 10000,
  });
};
