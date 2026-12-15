import { apiClient } from './client';
import type { PageResponse } from './types';

export interface TaskExecutionSummary {
  id: string;
  status: string;
  businessReference?: string;
  startedAt?: string;
  completedAt?: string;
  workerId?: string;
}

export interface TaskExecutionDetails extends TaskExecutionSummary {
  tenantId: string;
  namespaceId: string;
  inputPayload?: string;
  resultSummary?: string;
  failureMessage?: string;
  failureType?: string;
  exitCode?: number;
  retryCount?: number;
}

export const getTaskExecutions = async (namespaceId: string, page = 0, size = 20): Promise<PageResponse<TaskExecutionSummary>> => {
  const response = await apiClient.get(`/task-executions`, {
    params: { namespaceId, page, size }
  });
  return response.data;
};

export const getTaskExecution = async (executionId: string): Promise<TaskExecutionDetails> => {
  const response = await apiClient.get(`/task-executions/${executionId}`);
  return response.data;
};

export const getTaskLogs = async (executionId: string) => {
  const response = await apiClient.get(`/task-executions/${executionId}/logs`);
  return response.data;
};

export const getTaskDefinitions = async (namespaceId: string, page = 0, size = 50) => {
  const response = await apiClient.get('/tasks', {
    params: { namespaceId, page, size }
  });
  return response.data;
};

export const triggerTaskRun = async (taskId: string) => {
  const response = await apiClient.post(`/tasks/${taskId}/executions`);
  return response.data;
};

export const fetchTaskVersions = async (taskId: string) => {
  const { data } = await apiClient.get(`/tasks/${taskId}/versions`);
  return data;
};

export const cancelTask = async (executionId: string) => {
  const response = await apiClient.post(`/task-executions/${executionId}/cancel`);
  return response.data;
};

export const retryTask = async (executionId: string) => {
  const response = await apiClient.post(`/task-executions/${executionId}/retry`);
  return response.data;
};

export const skipTask = async (executionId: string) => {
  const response = await apiClient.post(`/task-executions/${executionId}/skip`);
  return response.data;
};

export const replayTask = async (executionId: string) => {
  const response = await apiClient.post(`/task-executions/${executionId}/replay`);
  return response.data;
};
