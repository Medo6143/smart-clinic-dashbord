import { useAuth } from "@/providers/AuthProvider";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { useTranslation } from "react-i18next";
import { CalendarView } from "@/components/dashboard/CalendarView";
import { useAppointments } from "@/hooks/useAppointments";

export default function DashboardPage() {
  const { user, clinicId } = useAuth();
  const { stats, upcomingAppointments, loading } = useDashboardStats(clinicId);
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { appointments } = useAppointments(clinicId);

  if (loading) {
    return <div className="flex items-center justify-center min-h-[400px]">Loading dynamic stats...</div>;
  }

  const statCards = [
    { label: isRtl ? "مرضى اليوم" : "Today's Patients", value: stats.todayPatients, trend: "+12%", icon: "person", color: "hover:bg-primary" },
    { label: isRtl ? "إجمالي الحجوزات" : "Total Bookings", value: stats.totalBookings, trend: "+5%", icon: "event_available", color: "hover:bg-secondary" },
    { label: isRtl ? "الإيرادات الشهرية" : "Monthly Revenue", value: `${stats.monthlyRevenue.toLocaleString()} EGP`, trend: "Dynamic", icon: "payments", color: "hover:bg-tertiary" },
    { label: isRtl ? "معدل الرضا" : "Satisfaction Rate", value: stats.satisfaction, trend: "98%", icon: "star", color: "hover:bg-on-background" }
  ];

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Hero Section */}
      <section className={`flex flex-col md:flex-row justify-between items-end gap-6 ${isRtl ? 'text-right' : 'text-left'}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? `مرحباً ${user?.displayName?.split(' ')[0] ?? "دكتور"}` : `Welcome Dr. ${user?.displayName?.split(' ')[0] ?? "Clinician"}`}
          </h1>
          <p className="text-on-surface-variant max-w-md">
            {isRtl 
              ? `لديك اليوم ${stats.todayPatients} مريضاً مؤكداً في قائمة الانتظار.` 
              : `You have ${stats.todayPatients} confirmed patients in the queue today.`}
          </p>
        </div>
        <div className="flex gap-3">
          <div className="bg-surface-container-lowest editorial-shadow rounded-xl p-4 flex flex-col items-center min-w-[120px]">
            <span className="text-[10px] text-tertiary font-bold uppercase tracking-widest mb-1">{isRtl ? "حالة العيادة" : "Clinic Status"}</span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-secondary rounded-full animate-pulse"></span>
              <span className="font-bold text-on-surface">{isRtl ? "نشط الآن" : "Active Now"}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => (
          <div key={i} className={`bg-surface-container-lowest p-6 rounded-xl editorial-shadow group ${stat.color} transition-all duration-300 cursor-pointer`}>
            <div className="flex justify-between items-start mb-4">
              <div className="p-2 bg-primary-container/10 rounded-lg group-hover:bg-white/20">
                <span className="material-symbols-outlined text-primary group-hover:text-white uppercase">{stat.icon}</span>
              </div>
              <span className="text-secondary text-xs font-bold flex items-center gap-1 bg-secondary-container/20 px-2 py-1 rounded group-hover:bg-white/30 group-hover:text-white">
                {stat.trend}
              </span>
            </div>
            <div className="text-2xl font-headline font-extrabold text-on-surface group-hover:text-white mb-1 tabular-nums">{stat.value}</div>
            <div className="text-[10px] text-on-surface-variant group-hover:text-white/80 font-black uppercase tracking-widest">{stat.label}</div>
          </div>
        ))}
      </section>

      {/* Calendar */}
      <section>
        <CalendarView appointments={appointments} />
      </section>

      {/* Tables & Analytics Section */}
      <section className={`grid grid-cols-1 lg:grid-cols-12 gap-8 ${isRtl ? 'text-right' : 'text-left'}`}>
        {/* Upcoming Queue */}
        <div className="lg:col-span-12 xl:col-span-8 bg-surface-container-lowest rounded-xl editorial-shadow overflow-hidden">
          <div className="px-7 py-6 flex justify-between items-center bg-surface-container-low/20">
            <h2 className="font-black text-xs uppercase tracking-widest text-on-surface/40">{isRtl ? "المواعيد القادمة" : "Upcoming Queue"}</h2>
            <button className="text-primary text-[10px] font-black uppercase tracking-widest hover:underline">{isRtl ? "عرض الكل" : "View All"}</button>
          </div>
          <div className="overflow-x-auto">
            <table className={`w-full ${isRtl ? 'text-right' : 'text-left'}`}>
              <thead>
                <tr className="bg-surface-container-low text-[10px] font-black text-on-surface-variant tracking-wider uppercase">
                  <th className="px-6 py-3">{isRtl ? "المريض" : "Patient"}</th>
                  <th className="px-6 py-3">{isRtl ? "الوقت" : "Time"}</th>
                  <th className="px-6 py-3">{isRtl ? "الحالة" : "Status"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {upcomingAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-8 text-center text-on-surface-variant italic">{isRtl ? "لا توجد مواعيد قادمة" : "No upcoming appointments"}</td>
                  </tr>
                ) : (
                  upcomingAppointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-surface-container-low/50 transition-colors cursor-pointer group">
                      <td className="px-6 py-4">
                        <div className={`flex items-center gap-3 ${isRtl ? 'flex-row' : 'flex-row-reverse justify-end'}`}>
                          <div className="w-8 h-8 rounded-lg bg-primary-container/10 flex items-center justify-center font-black text-xs text-primary group-hover:bg-primary group-hover:text-white transition-colors uppercase">
                            {appt.patientName?.charAt(0) || "P"}
                          </div>
                          <span className="text-xs font-black uppercase tracking-tight">{appt.patientName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs font-bold tabular-nums">
                        {new Date(appt.date).toLocaleTimeString(isRtl ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-6 py-4">
                        <div className={`flex items-center gap-2 ${isRtl ? 'justify-end' : 'justify-start'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${appt.status === 'completed' ? 'bg-secondary' : 'bg-primary'}`}></span>
                          <span className={`text-[10px] font-black uppercase tracking-widest ${appt.status === 'completed' ? 'text-secondary' : 'text-primary'}`}>{appt.status}</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Analytics Widgets */}
        <div className="lg:col-span-12 xl:col-span-4 space-y-8">
           {/* Revenue Mini Chart */}
           <div className="bg-surface-container-lowest p-8 rounded-xl editorial-shadow">
              <h2 className="font-black text-xs uppercase tracking-widest text-on-surface/40 mb-6">{isRtl ? "اتجاه الإيرادات" : "Revenue Trend"}</h2>
              <div className="h-32 flex items-end gap-2 px-2">
                {stats.weeklyRevenue.map((val, i) => (
                  <div key={i} className="flex-1 bg-primary/10 rounded-t-lg group relative h-full flex flex-col justify-end">
                    <div 
                      className="bg-primary rounded-t-lg transition-all duration-500 marquee-bar" 
                      style={{ height: `${(val / (Math.max(...stats.weeklyRevenue) || 1)) * 100}%` }}
                    ></div>
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-[8px] font-black bg-on-background text-white px-1.5 py-0.5 rounded uppercase">W{i+1}: {val}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-between text-[8px] font-black text-on-surface/30 uppercase tracking-tighter px-2">
                <span>Week 1</span>
                <span>Week 4</span>
              </div>
           </div>

           {/* Demographic Quick Stats */}
           <div className="bg-primary p-8 rounded-xl editorial-shadow text-white">
              <h2 className="font-black text-xs uppercase tracking-widest opacity-60 mb-6">{isRtl ? "تحليل المرضى" : "Patient Analysis"}</h2>
              <div className="flex justify-between items-center mb-8">
                <div>
                   <div className="text-3xl font-black tracking-tighter">{stats.demographics.male + stats.demographics.female}%</div>
                   <div className="text-[10px] font-bold uppercase opacity-80">{isRtl ? "بناءً على نشاط اليوم" : "Based on activity"}</div>
                </div>
                <div className="w-16 h-16 relative">
                   <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="4"></circle>
                      <circle cx="18" cy="18" r="16" fill="none" stroke="white" strokeWidth="4" strokeDasharray={`${stats.demographics.female}, 100`}></circle>
                   </svg>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-white/10 p-3 rounded-lg">
                    <div className="text-[9px] font-black uppercase opacity-60 mb-1">{isRtl ? "إناث" : "Female"}</div>
                    <div className="text-xl font-black">{stats.demographics.female}%</div>
                 </div>
                 <div className="bg-white/10 p-3 rounded-lg">
                    <div className="text-[9px] font-black uppercase opacity-60 mb-1">{isRtl ? "ذكور" : "Male"}</div>
                    <div className="text-xl font-black">{stats.demographics.male}%</div>
                 </div>
              </div>
           </div>
        </div>
      </section>
    </div>
  );
}
