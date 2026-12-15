import { apiClient as api } from './client';

export interface Incident {
  id: string;
  tenantId: string;
  namespaceId: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  source: string;
  title: string;
  description: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  assignedTo?: string;
  escalationLevel: number;
  traceId?: string;
  correlationId?: string;
  errorDetails?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentTimelineEvent {
  id: string;
  incidentId: string;
  eventType: string;
  message: string;
  createdBy: string;
  timestamp: string;
}

export interface AlertRule {
  id: string;
  tenantId: string;
  name: string;
  metricType: string;
  threshold: number;
  windowSeconds: number;
  cooldownMinutes: number;
  severity: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EscalationPolicy {
  id: string;
  tenantId: string;
  level: number;
  timeoutMinutes: number;
  targetType: string;
  targetValue: string;
  createdAt: string;
  updatedAt: string;
}

export interface DependencyMap {
  nodes: {
    id: string;
    label: string;
    type: string;
    status: string;
  }[];
  edges: {
    source: string;
    target: string;
    label: string;
    status: string;
  }[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: string;
  service: string;
  message: string;
}

export interface RcaResult {
  rootCause: string;
  confidence: number;
  contributingFactors: string[];
  timeline: {
    events: {
      timestamp: string;
      description: string;
    }[];
  };
}

export const getIncidents = async (): Promise<Incident[]> => {
  const { data } = await api.get('/observability/incidents');
  return data;
};

export const getIncident = async (id: string): Promise<Incident> => {
  const { data } = await api.get(`/observability/incidents/${id}`);
  return data;
};

export const getIncidentTimeline = async (id: string): Promise<IncidentTimelineEvent[]> => {
  const { data } = await api.get(`/observability/incidents/${id}/timeline`);
  return data;
};

export const acknowledgeIncident = async (id: string, operatorId: string): Promise<Incident> => {
  const { data } = await api.post(`/observability/incidents/${id}/acknowledge`, { operatorId });
  return data;
};

export const resolveIncident = async (id: string, operatorId: string, resolutionNotes: string): Promise<Incident> => {
  const { data } = await api.post(`/observability/incidents/${id}/resolve`, { operatorId, resolutionNotes });
  return data;
};

export const escalateIncident = async (id: string, level: number, assignTo: string, reason: string): Promise<Incident> => {
  const { data } = await api.post(`/observability/incidents/${id}/escalate`, { level, assignTo, reason });
  return data;
};

export const getIncidentRca = async (id: string): Promise<RcaResult> => {
  const { data } = await api.get(`/observability/incidents/${id}/rca`);
  return data;
};

export const getDependencyMap = async (): Promise<DependencyMap> => {
  const { data } = await api.get('/observability/dependencies');
  return data;
};

export const searchLogs = async (params: any): Promise<LogEntry[]> => {
  const { data } = await api.get('/observability/logs', { params });
  return data;
};

export const getAlertRules = async (): Promise<AlertRule[]> => {
  const { data } = await api.get('/observability/alerts/rules');
  return data;
};

export const createAlertRule = async (rule: Partial<AlertRule>): Promise<AlertRule> => {
  const { data } = await api.post('/observability/alerts/rules', rule);
  return data;
};

export const toggleAlertRule = async (id: string, enabled: boolean): Promise<AlertRule> => {
  const { data } = await api.put(`/observability/alerts/rules/${id}/toggle`, { enabled });
  return data;
};

export const getEscalationPolicies = async (): Promise<EscalationPolicy[]> => {
  const { data } = await api.get('/observability/escalation/policies');
  return data;
};

export const createEscalationPolicy = async (policy: Partial<EscalationPolicy>): Promise<EscalationPolicy> => {
  const { data } = await api.post('/observability/escalation/policies', policy);
  return data;
};
