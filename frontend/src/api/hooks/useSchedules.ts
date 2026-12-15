import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { useAppStore } from '../../hooks/useAppStore';
import { useNotificationStore } from '../../hooks/useNotificationStore';
import { extractData, extractItems, extractPagination } from '../utils';

export const useSchedules = (filters: any) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['schedules', tenantId, namespaceId, filters],
    queryFn: async ({ signal }) => {
      const response = await apiClient.get('/schedules', {
        params: filters,
        signal,
      });
      return {
        items: extractItems(response),
        ...extractPagination(response)
      };
    },
    refetchInterval: 10000,
  });
};

export const useCreateSchedule = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post('/schedules', data);
      return extractData(response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedules', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Schedule created successfully',
      });
    },
  });
};

export const useToggleSchedule = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string, enabled: boolean }) => {
      const response = await apiClient.put(`/schedules/${id}/toggle`, null, {
        params: { enabled }
      });
      return extractData(response);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['schedules', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: `Schedule ${variables.enabled ? 'resumed' : 'paused'} successfully`,
      });
    },
  });
};

export const useDeleteSchedule = () => {
  const queryClient = useQueryClient();
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/schedules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedules', tenantId, namespaceId] });
      useNotificationStore.getState().addNotification({
        type: 'success',
        message: 'Schedule deleted successfully',
      });
    },
  });
};

