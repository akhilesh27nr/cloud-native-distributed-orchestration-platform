import { apiClient } from './client';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface WorkflowReplayOptions {
  isSimulation?: boolean;
  overridePayload?: string;
}

export interface ComplianceRecord {
  id?: string;
  category: string;
  score: number;
  violationsCount: number;
  detailsJson?: string;
  checkedAt?: string;
}

export interface PlatformReadinessState {
  id?: string;
  overallScore: number;
  itemsJson: string;
  evaluatedBy?: string;
  evaluatedAt?: string;
}

// â”€â”€â”€ Workflow Replay & Simulation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const replayWorkflow = async (executionId: string, options?: WorkflowReplayOptions) => {
  const { data } = await apiClient.post(`/workflows/replay/${executionId}`, options || {});
  return data;
};

export const fetchReplayHistory = async (executionId: string) => {
  const { data } = await apiClient.get(`/workflows/replay/history/${executionId}`);
  return data;
};

// â”€â”€â”€ Workflow Comparison â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const compareExecutions = async (id1: string, id2: string) => {
  const { data } = await apiClient.get(`/workflows/compare`, { params: { id1, id2 } });
  return data;
};

// â”€â”€â”€ Data Lineage â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchTraceLineage = async (orderId?: string, workflowId?: string) => {
  const { data } = await apiClient.get(`/lineage/trace`, { params: { orderId, workflowId } });
  return data;
};

// â”€â”€â”€ Compliance Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchComplianceScores = async (): Promise<ComplianceRecord[]> => {
  const { data } = await apiClient.get(`/compliance/scores`);
  return data;
};

export const runComplianceCheck = async () => {
  const { data } = await apiClient.post(`/compliance/run`);
  return data;
};

// â”€â”€â”€ Secrets Monitoring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchSecretsStatus = async () => {
  const { data } = await apiClient.get(`/security/secrets`);
  return data;
};

// â”€â”€â”€ Dependency Monitoring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchDependencyStatus = async () => {
  const { data } = await apiClient.get(`/operations/dependencies`);
  return data;
};

// â”€â”€â”€ API Contract Monitoring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchApiContractStatus = async () => {
  const { data } = await apiClient.get(`/operations/api-contracts`);
  return data;
};

// â”€â”€â”€ Platform Readiness â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchReadinessState = async (): Promise<PlatformReadinessState> => {
  const { data } = await apiClient.get(`/operations/readiness`);
  return data;
};

export const evaluateReadiness = async (): Promise<PlatformReadinessState> => {
  const { data } = await apiClient.post(`/operations/readiness/evaluate`);
  return data;
};

// â”€â”€â”€ Executive Dashboard â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const fetchExecutiveOverview = async () => {
  const { data } = await apiClient.get(`/executive/overview`);
  return data;
};
