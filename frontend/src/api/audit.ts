import { apiClient } from './client';
import { useAppStore } from '../hooks/useAppStore';

export interface AuditEvent {
  id: string;
  namespaceId: string;
  tenantId: string;
  actorSubject: string;
  action: string;
  entityType: string;
  entityId: string;
  outcome: string;
  details: string;
  correlationId: string;
  ipAddress: string;
  createdAt: string;
}

export const fetchAuditEvents = async (
  page = 0, 
  size = 50, 
  filters?: { namespaceId?: string; actor?: string; action?: string; outcome?: string; entityType?: string; correlationId?: string; from?: string; to?: string }
): Promise<{ items: AuditEvent[], totalItems: number, totalPages: number }> => {
  const params = new URLSearchParams({ page: page.toString(), size: size.toString() });
  const namespaceId = filters?.namespaceId || useAppStore.getState().namespaceId;
  if (namespaceId) params.append('namespaceId', namespaceId);
  if (filters?.actor) params.append('actor', filters.actor);
  if (filters?.action) params.append('action', filters.action);
  if (filters?.outcome) params.append('outcome', filters.outcome);
  if (filters?.entityType) params.append('entityType', filters.entityType);
  if (filters?.correlationId) params.append('correlationId', filters.correlationId);
  if (filters?.from) params.append('from', filters.from);
  if (filters?.to) params.append('to', filters.to);
  
  const { data } = await apiClient.get(`/audit?${params.toString()}`);
  return data;
};

export const fetchResourceHistory = async (entityType: string, entityId: string, page = 0, size = 20): Promise<{ items: AuditEvent[], totalItems: number, totalPages: number }> => {
  const { data } = await apiClient.get(`/audit/history/${entityType}/${entityId}?page=${page}&size=${size}`);
  return data;
};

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

export const fetchTraceDetails = async (traceId: string): Promise<TraceDetails> => {
  const { data } = await apiClient.get(`/intelligence/traces/${traceId}`);
  return data;
};

export const fetchAuditMetrics = async (): Promise<any> => {
  const { data } = await apiClient.get('/audit/metrics');
  return data;
};
