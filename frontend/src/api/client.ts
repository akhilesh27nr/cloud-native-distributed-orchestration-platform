import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Preserve authentication cookies/sessions
  timeout: 15000,
});

import { useAppStore } from '../hooks/useAppStore';
import { keycloak } from '../app/providers/AuthProvider';
import { useNotificationStore } from '../hooks/useNotificationStore';

const NAMESPACE_SCOPED_PATHS = [
  '/workflow-executions',
  '/task-executions',
  '/workflows',
  '/tasks',
  '/audit',
  '/dashboard/summary',
  '/analytics/insights',
  '/analytics/workflows',
  '/analytics/historical',
  '/analytics/sla',
  '/search',
];

// Interceptor to inject namespace ID if available
apiClient.interceptors.request.use((config) => {
  const state = useAppStore.getState();
  if (state.tenantId) {
    config.headers['X-Tenant-ID'] = state.tenantId;
  }
  if (state.namespaceId) {
    config.headers['X-Namespace-ID'] = state.namespaceId;
    const rawUrl = (config.url || '').split('?')[0];
    const needsNamespaceParam = NAMESPACE_SCOPED_PATHS.some((prefix) => rawUrl === prefix);
    if (needsNamespaceParam && !config.url?.includes('namespaceId=') && !config.params?.namespaceId) {
      config.params = { ...(config.params || {}), namespaceId: state.namespaceId };
    }
  }
  if (keycloak.token) {
    config.headers['Authorization'] = `Bearer ${keycloak.token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) {
      console.log('Request canceled', error.message);
      return Promise.reject(error);
    }
    
    // Normalize errors
    if (error.response && error.response.data) {
      const data = error.response.data;
      error.message = data.message || error.message;
      error.errorCode = data.errorCode || 'UNKNOWN_ERROR';
      error.details = data.details || {};
      error.correlationId = data.correlationId || null;
    } else if (error.code === 'ECONNABORTED') {
      error.message = 'The request timed out. Please try again.';
      error.errorCode = 'TIMEOUT';
    } else if (!error.response) {
      error.message = 'Network error. Please check your connection.';
      error.errorCode = 'NETWORK_ERROR';
    }

    const config = error.config;
    // Only retry GET requests, max 2 times
    if (config && config.method?.toUpperCase() === 'GET' && (!config._retryCount || config._retryCount < 2) && error.errorCode !== 'VALIDATION_FAILED' && (!error.response || error.response.status >= 500)) {
      config._retryCount = (config._retryCount || 0) + 1;
      return new Promise((resolve) => setTimeout(resolve, 1000)).then(() => apiClient(config));
    }

    // Push to global notification store
    if (error.response?.status !== 401 && error.response?.status !== 403) {
        useNotificationStore.getState().addNotification({
          type: 'error',
          message: error.message || 'An unexpected error occurred.',
        });
    }

    return Promise.reject(error);
  }
);
