import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../client';
import { useAppStore } from '../../hooks/useAppStore';
import { extractData, extractItems, extractPagination } from '../utils';

export const useWorkflowExecutions = (filters: any) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['workflow-executions', tenantId, namespaceId, filters],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/workflow-executions', {
        params: { ...(namespaceId ? { namespaceId } : {}), ...filters },
        signal,
      });
      return {
        items: extractItems(response),
        ...extractPagination(response)
      };
    },
    enabled: !!namespaceId,
    refetchInterval: 5000,
  });
};

export const useWorkflowExecution = (executionId: string | undefined) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['workflow-execution', tenantId, namespaceId, executionId],
    queryFn: async ({ signal }) => {
      // NOTE: backend endpoint maps to /v1/workflow-executions/{id}
      const response = await apiClient.get(`/workflow-executions/${executionId}`, { signal });
      return extractData(response);
    },
    enabled: !!executionId,
  });
};

export const useWorkflowAnalytics = (namespaceId: string | undefined) => {
  const tenantId = useAppStore(state => state.tenantId);

  return useQuery({
    queryKey: ['workflow-analytics', tenantId, namespaceId],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/analytics/workflows', {
        params: { namespaceId },
        signal,
      });
      return extractData(response);
    },
    enabled: !!namespaceId,
    refetchInterval: 10000,
  });
};

