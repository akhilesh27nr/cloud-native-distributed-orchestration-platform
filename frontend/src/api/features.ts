import { apiClient } from './client';

export interface FeatureFlag {
  id: string;
  flagKey: string;
  name: string;
  description: string;
  enabled: boolean;
  flagType: 'GLOBAL' | 'TENANT_SPECIFIC' | 'PERCENTAGE_ROLLOUT' | 'SCHEDULED';
  rolloutPercentage: number;
  environment: string;
  tenantId?: string;
  activationAt?: string;
  expirationAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export const fetchFeatureFlags = async (): Promise<FeatureFlag[]> => {
  const { data } = await apiClient.get('/feature-flags');
  return data;
};

export const createFeatureFlag = async (flag: Partial<FeatureFlag>): Promise<FeatureFlag> => {
  const { data } = await apiClient.post('/feature-flags', flag);
  return data;
};

export const deleteFeatureFlag = async (id: string): Promise<void> => {
  await apiClient.delete(`/feature-flags/${id}`);
};

export const toggleFeatureFlag = async (id: string, enabled: boolean): Promise<FeatureFlag> => {
  const { data } = await apiClient.patch(`/feature-flags/${id}/toggle`, null, { params: { enabled } });
  return data;
};

export const evaluateFlag = async (key: string): Promise<any> => {
  const { data } = await apiClient.get(`/feature-flags/evaluate/${key}`);
  return data;
};
