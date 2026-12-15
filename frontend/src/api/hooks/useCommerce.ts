import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchActiveOrders, fetchAllOrders, fetchActiveSessions, fetchOrderInvestigation, fetchOrderTimeline, fetchOrderWorkflow, cancelOrder, fetchCart, fetchCustomerSession, fetchSessionActivity, fetchAllPackages, fetchPackageDetails, fetchAllDeliveries, fetchDeliveryDetails, dispatchPackage } from '../commerce';
import { useAppStore } from '../../hooks/useAppStore';

export const useActiveOrders = () => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['active-orders', tenantId, namespaceId],
    queryFn: async () => {
      // Use fetchAllOrders if fetchActiveOrders does not return total count properly, 
      // but fetchAllOrders with filters might be better. Let's use fetchActiveOrders for now.
      const data = await fetchActiveOrders();
      return data; // commerce APIs usually return { data: [], total: X } or similar
    },
    refetchInterval: 5000,
  });
};

export const useActiveSessions = () => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['active-sessions', tenantId, namespaceId],
    queryFn: async () => {
      const data = await fetchActiveSessions();
      return data;
    },
    refetchInterval: 10000,
  });
};

export const useAllOrders = (filters: any = {}) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['all-orders', tenantId, namespaceId, filters],
    queryFn: async () => {
      const data = await fetchAllOrders(filters);
      return data;
    },
  });
};

export const useOrderInvestigation = (orderId: string | undefined) => {
  return useQuery({
    queryKey: ['order-details', orderId],
    queryFn: async () => {
      if (!orderId) throw new Error('orderId required');
      return fetchOrderInvestigation(orderId);
    },
    enabled: !!orderId,
  });
};

export const useOrderTimeline = (orderId: string | undefined) => {
  return useQuery({
    queryKey: ['order-timeline', orderId],
    queryFn: async () => {
      if (!orderId) throw new Error('orderId required');
      return fetchOrderTimeline(orderId);
    },
    enabled: !!orderId,
  });
};

export const useOrderWorkflow = (orderId: string | undefined) => {
  return useQuery({
    queryKey: ['order-workflow', orderId],
    queryFn: async () => {
      if (!orderId) throw new Error('orderId required');
      return fetchOrderWorkflow(orderId);
    },
    enabled: !!orderId,
    retry: false, // In case workflow doesn't exist
  });
};


export const useCancelOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, version, reason }: { orderId: string, version: number, reason?: string }) => 
      cancelOrder(orderId, { version, reason }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['order-details', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['order-timeline', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['order-workflow', variables.orderId] });
    }
  });
};

export const useCustomerCart = (sessionId: string | undefined) => {
  return useQuery({
    queryKey: ['cart', sessionId],
    queryFn: async () => {
      if (!sessionId) throw new Error('sessionId required');
      return fetchCart(sessionId);
    },
    enabled: !!sessionId,
    retry: false, // If cart doesn't exist, it might 404 or just return empty, don't retry endlessly
  });
};

export const useCustomerSession = (sessionId: string | undefined) => {
  return useQuery({
    queryKey: ['session', sessionId],
    queryFn: async () => {
      if (!sessionId) throw new Error('sessionId required');
      return fetchCustomerSession(sessionId);
    },
    enabled: !!sessionId,
  });
};

export const useSessionActivity = (sessionId: string | undefined) => {
  return useQuery({
    queryKey: ['session-activity', sessionId],
    queryFn: async () => {
      if (!sessionId) throw new Error('sessionId required');
      return fetchSessionActivity(sessionId);
    },
    enabled: !!sessionId,
  });
};

export const useAllPackages = (filters: any = {}) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['packages', tenantId, namespaceId, filters],
    queryFn: async () => {
      return fetchAllPackages(filters);
    },
  });
};

export const usePackageDetails = (packageId: string | undefined) => {
  return useQuery({
    queryKey: ['package', packageId],
    queryFn: async () => {
      if (!packageId) throw new Error('packageId required');
      return fetchPackageDetails(packageId);
    },
    enabled: !!packageId,
  });
};

export const useAllDeliveries = (filters: any = {}) => {
  const tenantId = useAppStore(state => state.tenantId);
  const namespaceId = useAppStore(state => state.namespaceId);

  return useQuery({
    queryKey: ['deliveries', tenantId, namespaceId, filters],
    queryFn: async () => {
      return fetchAllDeliveries(filters);
    },
  });
};

export const useDeliveryDetails = (trackingId: string | undefined) => {
  return useQuery({
    queryKey: ['delivery', trackingId],
    queryFn: async () => {
      if (!trackingId) throw new Error('trackingId required');
      return fetchDeliveryDetails(trackingId);
    },
    enabled: !!trackingId,
  });
};

export const useDispatchPackage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { orderId: string, packageId: string, trackingId: string }) => dispatchPackage(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['delivery', variables.trackingId] });
      queryClient.invalidateQueries({ queryKey: ['package', variables.packageId] });
    },
  });
};
