import { apiClient } from './client';

export interface PlatformNotification {
  id: string;
  tenantId: string;
  title: string;
  message: string;
  priority: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationPreferenceItem {
  id?: string;
  notificationType: string;
  enabled: boolean;
  channel: string;
}

export const fetchNotifications = async (page = 0, size = 20) => {
  const { data } = await apiClient.get('/notifications', { params: { page, size } });
  return data as { items: PlatformNotification[], unreadCount: number, totalItems: number, totalPages: number };
};

export const markNotificationAsRead = async (id: string) => {
  const { data } = await apiClient.patch(`/notifications/${id}/read`);
  return data;
};

export const markAllNotificationsAsRead = async () => {
  const { data } = await apiClient.post(`/notifications/read-all`);
  return data;
};

export const fetchNotificationPreferences = async (): Promise<NotificationPreferenceItem[]> => {
  const { data } = await apiClient.get('/notifications/preferences');
  return data;
};

export const updateNotificationPreference = async (pref: NotificationPreferenceItem) => {
  const { data } = await apiClient.put('/notifications/preferences', pref);
  return data;
};
