import { apiClient } from './client';

export interface BackupJob {
  id: string;
  jobType: string;
  status: string;
  sizeBytes: number;
  startedAt: string;
  completedAt: string;
  storageLocation: string;
}

export const fetchBackups = async (page = 0, size = 20) => {
  const { data } = await apiClient.get('/backups', { params: { page, size } });
  return data as { items: BackupJob[], totalItems: number, totalPages: number, nextScheduledBackup: string };
};

export const triggerBackup = async () => {
  const { data } = await apiClient.post('/backups/trigger');
  return data as BackupJob;
};
