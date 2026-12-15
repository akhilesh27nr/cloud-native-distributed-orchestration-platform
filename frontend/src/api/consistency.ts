import { apiClient } from './client';

export interface ConsistencyReport {
  status: 'HEALTHY' | 'ANOMALIES_DETECTED';
  checkedOrders: number;
  anomalyCount: number;
  anomalies: string[];
}

export const runConsistencyCheck = async (): Promise<ConsistencyReport> => {
  const { data } = await apiClient.get('/consistency/check');
  return data;
};
