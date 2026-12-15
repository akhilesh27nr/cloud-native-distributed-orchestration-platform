import { apiClient } from './client';
import { commerceClient } from './commerce';

export interface Insight {
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  data?: any;
}

export interface SearchResult {
  type: string;
  title: string;
  subtitle: string;
  id: string;
  route: string;
}

export const fetchGlobalSearch = async (namespaceId: string, q: string): Promise<SearchResult[]> => {
  if (!q) return [];
  
  // Fetch from Control Plane
  const cpPromise = apiClient.get<SearchResult[]>(`/analytics/search?namespaceId=${namespaceId}&q=${encodeURIComponent(q)}`).then(res => res.data).catch(() => []);
  
  // Fetch from ShopSphere
  const ssPromise = commerceClient.get<SearchResult[]>(`/analytics/search?q=${encodeURIComponent(q)}`).then(res => res.data).catch(() => []);

  const [cpResults, ssResults] = await Promise.all([cpPromise, ssPromise]);
  return [...cpResults, ...ssResults];
};

export const fetchAiInsights = async (namespaceId: string): Promise<Insight[]> => {
  const { data } = await apiClient.get<Insight[]>(`/analytics/insights?namespaceId=${namespaceId}`);
  return data;
};

export const fetchInfrastructureHealth = async (): Promise<any> => {
  const { data } = await apiClient.get(`/analytics/infrastructure-health`);
  return data;
};

export const fetchPlatformAlerts = async () => {
  const { data } = await apiClient.get('/alerts');
  return data;
};

export const fetchDatabaseAnalytics = async () => {
  const { data } = await apiClient.get('/analytics/database');
  return data;
};

export const fetchQueueAnalytics = async (): Promise<any[]> => {
  const { data } = await apiClient.get(`/analytics/queues`);
  return data;
};

export const fetchWorkflowAnalytics = async (namespaceId: string): Promise<any> => {
  const { data } = await apiClient.get(`/analytics/workflows?namespaceId=${namespaceId}`);
  return data;
};

export const fetchFunnelAnalytics = async (): Promise<any> => {
  const { data } = await apiClient.get(`/analytics/funnel`);
  return data;
};

export const fetchFulfillmentAnalytics = async (): Promise<any[]> => {
  const { data } = await apiClient.get(`/analytics/fulfillment`);
  return data;
};

export const fetchWorkerAnalytics = async (): Promise<any[]> => {
  const { data } = await apiClient.get(`/analytics/workers`);
  return data;
};

export const fetchCustomerAnalytics = async (): Promise<any> => {
  const { data } = await commerceClient.get(`/analytics/customers`);
  return data;
};

export const fetchHistoricalAnalytics = async (namespaceId: string, granularity: string): Promise<any[]> => {
  const { data } = await apiClient.get(`/analytics/historical?namespaceId=${namespaceId}&granularity=${granularity}`);
  return data;
};

export interface PlatformAlert {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  source: string;
  title: string;
  description: string;
  relatedResourceId?: string;
  suggestedAction?: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  assignedTo?: string;
  escalationLevel: number;
  traceId?: string;
  correlationId?: string;
  errorDetails?: string;
  createdAt: string;
  updatedAt: string;
}

export const fetchAlerts = async (page = 0, size = 20): Promise<{ items: PlatformAlert[], totalItems: number, totalPages: number }> => {
  const { data } = await apiClient.get(`/alerts?page=${page}&size=${size}`);
  return data;
};

export const fetchUsageAnalytics = async (): Promise<any> => {
  const { data } = await apiClient.get('/analytics/usage');
  return data;
};

export const updateAlertStatus = async (id: string, status: string, assignedTo?: string): Promise<PlatformAlert> => {
  const { data } = await apiClient.patch(`/alerts/${id}/status`, { status, assignedTo });
  return data;
};

export const fetchSlaAnalytics = async (namespaceId: string): Promise<any> => {
  const { data } = await apiClient.get(`/analytics/sla?namespaceId=${namespaceId}`);
  return data;
};

export const fetchCapacityAnalytics = async (): Promise<any> => {
  const { data } = await apiClient.get(`/analytics/capacity`);
  return data;
};

export const fetchApiMetrics = async (): Promise<any> => {
  const { data } = await apiClient.get('/analytics/api-metrics');
  return data;
};
