'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Building2, Trash2, Users, CheckCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getAdminNotificationHref } from '@/lib/notificationRoutes';
import Pagination from '@/components/Pagination';
import {
  getAdminNotifications,
  getAdminUnreadNotificationCount,
  markAdminNotificationAsRead,
  markAllAdminNotificationsAsRead,
  type AdminNotification,
  type AdminNotificationType,
} from '@/lib/api/notifications';

const PAGE_LIMIT = 15;

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function getNotificationIcon(type: AdminNotificationType) {
  switch (type) {
    case 'facility_created':
      return <Building2 className="w-5 h-5 text-blue-500" />;
    case 'device_delete_requested':
      return <Trash2 className="w-5 h-5 text-amber-500" />;
    case 'department_created':
      return <Users className="w-5 h-5 text-emerald-500" />;
    default:
      return <Bell className="w-5 h-5 text-muted-foreground" />;
  }
}

export default function NotificationsPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const isAdmin = !user || user.role === 'admin';

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, countRes] = await Promise.all([
        getAdminNotifications({ page, limit: PAGE_LIMIT }),
        getAdminUnreadNotificationCount(),
      ]);

      if (listRes.data) {
        setNotifications(listRes.data.data);
        setTotal(listRes.data.pagination.total);
        setTotalPages(listRes.data.pagination.totalPages);
      }
      if (countRes.data) {
        setUnreadCount(countRes.data.count);
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (isAdmin) {
      fetchNotifications();
    }
  }, [fetchNotifications, isAdmin]);

  const handleMarkAsRead = async (notification: AdminNotification) => {
    if (notification.isRead) return;

    const res = await markAdminNotificationAsRead(notification.id);
    if (res.data) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
  };

  const handleMarkAllAsRead = async () => {
    const res = await markAllAdminNotificationsAsRead();
    if (res.data?.success) {
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    }
  };

  const handleNotificationClick = async (notification: AdminNotification) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification);
    }
    router.push(getAdminNotificationHref(notification));
  };

  if (user && user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-gray-500 dark:text-gray-400 text-lg">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Notifications</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllAsRead}
            className="flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {loading && notifications.length === 0 ? (
          <p className="px-4 py-10 text-sm text-muted-foreground text-center">Loading...</p>
        ) : notifications.length === 0 ? (
          <p className="px-4 py-10 text-sm text-muted-foreground text-center">No notifications yet</p>
        ) : (
          notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => handleNotificationClick(notification)}
              className={`w-full text-left px-4 py-4 border-b border-border last:border-b-0 hover:bg-muted/50 transition-colors ${
                !notification.isRead ? 'bg-primary/5' : ''
              }`}
            >
              <div className="flex gap-3">
                <div className="mt-0.5 flex-shrink-0">
                  {getNotificationIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-card-foreground">
                      {notification.title}
                    </p>
                    {!notification.isRead && (
                      <span className="flex-shrink-0 w-2 h-2 mt-1.5 rounded-full bg-[#ff2d78]" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {notification.message}
                  </p>
                  <p className="text-xs text-muted-foreground/80 mt-1.5">
                    {formatRelativeTime(notification.createdAt)}
                  </p>
                </div>
              </div>
            </button>
          ))
        )}

        {total > 0 && (
          <Pagination
            currentPage={page}
            total={total}
            pageSize={PAGE_LIMIT}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
