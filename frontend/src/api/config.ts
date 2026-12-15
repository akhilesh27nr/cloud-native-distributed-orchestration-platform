import { apiClient } from './client';

export interface PlatformConfig {
  id: string;
  configKey: string;
  configValue: string;
  description: string;
  tenantId: string;
  updatedAt: string;
  updatedBy: string;
}

export const fetchConfigs = async () => {
  const { data } = await apiClient.get('/config');
  return data as PlatformConfig[];
};

export const updateConfig = async (id: string, configValue: string) => {
  const { data } = await apiClient.patch(`/config/${id}`, { configValue });
  return data as PlatformConfig;
};
