import { apiClient } from './client';

export interface TaskSchedule {
  id: string;
  targetType: string;
  targetDefinitionId: string;
  cronExpression: string;
  timeZone: string;
  misfirePolicy: string;
  enabled: boolean;
  lastFireAt?: string;
  nextFireAt?: string;
}

export const fetchSchedules = async (namespaceId: string, page = 0, size = 20) => {
  const { data } = await apiClient.get('/schedules', { params: { namespaceId, page, size } });
  return data as { items: TaskSchedule[], totalItems: number, totalPages: number };
};

export const createSchedule = async (schedule: Partial<TaskSchedule>) => {
  const { data } = await apiClient.post('/schedules', schedule);
  return data as TaskSchedule;
};

export const toggleSchedule = async (id: string, enabled: boolean) => {
  const { data } = await apiClient.put(`/schedules/${id}/toggle`, null, { params: { enabled } });
  return data as TaskSchedule;
};

export const deleteSchedule = async (id: string) => {
  await apiClient.delete(`/schedules/${id}`);
};
