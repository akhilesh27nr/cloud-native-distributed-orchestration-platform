import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../client';
import { useAppStore } from '../../hooks/useAppStore';
import { extractItems, extractPagination } from '../utils';

export const useWorkers = (filters: any = {}) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['workers', tenantId, namespaceId, filters],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/workers', {
        params: filters,
        signal,
      });
      return {
        items: extractItems(response),
        ...extractPagination(response)
      };
    },
    refetchInterval: 5000,
  });
};
