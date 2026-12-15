import { apiClient } from './client';

export interface PlatformEnvironment {
  id: string;
  name: string;
  envType: 'DEVELOPMENT' | 'TESTING' | 'QA' | 'STAGING' | 'PRODUCTION';
  status: 'HEALTHY' | 'DEGRADED' | 'MAINTENANCE' | 'OFFLINE';
  currentVersion: string;
  region: string;
  baseUrl?: string;
  notes?: string;
  activeWorkers: number;
  activeUsers: number;
  activeOrders: number;
  createdAt: string;
  updatedAt: string;
}

export const fetchEnvironments = async (): Promise<PlatformEnvironment[]> => {
  const { data } = await apiClient.get('/environments');
  return data;
};

export const fetchEnvironmentHealth = async (id: string): Promise<any> => {
  const { data } = await apiClient.patch(`/environments/${id}/health`);
  return data;
};
