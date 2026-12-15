import { apiClient } from './client';
import type { PageResponse } from './types';


export interface WorkerAgent {
  id: string;
  instanceName: string;
  workerKey: string;
  hostName: string;
  status: string;
  maxConcurrency: number;
  activeExecutionCount: number;
  registeredAt: string;
  lastHeartbeatAt: string;
}

export const getWorkers = async (namespaceId?: string): Promise<PageResponse<WorkerAgent>> => {
  // Assuming workers are global or scoped by namespace depending on backend
  const url = namespaceId ? `/workers?namespaceId=${namespaceId}` : '/workers';
  const response = await apiClient.get(url);
  return response.data;
};

export const fetchWorkerUtilization = async (workerId: string): Promise<any[]> => {
  const { data } = await apiClient.get(`/dashboard/workers/${workerId}/utilization`);
  return data;
};

export const drainWorker = async (workerId: string) => {
  const response = await apiClient.post(`/workers/${workerId}/drain`);
  return response.data;
};

export const activateWorker = async (workerId: string) => {
  const response = await apiClient.post(`/workers/${workerId}/activate`);
  return response.data;
};
