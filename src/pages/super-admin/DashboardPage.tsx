import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TopNav, PageContainer } from '@/components/layout';
import { StatCard, Card, CardHeader, CardContent, Button } from '@/components/ui';
import { FirebaseClinicRepository } from '@/data/repositories/FirebaseClinicRepository';
import { FirebaseUserRepository } from '@/data/repositories/FirebaseUserRepository';
import { FirebaseAppointmentRepository } from '@/data/repositories/FirebaseAppointmentRepository';
import { db } from '@/lib/firebase/config';
import { collection, getDocs, query, where, Timestamp } from 'firebase/firestore';
import { Collections } from '@/constants/collections';
import type { StatCardProps } from '@/components/ui/StatCard';

const clinicRepo = new FirebaseClinicRepository();
const userRepo = new FirebaseUserRepository();
const appointmentRepo = new FirebaseAppointmentRepository();

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<StatCardProps[]>([]);
  const [recentClinics, setRecentClinics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [clinics, users, appointments] = await Promise.all([
          clinicRepo.getAll(),
          userRepo.getAll(),
          appointmentRepo.getAll()
        ]);

        const today = new Date().toDateString();
        const todayAppts = appointments.filter(a => new Date(a.date).toDateString() === today);
        
        // Real monthly revenue from finance collection
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        let revenue = 0;
        try {
          const finSnap = await getDocs(collection(db, Collections.FINANCE));
          finSnap.forEach(d => {
            const data = d.data();
            const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(data.createdAt || data.date);
            if (createdAt >= startOfMonth) revenue += (data.amount || 0);
          });
        } catch { /* finance collection may not exist yet */ }

        setStats([
          {
            title: 'إجمالي العيادات',
            value: clinics.length.toString(),
            change: { value: 10, trend: 'up' as const },
            icon: 'medical_services',
            iconColor: 'primary' as const,
            description: 'عيادة مسجلة بالنظام',
          },
          {
            title: 'إجمالي المستخدمين',
            value: users.length.toString(),
            change: { value: 5, trend: 'up' as const },
            icon: 'group',
            iconColor: 'secondary' as const,
            description: 'مستخدم مسجل',
          },
          {
            title: 'المواعيد اليوم',
            value: todayAppts.length.toString(),
            change: { value: 0, trend: 'up' as const },
            icon: 'calendar_today',
            iconColor: 'tertiary' as const,
            description: 'في جميع العيادات',
          },
          {
            title: 'الإيرادات الشهرية',
            value: revenue.toLocaleString(),
            change: { value: 8, trend: 'up' as const },
            icon: 'payments',
            iconColor: 'primary' as const,
            description: 'جنيه مصري',
          },
        ]);

        // Recent Clinics
        const sorted = [...clinics].sort((a, b) => {
          const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
          const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
          return dateB - dateA;
        }).slice(0, 5);
        
        setRecentClinics(sorted.map(c => ({
          name: c.name,
          location: c.addressAr || 'غير محدد',
          patients: users.filter(u => u.clinicId === c.id && u.role === 'patient').length,
          status: c.isActive ? 'active' : 'pending'
        })));

      } catch (error) {
        console.error("Dashboard error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <>
      <TopNav
        title="لوحة تحكم المدير العام"
        breadcrumbs={[
          { label: 'الرئيسية' },
          { label: 'لوحة التحكم' },
        ]}
        actions={
          <Button variant="primary" leftIcon={<span className="material-symbols-outlined">add</span>}>
            إضافة عيادة جديدة
          </Button>
        }
      />

      <PageContainer>
        {loading ? (
          <div className="p-12 text-center text-on-surface/50 font-bold uppercase tracking-widest text-sm animate-pulse">
            جاري تحميل البيانات...
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 animate-fade-in-up">
              {stats.map((stat, index) => (
                <StatCard key={index} {...stat} />
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Clinics */}
              <Card>
                <CardHeader
                  title="العيادات الجديدة"
                  description="آخر العيادات المضافة للنظام"
                  action={
                    <Button variant="ghost" size="sm">
                      عرض الكل
                    </Button>
                  }
                />
                <CardContent className="mt-6">
                  <div className="space-y-4">
                    {recentClinics.map((clinic, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 rounded-xl hover:bg-surface-container transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-primary-fixed flex items-center justify-center">
                            <span className="material-symbols-outlined text-primary">
                              medical_services
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-on-surface">{clinic.name}</p>
                            <p className="text-sm text-on-surface-variant flex items-center gap-1 mt-0.5">
                              <span className="material-symbols-outlined text-sm">location_on</span>
                              {clinic.location}
                            </p>
                          </div>
                        </div>
                        <div className="text-end">
                          <p className="text-lg font-semibold text-on-surface">{clinic.patients}</p>
                          <p className="text-xs text-on-surface-variant">مريض</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader
                  title="إجراءات سريعة"
                  description="الإجراءات الأكثر استخداماً"
                />
                <CardContent className="mt-6">
                  <div className="grid grid-cols-2 gap-4">
                    <Link to="/super-admin/clinics/new" className="p-6 rounded-xl bg-surface-container hover:bg-surface-container-high transition-all hover:-translate-y-1 text-center">
                      <span className="material-symbols-outlined text-4xl text-primary mb-2">
                        add_circle
                      </span>
                      <p className="font-medium text-on-surface">إضافة عيادة</p>
                    </Link>
                    <Link to="/super-admin/users" className="p-6 rounded-xl bg-surface-container hover:bg-surface-container-high transition-all hover:-translate-y-1 text-center">
                      <span className="material-symbols-outlined text-4xl text-secondary mb-2">
                        person_add
                      </span>
                      <p className="font-medium text-on-surface">إضافة مدير</p>
                    </Link>
                    <Link to="/super-admin/reports" className="p-6 rounded-xl bg-surface-container hover:bg-surface-container-high transition-all hover:-translate-y-1 text-center">
                      <span className="material-symbols-outlined text-4xl text-tertiary mb-2">
                        analytics
                      </span>
                      <p className="font-medium text-on-surface">التقارير</p>
                    </Link>
                    <Link to="/super-admin/clinics" className="p-6 rounded-xl bg-surface-container hover:bg-surface-container-high transition-all hover:-translate-y-1 text-center">
                      <span className="material-symbols-outlined text-4xl text-primary mb-2">
                        settings
                      </span>
                      <p className="font-medium text-on-surface">الإعدادات</p>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* System Activity */}
            <Card className="mt-6">
              <CardHeader
                title="نشاط النظام"
                description="آخر التحديثات والإشعارات"
              />
              <CardContent className="mt-6">
                <div className="space-y-4">
                  {[1, 2, 3].map((_, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-4 p-4 rounded-xl hover:bg-surface-container transition-colors"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-primary text-sm">
                          notifications
                        </span>
                      </div>
                      <div className="flex-1">
                        <p className="text-on-surface font-medium">
                          تم إضافة مريض جديد في عيادة الشفاء
                        </p>
                        <p className="text-sm text-on-surface-variant mt-1">
                          منذ ساعتين
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </PageContainer>
    </>
  );
}
