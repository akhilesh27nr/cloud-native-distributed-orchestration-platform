import { apiClient as api } from './client';

export interface TraceSpan {
  spanId: string;
  service: string;
  operationName: string;
  startTime: string;
  durationMs: number;
  tags: Record<string, string>;
}

export interface TraceDetails {
  traceId: string;
  spans: TraceSpan[];
  totalDurationMs: number;
  rootService: string;
}

export interface BpmFunnel {
  ordersCreated: number;
  paymentsSuccess: number;
  packaged: number;
  shipped: number;
  endToEndConversionPercent: number;
  avgProcessingTimeMinutes: number;
}

export interface BusinessRule {
  id?: string;
  name: string;
  description: string;
  conditionExpression: string;
  actionType: string;
  actionPayload?: string;
  priority: number;
  active: boolean;
  tenantId?: string;
}

export interface WorkflowVariable {
  id?: string;
  workflowExecution?: any;
  variableKey: string;
  variableValue: string;
  variableType: string;
  secret: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowCheckpoint {
  id?: string;
  checkpointName: string;
  statePayload: string;
  createdBy?: string;
  createdAt?: string;
}

export interface AutomationAction {
  id?: string;
  name: string;
  triggerType: string;
  actionType: string;
  actionConfiguration?: string;
  active: boolean;
}

export interface AutomationAudit {
  id?: string;
  automationAction?: AutomationAction;
  executionStatus: string;
  executionResult: string;
  triggeredBy: string;
  createdAt?: string;
}

export const getTraceDetails = (traceId: string) => api.get<TraceDetails>(`/intelligence/traces/${traceId}`);
export const getBpmFunnel = () => api.get<BpmFunnel>('/intelligence/bpm/funnel');
export const getBusinessRules = () => api.get<BusinessRule[]>('/intelligence/rules');
export const createBusinessRule = (rule: BusinessRule) => api.post<BusinessRule>('/intelligence/rules', rule);
export const testBusinessRule = (payload: any) => api.post<BusinessRule[]>('/intelligence/rules/test', payload);
export const getWorkflowVariables = (executionId: string) => api.get<WorkflowVariable[]>(`/intelligence/variables/${executionId}`);
export const setWorkflowVariable = (executionId: string, variable: WorkflowVariable) => api.post<WorkflowVariable>(`/intelligence/variables/${executionId}`, variable);
export const getCheckpoints = (executionId: string) => api.get<WorkflowCheckpoint[]>(`/intelligence/checkpoints/${executionId}`);
export const createCheckpoint = (executionId: string, cp: WorkflowCheckpoint) => api.post<WorkflowCheckpoint>(`/intelligence/checkpoints/${executionId}`, cp);
export const restoreCheckpoint = (checkpointId: string) => api.post(`/intelligence/checkpoints/${checkpointId}/restore`);
export const getAutomationActions = () => api.get<AutomationAction[]>('/intelligence/automation/actions');
export const createAutomationAction = (action: AutomationAction) => api.post<AutomationAction>('/intelligence/automation/actions', action);
export const triggerAutomation = (actionId: string, params: any) => api.post<AutomationAudit>(`/intelligence/automation/actions/${actionId}/trigger`, params);
export const getAutomationAudits = (actionId: string) => api.get<AutomationAudit[]>(`/intelligence/automation/actions/${actionId}/audits`);
