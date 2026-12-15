import { apiClient } from './client';

export interface Namespace {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  tenantId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export const fetchNamespaces = async (page = 0, size = 20) => {
  const { data } = await apiClient.get('/namespaces', { params: { page, size } });
  return data as { items: Namespace[], totalItems: number, totalPages: number };
};

export const createNamespace = async (namespace: Partial<Namespace>) => {
  const { data } = await apiClient.post('/namespaces', namespace);
  return data as Namespace;
};

export const updateNamespace = async (id: string, namespace: Partial<Namespace>) => {
  const { data } = await apiClient.put(`/namespaces/${id}`, namespace);
  return data as Namespace;
};

export const archiveNamespace = async (id: string) => {
  const { data } = await apiClient.delete(`/namespaces/${id}`);
  return data as Namespace;
};
