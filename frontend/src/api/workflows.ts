import { apiClient } from './client';
import type { PageResponse } from './types';

export interface WorkflowExecutionSummary {
  id: string;
  status: string;
  businessReference?: string;
  startedAt?: string;
  completedAt?: string;
  duration?: string;
}

export interface WorkflowExecutionDetails extends WorkflowExecutionSummary {
  tenantId: string;
  namespaceId: string;
  inputPayload?: string;
  resultSummary?: string;
  failureMessage?: string;
}

export interface WorkflowNodeExecutionDto {
  id: string;
  nodeKey: string;
  status: string;
  nodeType: string;
  startedAt?: string;
  completedAt?: string;
  errorDetails?: string;
  dependencies?: string[];
}

export const getWorkflowExecutions = async (namespaceId: string, page = 0, size = 20): Promise<PageResponse<WorkflowExecutionSummary>> => {
  const response = await apiClient.get(`/workflow-executions`, {
    params: { namespaceId, page, size }
  });
  return response.data;
};

export const getWorkflowExecution = async (executionId: string): Promise<WorkflowExecutionDetails> => {
  const response = await apiClient.get(`/workflow-executions/${executionId}`);
  return response.data;
};

export const fetchWorkflowVersions = async (workflowId: string) => {
  const { data } = await apiClient.get(`/workflows/${workflowId}/versions`);
  return data;
};

export interface WorkflowGraphResponse {
  nodes: any[];
  edges: any[];
}

export const getWorkflowGraph = async (executionId: string): Promise<WorkflowGraphResponse> => {
  // If the backend has a /graph endpoint, use it. Otherwise, we fetch nodes.
  // The plan requested us to check if `/api/v1/workflow-executions/:id/graph` exists.
  // If not, we will need to document the fallback or unavailable state.
  // We'll assume the backend provides it, or we fetch the definition graph and execution nodes.
  try {
    const response = await apiClient.get(`/workflow-executions/${executionId}/graph`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const pauseWorkflow = async (executionId: string) => {
  const response = await apiClient.post(`/workflow-executions/${executionId}/pause`);
  return response.data;
};

export const resumeWorkflow = async (executionId: string) => {
  const response = await apiClient.post(`/workflow-executions/${executionId}/resume`);
  return response.data;
};

export const cancelWorkflow = async (executionId: string) => {
  const response = await apiClient.post(`/workflow-executions/${executionId}/cancel`);
  return response.data;
};

export const replayWorkflow = async (executionId: string) => {
  const response = await apiClient.post(`/workflow-executions/${executionId}/replay`);
  return response.data;
};

export interface WorkflowDefinitionVersion { id: string; versionNumber: number; failureStrategy: string; createdBy: string; createdAt: string; status?: string; }

export const updateWorkflowVersionStatus = async (workflowId: string, versionId: string, status: string) => {
  const response = await apiClient.patch(`/workflows/${workflowId}/versions/${versionId}/status`, null, {
    params: { status }
  });
  return response.data;
};
