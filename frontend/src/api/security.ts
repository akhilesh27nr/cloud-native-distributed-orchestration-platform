import { apiClient } from './client';

export interface UserSessionRepresentation {
  id: string;
  username: string;
  userId: string;
  ipAddress: string;
  start: number;
  lastAccess: number;
  clients: Record<string, string>;
}

export interface UserRepresentation {
  id: string;
  username: string;
  enabled: boolean;
  firstName?: string;
  lastName?: string;
  email?: string;
  realmRoles?: string[];
  clientRoles?: Record<string, string[]>;
}

export const fetchActiveSessions = async (): Promise<UserSessionRepresentation[]> => {
  const { data } = await apiClient.get('/admin/security/sessions');
  return data;
};

export const revokeSession = async (sessionId: string): Promise<void> => {
  await apiClient.delete(`/admin/security/sessions/${sessionId}`);
};

export const fetchUsers = async (): Promise<UserRepresentation[]> => {
  const { data } = await apiClient.get('/admin/security/users');
  return data;
};

export const updateUserStatus = async (userId: string, enabled: boolean): Promise<void> => {
  await apiClient.put(`/admin/security/users/${userId}/status?enabled=${enabled}`);
};

export const assignUserRole = async (userId: string, roleName: string): Promise<void> => {
  await apiClient.post(`/admin/security/users/${userId}/roles?roleName=${roleName}`);
};
