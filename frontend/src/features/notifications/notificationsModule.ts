import { z } from 'zod';
import { axiosClient } from '@/shared/api/axiosClient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryKeys';

export const notificationDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  message: z.string(),
  type: z.enum(['DueSoon', 'Overdue', 'ReservationReady', 'CardExpiring', 'System']),
  isRead: z.boolean(),
  createdAt: z.string(),
});

export type NotificationModel = z.infer<typeof notificationDtoSchema>;

export const notificationApi = {
  async getMyNotifications(): Promise<NotificationModel[]> {
    const res = await axiosClient.get('/notifications/me');
    return z.array(notificationDtoSchema).parse(res.data);
  },
  async markRead(id: string): Promise<void> {
    await axiosClient.patch(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await axiosClient.post('/notifications/me/read-all');
  },
};

export function useMyNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications.my,
    queryFn: notificationApi.getMyNotifications,
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.my }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.my }),
  });
}
