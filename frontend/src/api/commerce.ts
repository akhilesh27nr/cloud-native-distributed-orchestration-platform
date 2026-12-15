import axios from 'axios';
import { useAppStore } from '../hooks/useAppStore';
import { keycloak } from '../app/providers/AuthProvider';

const COMMERCE_API_BASE = import.meta.env.VITE_COMMERCE_API_BASE_URL || 'http://localhost:3001/api/v1';

export const commerceClient = axios.create({
  baseURL: COMMERCE_API_BASE,
  withCredentials: true,
  timeout: 10000,
});

commerceClient.interceptors.request.use((config) => {
  const state = useAppStore.getState();
  if (state.tenantId) {
    config.headers['X-Tenant-ID'] = state.tenantId;
  }
  if (state.namespaceId) {
    config.headers['X-Namespace-ID'] = state.namespaceId;
  }
  if (keycloak.token) {
    config.headers['Authorization'] = `Bearer ${keycloak.token}`;
  }
  return config;
});

import { useNotificationStore } from '../hooks/useNotificationStore';

commerceClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (error.response?.status !== 401 && error.response?.status !== 403) {
      useNotificationStore.getState().addNotification({
        type: 'error',
        message: error.response?.data?.message || error.message || 'An unexpected commerce API error occurred.',
      });
    }

    return Promise.reject(error);
  }
);

export const fetchActiveSessions = async () => {
  const { data } = await commerceClient.get('/sessions/active');
  return data;
};

export const fetchActiveCarts = async () => {
  const { data } = await commerceClient.get('/carts/active');
  return data;
};

export const fetchActiveOrders = async () => {
  const { data } = await commerceClient.get('/orders/active');
  return data;
};

export const fetchActiveDeliveries = async () => {
  const { data } = await commerceClient.get('/deliveries/active');
  return data;
};

export const fetchOrderTimeline = async (orderId: string) => {
  const { data } = await commerceClient.get(`/orders/${orderId}/timeline`);
  return data;
};

// Next Ten additions:
export const fetchActiveCustomers = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/customers/active', { params: filters });
  return data;
};

export const fetchAllCarts = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/carts/active', { params: filters });
  return data;
};

export const fetchCart = async (sessionId: string) => {
  const { data } = await commerceClient.get(`/cart/${sessionId}`);
  return data;
};

export const fetchCustomerSession = async (sessionId: string) => {
  const { data } = await commerceClient.get(`/sessions/${sessionId}`);
  return data;
};

export const fetchSessionActivity = async (sessionId: string, filters: any = {}) => {
  const { data } = await commerceClient.get(`/sessions/${sessionId}/activity`, { params: filters });
  return data;
};

export const fetchAllOrders = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/orders', { params: filters });
  return data;
};

export const fetchOrderInvestigation = async (orderId: string) => {
  const { data } = await commerceClient.get(`/orders/${orderId}`);
  return data;
};

export const fetchOrderWorkflow = async (orderId: string) => {
  const { data } = await commerceClient.get(`/orders/${orderId}/workflow`);
  return data;
};

export const cancelOrder = async (orderId: string, payload: { version: number, reason?: string }) => {
  const { data } = await commerceClient.post(`/orders/${orderId}/cancel`, payload);
  return data;
};

export const fetchAllPayments = async (filters: any = {}) => {
  // Assuming /internal/v1/payments exists and returns payments
  const { data } = await commerceClient.get('/internal/v1/payments', { params: filters });
  return data;
};

export const fetchAllInventory = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/internal/v1/inventory', { params: filters });
  return data;
};

export const fetchAllPackages = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/internal/v1/packages', { params: filters });
  return data;
};

export const fetchAllDeliveries = async (filters: any = {}) => {
  const { data } = await commerceClient.get('/internal/v1/deliveries', { params: filters });
  return data;
};

export const updatePackageStatus = async (packageId: string, decision: string, reason?: string) => {
  const { data } = await commerceClient.post(`/internal/v1/packages/${packageId}/decision`, { decision, reason });
  return data;
};

export const fetchPackageDetails = async (packageId: string) => {
  const { data } = await commerceClient.get(`/internal/v1/packages/${packageId}`);
  return data;
};

export const fetchDeliveryDetails = async (trackingId: string) => {
  const { data } = await commerceClient.get(`/internal/v1/deliveries/${trackingId}`);
  return data;
};

export const dispatchPackage = async (payload: { orderId: string, packageId: string, trackingId: string }) => {
  const { data } = await commerceClient.post(`/internal/v1/shipments/dispatch`, payload);
  return data;
};
