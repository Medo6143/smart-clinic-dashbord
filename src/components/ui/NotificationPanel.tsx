import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { notificationService, type Notification } from '@/services/NotificationService';
import { Button } from './Button';
import { LoadingSkeleton } from './LoadingSkeleton';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationPanel({ isOpen, onClose }: NotificationPanelProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid || !isOpen) return;

    setLoading(true);
    
    // Subscribe to real-time notifications
    const unsubscribe = notificationService.subscribeToNotifications(
      user.uid,
      (notificationList) => {
        setNotifications(notificationList);
        setUnreadCount(notificationList.filter(n => !n.read).length);
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user?.uid, isOpen]);

  const handleMarkAsRead = async (notificationId: string) => {
    if (!user?.uid) return;
    await notificationService.markAsRead(user.uid, notificationId);
  };

  const handleMarkAllAsRead = async () => {
    if (!user?.uid) return;
    await notificationService.markAllAsRead(user.uid);
  };

  const handleDelete = async (notificationId: string) => {
    if (!user?.uid) return;
    await notificationService.deleteNotification(user.uid, notificationId);
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read) {
      await handleMarkAsRead(notification.id);
    }
    
    if (notification.actionUrl) {
      // Navigate to action URL (you'll need to implement navigation)
      console.log('Navigate to:', notification.actionUrl);
      onClose();
    }
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'appointment':
        return 'calendar_today';
      case 'prescription':
        return 'medication';
      case 'message':
        return 'chat';
      case 'reminder':
        return 'notifications';
      case 'system':
        return 'settings';
      default:
        return 'info';
    }
  };

  const getPriorityColor = (priority: Notification['priority']) => {
    switch (priority) {
      case 'urgent':
        return 'border-l-error bg-error/5';
      case 'high':
        return 'border-l-amber-500 bg-amber-50';
      case 'medium':
        return 'border-l-primary bg-primary/5';
      case 'low':
        return 'border-l-surface-variant bg-surface-container-low';
      default:
        return 'border-l-surface-variant bg-surface-container-low';
    }
  };

  const formatTimeAgo = (timestamp: any) => {
    const now = new Date();
    const notificationTime = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
    const diffInMinutes = Math.floor((now.getTime() - notificationTime.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return isRtl ? 'الآن' : 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} ${isRtl ? 'دقائق' : 'min'}`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} ${isRtl ? 'ساعات' : 'hours'}`;
    return `${Math.floor(diffInMinutes / 1440)} ${isRtl ? 'أيام' : 'days'}`;
  };

  if (!isOpen) return null;

  return (
    <div className={`fixed top-16 ${isRtl ? 'left-4' : 'right-4'} w-96 max-h-[500px] bg-surface-container-lowest rounded-2xl shadow-2xl border border-outline-variant/10 z-50 overflow-hidden animate-fade-in-up`}>
      {/* Header */}
      <div className="p-4 border-b border-outline-variant/10 bg-surface-container-low">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-on-surface">
            {isRtl ? 'الإشعارات' : 'Notifications'}
            {unreadCount > 0 && (
              <span className="ml-2 px-2 py-1 bg-primary text-on-primary rounded-full text-xs font-black">
                {unreadCount}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="text-xs font-black uppercase tracking-widest"
              >
                {isRtl ? 'تحديد الكل' : 'Mark all'}
              </Button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-surface-container-high flex items-center justify-center transition-colors"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications List */}
      <div className="overflow-y-auto max-h-[400px]">
        {loading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <LoadingSkeleton key={i} variant="card" className="h-20" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center">
            <span className="material-symbols-outlined text-4xl text-on-surface/20 mb-2">notifications_off</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? 'لا توجد إشعارات' : 'No notifications'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/5">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`p-4 hover:bg-surface-container-low/50 transition-colors cursor-pointer border-l-4 ${getPriorityColor(notification.priority)} ${
                  !notification.read ? 'bg-surface-container-low/30' : ''
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    notification.priority === 'urgent' ? 'bg-error/10 text-error' :
                    notification.type === 'appointment' ? 'bg-primary/10 text-primary' :
                    notification.type === 'prescription' ? 'bg-secondary/10 text-secondary' :
                    'bg-tertiary/10 text-tertiary'
                  }`}>
                    <span className="material-symbols-outlined text-lg">
                      {getNotificationIcon(notification.type)}
                    </span>
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4 className={`font-bold text-sm text-on-surface truncate ${
                        !notification.read ? 'font-black' : ''
                      }`}>
                        {notification.title}
                      </h4>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {!notification.read && (
                          <div className="w-2 h-2 rounded-full bg-primary"></div>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(notification.id);
                          }}
                          className="w-6 h-6 rounded hover:bg-surface-container-high flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <span className="material-symbols-outlined text-sm">close</span>
                        </button>
                      </div>
                    </div>
                    
                    <p className="text-sm text-on-surface-variant line-clamp-2 mb-2">
                      {notification.message}
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-on-surface/30 font-medium">
                        {formatTimeAgo(notification.createdAt)}
                      </span>
                      {notification.senderName && (
                        <span className="text-xs text-on-surface/40 font-medium">
                          {notification.senderName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
