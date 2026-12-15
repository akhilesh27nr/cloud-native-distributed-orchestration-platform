import { apiClient } from './client';

export interface Tenant {
  id: string;
  key: string;
  displayName: string;
  status: string;
  homeRegion: string;
  assignedCell: string;
  createdAt: string;
  updatedAt: string;
}

export const fetchTenants = async (page = 0, size = 20) => {
  const { data } = await apiClient.get('/tenants', { params: { page, size } });
  return data as { items: Tenant[], totalItems: number, totalPages: number };
};

export const createTenant = async (tenant: Partial<Tenant>) => {
  const { data } = await apiClient.post('/tenants', tenant);
  return data as Tenant;
};

export const updateTenant = async (id: string, tenant: Partial<Tenant>) => {
  const { data } = await apiClient.put(`/tenants/${id}`, tenant);
  return data as Tenant;
};

export const disableTenant = async (id: string) => {
  const { data } = await apiClient.delete(`/tenants/${id}`);
  return data as Tenant;
};
