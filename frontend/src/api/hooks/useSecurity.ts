import { useQuery } from '@tanstack/react-query';
import { fetchAuditEvents } from '../audit';
import { useAppStore } from '../../hooks/useAppStore';

export const useAuditEvents = (filters?: any, size = 10) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['audit-events', tenantId, namespaceId, filters],
    queryFn: async () => {
      const data = await fetchAuditEvents(0, size, { ...filters, namespaceId });
      return data;
    },
    enabled: !!namespaceId,
    refetchInterval: 15000,
  });
};
