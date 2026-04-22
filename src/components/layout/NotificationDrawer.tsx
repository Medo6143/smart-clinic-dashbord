import React, { useState } from 'react';
import { useNotifications } from '@/hooks/useNotifications';
import { useAuth } from '@/providers/AuthProvider';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  const { user } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead, loading } = useNotifications(user?.uid);
  const { i18n } = useTranslation();
  const locale = i18n.language === 'ar' ? ar : enUS;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity" 
        onClick={onClose}
      />
      
      {/* Drawer */}
      <div className={`fixed top-0 bottom-0 ${i18n.language === 'ar' ? 'left-0' : 'right-0'} w-96 bg-surface shadow-2xl z-50 flex flex-col transition-transform duration-300 transform`}>
        <div className="p-6 border-b border-outline-variant/10 flex justify-between items-center bg-surface-container-lowest">
          <div>
            <h2 className="text-xl font-bold text-on-surface">الإشعارات</h2>
            <p className="text-sm text-on-surface-variant">{unreadCount} غير مقروء</p>
          </div>
          <div className="flex gap-2">
            {unreadCount > 0 && (
              <button 
                onClick={markAllAsRead}
                className="text-primary text-sm hover:underline"
              >
                تحديد الكل كمقروء
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-2 hover:bg-surface-container-low rounded-full transition-all"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full text-on-surface-variant gap-4">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              <span>جاري التحميل...</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-on-surface-variant opacity-50 gap-4">
              <span className="material-symbols-outlined text-6xl">notifications_off</span>
              <span>لا توجد إشعارات حالياً</span>
            </div>
          ) : (
            notifications.map((notification) => (
              <div 
                key={notification.id}
                onClick={() => !notification.read && markAsRead(notification.id)}
                className={`p-4 rounded-2xl transition-all cursor-pointer border ${
                  notification.read 
                    ? 'bg-surface border-outline-variant/5' 
                    : 'bg-primary/5 border-primary/20 shadow-sm'
                } hover:shadow-md hover:border-primary/30`}
              >
                <div className="flex gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    notification.type === 'message' ? 'bg-blue-100 text-blue-600' :
                    notification.type === 'appointment' ? 'bg-green-100 text-green-600' :
                    'bg-amber-100 text-amber-600'
                  }`}>
                    <span className="material-symbols-outlined">
                      {notification.type === 'message' ? 'chat' :
                       notification.type === 'appointment' ? 'calendar_today' :
                       'info'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className={`font-bold text-sm truncate ${notification.read ? 'text-on-surface' : 'text-primary'}`}>
                        {notification.title}
                      </h3>
                      {!notification.read && (
                        <span className="w-2 h-2 bg-primary rounded-full shrink-0 mt-1.5 ms-2"></span>
                      )}
                    </div>
                    <p className="text-sm text-on-surface-variant line-clamp-2 mb-2 leading-relaxed">
                      {notification.message}
                    </p>
                    <div className="flex justify-between items-center text-[10px] text-on-surface-variant/60 font-medium">
                      <span>{formatDistanceToNow(notification.createdAt, { addSuffix: true, locale })}</span>
                      {notification.link && (
                        <a href={notification.link} className="text-primary hover:underline flex items-center gap-0.5">
                          عرض <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
