import { apiClient } from './client';

export interface ChangeRequest {
  id: string;
  tenantId: string;
  namespaceId: string;
  requesterSubject: string;
  reviewerSubject?: string;
  action: string;
  entityType: string;
  entityId?: string;
  payload?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'APPLIED' | 'ROLLED_BACK';
  reason?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DataExport {
  id: string;
  tenantId: string;
  namespaceId: string;
  requesterSubject: string;
  resourceType: string;
  filters?: string;
  dateRangeStart?: string;
  dateRangeEnd?: string;
  status: 'REQUESTED' | 'APPROVED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  fileUrl?: string;
  createdAt: string;
  expiresAt?: string;
}

export const fetchChangeRequests = async (page = 0, size = 20, status?: string): Promise<{ items: ChangeRequest[], totalItems: number, totalPages: number }> => {
  const params = new URLSearchParams({ page: page.toString(), size: size.toString() });
  if (status) params.append('status', status);
  const { data } = await apiClient.get(`/governance/requests?${params.toString()}`);
  return data;
};

export const createChangeRequest = async (request: Partial<ChangeRequest>): Promise<ChangeRequest> => {
  const { data } = await apiClient.post('/governance/requests', request);
  return data;
};

export const approveChangeRequest = async (id: string): Promise<ChangeRequest> => {
  const { data } = await apiClient.post(`/governance/requests/${id}/approve`);
  return data;
};

export const rejectChangeRequest = async (id: string): Promise<ChangeRequest> => {
  const { data } = await apiClient.post(`/governance/requests/${id}/reject`);
  return data;
};

export const fetchDataExports = async (page = 0, size = 20): Promise<{ items: DataExport[], totalItems: number, totalPages: number }> => {
  const { data } = await apiClient.get(`/governance/exports?page=${page}&size=${size}`);
  return data;
};

export const createDataExport = async (exportReq: Partial<DataExport>): Promise<DataExport> => {
  const { data } = await apiClient.post('/governance/exports', exportReq);
  return data;
};

// Kept from previous implementation for reports
export const downloadReport = async (type: string, namespaceId?: string, hours: number = 24): Promise<Blob> => {
    let url = `/analytics/reports/csv?type=${type}&hours=${hours}`;
    if (namespaceId) {
        url += `&namespaceId=${namespaceId}`;
    }
    const response = await apiClient.get(url, { responseType: 'blob' });
    return response.data;
};

export const fetchConfigHistory = async (searchKey?: string) => {
    const url = searchKey ? `/governance/config-history?key=${searchKey}` : `/governance/config-history`;
    const { data } = await apiClient.get(url);
    return data;
};

export const updateConfig = async (payload: { key: string; value: string; reason: string; tenantId: string }) => {
    const { data } = await apiClient.post('/governance/config', payload);
    return data;
};
