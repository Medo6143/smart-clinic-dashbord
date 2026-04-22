import { useAuth } from "@/providers/AuthProvider";
import { Outlet } from "react-router-dom";
import { Sidebar, type NavItem } from "@/components/layout/Sidebar";
import { useTranslation } from "react-i18next";
import { useEffect, useState, useMemo } from "react";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationDrawer } from "@/components/layout/NotificationDrawer";
import { useChats } from "@/hooks/useChats";

export function DashboardLayout() {
  const { user, signOut, isSuperAdmin, role, clinicId } = useAuth();
  const { t, i18n } = useTranslation();
  const { unreadCount } = useNotifications(user?.uid);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const isDoctor = role === "doctor";
  const { rooms } = useChats(clinicId);
  const unreadMessages = useMemo(() => {
    if (!user?.uid) return 0;
    return rooms.filter(r => {
      const readAt = r.readBy?.[user.uid];
      const updatedAt = r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt;
      return r.lastSenderId && r.lastSenderId !== user.uid && (!readAt || updatedAt > readAt);
    }).length;
  }, [rooms, user?.uid]);

  const currentLang = i18n.language;
  const isRtl = currentLang === "ar";

  useEffect(() => {
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
    document.documentElement.lang = currentLang;
  }, [isRtl, currentLang]);

  const toggleLanguage = () => {
    const nextLang = currentLang === "ar" ? "en" : "ar";
    i18n.changeLanguage(nextLang);
  };

  // Navigation items based on role
  const superAdminNavItems: NavItem[] = [
    {
      label: 'لوحة التحكم',
      icon: 'dashboard',
      path: '/super-admin/dashboard',
    },
    {
      label: 'العيادات',
      icon: 'medical_services',
      path: '/super-admin/clinics',
    },
    {
      label: 'المواعيد',
      icon: 'calendar_today',
      path: '/super-admin/appointments',
    },
    {
      label: 'المستخدمين',
      icon: 'group',
      path: '/super-admin/users',
    },
    {
      label: 'التقارير',
      icon: 'analytics',
      path: '/super-admin/reports',
    },
    {
      label: 'الرسائل',
      icon: 'chat',
      path: '/super-admin/messages',
      badge: unreadMessages,
    },
    {
      label: 'الإعدادات',
      icon: 'settings',
      path: '/super-admin/settings',
    },
  ];

  const clinicAdminNavItems: NavItem[] = [
    {
      label: 'لوحة التحكم',
      icon: 'dashboard',
      path: '/clinic-admin/dashboard',
    },
    {
      label: 'المواعيد',
      icon: 'calendar_today',
      path: '/clinic-admin/appointments',
    },
    {
      label: 'المرضى',
      icon: 'group',
      path: '/clinic-admin/patients',
    },
    {
      label: 'الوصفات',
      icon: 'medical_information',
      path: '/clinic-admin/prescriptions',
    },
    {
      label: 'الرسائل',
      icon: 'chat',
      path: '/clinic-admin/messages',
      badge: unreadMessages,
    },
    {
      label: 'المالية',
      icon: 'payments',
      path: '/clinic-admin/finance',
    },
    {
      label: 'فريق العمل',
      icon: 'badge',
      path: '/clinic-admin/staff',
    },
    {
      label: 'التقارير',
      icon: 'analytics',
      path: '/clinic-admin/reports',
    },
    {
      label: 'الإعدادات',
      icon: 'settings',
      path: '/clinic-admin/settings',
    },
  ];

  const doctorNavItems: NavItem[] = [
    {
      label: 'لوحة التحكم',
      icon: 'dashboard',
      path: '/doctor/dashboard',
    },
    {
      label: 'مواعيدي',
      icon: 'calendar_today',
      path: '/doctor/appointments',
    },
    {
      label: 'مرضاي',
      icon: 'group',
      path: '/doctor/patients',
    },
    {
      label: 'الوصفات',
      icon: 'clinical_notes',
      path: '/doctor/prescriptions',
    },
    {
      label: 'الرسائل',
      icon: 'chat',
      path: '/doctor/messages',
      badge: unreadMessages,
    },
    {
      label: 'المتابعات',
      icon: 'monitoring',
      path: '/doctor/followups',
    },
  ];

  const navItems = isSuperAdmin ? superAdminNavItems : isDoctor ? doctorNavItems : clinicAdminNavItems;

  return (
    <div className="min-h-screen bg-surface flex" dir={isRtl ? "rtl" : "ltr"}>
      {/* Sidebar */}
      <Sidebar
        user={{
          name: user?.displayName || 'مدير النظام',
          role: isSuperAdmin ? 'مدير عام' : isDoctor ? 'طبيب' : 'مدير عيادة',
          avatar: user?.photoURL || undefined,
        }}
        navItems={navItems}
        onLogout={signOut}
      />

      {/* Main Content - Account for fixed sidebar */}
      <div className="flex-1 flex flex-col me-72">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-surface-container-lowest/80 backdrop-blur-xl flex justify-between items-center w-full px-8 py-4 border-b border-outline-variant/5">
          <div className="flex items-center gap-8">
            <div className="relative group hidden md:block">
              <span
                className={`material-symbols-outlined absolute ${
                  isRtl ? 'end-3' : 'start-3'
                } top-1/2 -translate-y-1/2 text-on-surface-variant text-lg`}
              >
                search
              </span>
              <input
                className={`${
                  isRtl ? 'pe-10 ps-4' : 'ps-10 pe-4'
                } py-2 bg-surface-container-low border-none rounded-xl text-sm w-80 focus:ring-2 focus:ring-primary transition-all outline-none`}
                placeholder={t('common.search') || 'بحث...'}
                type="text"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={toggleLanguage}
              className="px-3 py-1.5 flex items-center gap-2 text-on-surface-variant hover:bg-surface-container-low rounded-lg transition-all border border-outline-variant/10"
            >
              <span className="material-symbols-outlined text-lg">language</span>
              <span className="text-xs font-bold uppercase">{currentLang}</span>
            </button>
            <button 
              onClick={() => setIsNotificationDrawerOpen(true)}
              className="p-2 text-on-surface-variant hover:bg-surface-container-low rounded-lg transition-all relative"
            >
              <span className="material-symbols-outlined">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-2 end-2 w-2 h-2 bg-error rounded-full animate-pulse"></span>
              )}
            </button>
          </div>
        </header>

        <NotificationDrawer 
          isOpen={isNotificationDrawerOpen} 
          onClose={() => setIsNotificationDrawerOpen(false)} 
        />

        {/* Dynamic Page Content */}
        <main className="flex-1 bg-surface">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
