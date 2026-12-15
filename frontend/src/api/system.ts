import { apiClient } from './client';

export interface PlatformConfig {
  id?: string;
  key: string;
  value: string;
  description: string;
}

export const fetchPlatformConfig = async (): Promise<PlatformConfig[]> => {
  const { data } = await apiClient.get('/system/config');
  return data;
};

export const updatePlatformConfig = async (config: PlatformConfig): Promise<PlatformConfig> => {
  const { data } = await apiClient.post('/system/config', config);
  return data;
};

export const fetchPlatformStatus = async (): Promise<any> => {
  const { data } = await apiClient.get('/system/platform-status');
  return data;
};

export const fetchConfigHistory = async (key?: string, page = 0, size = 20): Promise<any> => {
  const params = new URLSearchParams({ page: page.toString(), size: size.toString() });
  if (key) params.append('key', key);
  const { data } = await apiClient.get(`/system/config/history?${params.toString()}`);
  return data;
};

export const fetchSystemDiagnostics = async (): Promise<any> => {
  const { data } = await apiClient.get('/system/diagnostics');
  return data;
};

export const fetchHighAvailabilityStatus = async (): Promise<any> => {
  const { data } = await apiClient.get('/system/ha/status');
  return data;
};

export const fetchQueueMetrics = async (): Promise<any> => {
  const { data } = await apiClient.get('/system/queues');
  return data;
};

export const fetchHealthScore = async (): Promise<any> => {
  const { data } = await apiClient.get('/system/health-score');
  return data;
};
