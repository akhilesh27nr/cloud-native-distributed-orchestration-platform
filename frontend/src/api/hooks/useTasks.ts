import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { useAppStore } from '../../hooks/useAppStore';
import { useNotificationStore } from '../../hooks/useNotificationStore';
import { extractData, extractItems, extractPagination } from '../utils';

export const useTaskExecutions = (filters: any) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['task-executions', tenantId, namespaceId, filters],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/task-executions', {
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

export const useTaskExecution = (executionId: string | undefined) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['task-execution', tenantId, namespaceId, executionId],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get(`/task-executions/${executionId}`, { signal });
      return extractData(response);
    },
    enabled: !!executionId,
  });
};

export const useCancelTask = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (executionId: string) => {
      await apiClient.post(`/task-executions/${executionId}/cancel`);
    },
    onSuccess: (_, executionId) => {
      queryClient.invalidateQueries({ queryKey: ['task-execution', tenantId, namespaceId, executionId] });
      queryClient.invalidateQueries({ queryKey: ['task-executions', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Task execution cancelled successfully',
      });
    },
  });
};

export const useRetryTask = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (executionId: string) => {
      await apiClient.post(`/task-executions/${executionId}/retry`);
    },
    onSuccess: (_, executionId) => {
      queryClient.invalidateQueries({ queryKey: ['task-execution', tenantId, namespaceId, executionId] });
      queryClient.invalidateQueries({ queryKey: ['task-executions', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Task execution retried successfully',
      });
    },
  });
};

export const useReplayTask = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (executionId: string) => {
      const response = await apiClient.post(`/task-executions/${executionId}/replay`);
      return extractData(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-executions', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Task execution replayed successfully',
      });
    },
  });
};

export const useSkipTask = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (executionId: string) => {
      await apiClient.post(`/task-executions/${executionId}/skip`);
    },
    onSuccess: (_, executionId) => {
      queryClient.invalidateQueries({ queryKey: ['task-execution', tenantId, namespaceId, executionId] });
      queryClient.invalidateQueries({ queryKey: ['task-executions', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Task execution skipped successfully',
      });
    },
  });
};
