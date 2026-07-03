import axiosInstance from './interceptor';
import { getApiUrl } from '@/lib/config';
import { extractApiErrorMessage } from './errorHandler';

export type AdminNotificationType =
  | 'facility_created'
  | 'device_delete_requested'
  | 'department_created';

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  companyId?: string;
  companyName?: string;
  shelterId?: string;
  shelterName?: string;
  referenceId?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsListResponse {
  data: AdminNotification[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

export async function getAdminNotifications(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<NotificationsListResponse>> {
  try {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());

    const url = `${getApiUrl('/admin-notifications')}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await axiosInstance.get(url);

    // TransformInterceptor wraps service payload: response.data.data = { data: [], pagination }
    const inner = response.data?.data;
    const list = inner?.data ?? (Array.isArray(inner) ? inner : null);

    if (Array.isArray(list)) {
      return {
        data: {
          data: list,
          pagination: inner?.pagination ?? {
            total: list.length,
            page: params?.page ?? 1,
            limit: params?.limit ?? 20,
            totalPages: 1,
          },
        },
      };
    }

    return { error: response.data?.message || inner?.message || 'Failed to fetch notifications' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch notifications') };
  }
}

export async function getAdminUnreadNotificationCount(): Promise<ApiResponse<{ count: number }>> {
  try {
    const response = await axiosInstance.get(getApiUrl('/admin-notifications/unread-count'));
    const inner = response.data?.data;
    const count = inner?.data?.count ?? inner?.count ?? 0;
    return { data: { count } };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to fetch unread count') };
  }
}

export async function markAdminNotificationAsRead(id: string): Promise<ApiResponse<AdminNotification>> {
  try {
    const response = await axiosInstance.patch(getApiUrl(`/admin-notifications/${id}/read`));
    const inner = response.data?.data;
    const notification = inner?.data ?? inner;
    if (notification?.id) {
      return { data: notification };
    }
    return { error: response.data?.message || 'Failed to mark notification as read' };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to mark notification as read') };
  }
}

export async function markAllAdminNotificationsAsRead(): Promise<ApiResponse<{ success: boolean }>> {
  try {
    await axiosInstance.patch(getApiUrl('/admin-notifications/read-all'));
    return { data: { success: true } };
  } catch (error) {
    return { error: extractApiErrorMessage(error, 'Failed to mark all notifications as read') };
  }
}
