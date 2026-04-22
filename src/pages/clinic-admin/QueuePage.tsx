import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import type { Appointment } from "@/domain/entities/Appointment";
import { Badge } from "@/components/ui";
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths, 
  addDays, 
  subDays 
} from "date-fns";
import { ar, enUS } from "date-fns/locale";

const appointmentRepo = new FirebaseAppointmentRepository();

export default function QueuePage() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const locale = isRtl ? ar : enUS;

  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Subscribe to appointments for the clinic
  useEffect(() => {
    if (!user?.uid || !clinicId) return;

    const unsubscribe = appointmentRepo.subscribeToQueue(user.uid, (data) => {
      setAllAppointments(data);
      setLoading(false);
    }, clinicId);

    return () => unsubscribe();
  }, [user?.uid, clinicId]);

  // Derive day appointments
  const selectedDayAppointments = useMemo(() => {
    return allAppointments.filter(a => {
      const d = a.date instanceof Date ? a.date : new Date(a.date);
      return isSameDay(d, selectedDate);
    });
  }, [allAppointments, selectedDate]);

  // Calendar logic
  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const handleStatusChange = useCallback(async (appointmentId: string, newStatus: string) => {
    setActionLoading(appointmentId);
    try {
      await appointmentRepo.updateStatus(appointmentId, newStatus as any);
    } catch (error) {
      console.error("Status update error:", error);
    } finally {
      setActionLoading(null);
    }
  }, []);

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const nextDay = () => setSelectedDate(addDays(selectedDate, 1));
  const prevDay = () => setSelectedDate(subDays(selectedDate, 1));

  const handleDayClick = (day: Date) => {
    setSelectedDate(day);
    if (!isSameMonth(day, currentMonth)) {
      setCurrentMonth(startOfMonth(day));
    }
    // Navigate to separate page
    const isoDate = format(day, 'yyyy-MM-dd');
    navigate(`/clinic-admin/queue/${isoDate}`);
  };

  const currentPatient = selectedDayAppointments.find(a => a.status === "in_progress");

  if (loading) {
    return (
      <div className="p-12 text-center h-full flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary animate-spin rounded-full mx-auto mb-4"></div>
        <p className="text-xs font-black uppercase tracking-widest text-on-surface/40">
          {isRtl ? "جاري تحضير الجداول..." : "Synchronizing Schedules..."}
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)] animate-fade-in ${isRtl ? 'flex-row-reverse' : ''}`}>
      
      {/* ── Left Sidebar: Daily Schedule ── */}
      <aside className="w-full lg:w-[420px] shrink-0 flex flex-col bg-white rounded-[40px] shadow-2xl shadow-primary/5 border border-outline-variant/10 overflow-hidden">
        {/* Date Selector Header */}
        <div className="p-10 bg-surface-container-low/40 border-b border-outline-variant/5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-4xl font-black text-on-surface tracking-tighter uppercase leading-none">
              {format(selectedDate, "EEEE", { locale })}
            </h2>
            <div className="flex gap-2">
              <button onClick={prevDay} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white border border-outline-variant/10 text-on-surface hover:text-primary hover:shadow-lg transition-all active:scale-95">
                <span className="material-symbols-outlined text-2xl">{isRtl ? 'chevron_right' : 'chevron_left'}</span>
              </button>
              <button onClick={nextDay} className="w-12 h-12 flex items-center justify-center rounded-2xl bg-white border border-outline-variant/10 text-on-surface hover:text-primary hover:shadow-lg transition-all active:scale-95">
                <span className="material-symbols-outlined text-2xl">{isRtl ? 'chevron_left' : 'chevron_right'}</span>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3">
             <div className="w-2 h-2 rounded-full bg-secondary animate-pulse shadow-[0_0_8px_rgba(var(--secondary-rgb),0.5)]" />
             <p className="text-on-surface-variant font-black text-sm opacity-40 uppercase tracking-[0.2em]">
               {format(selectedDate, "d MMMM yyyy", { locale })}
             </p>
          </div>
        </div>

        {/* Schedule View */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 no-scrollbar bg-gray-50/10">
          {selectedDayAppointments.length > 0 ? (
            selectedDayAppointments
              .sort((a,b) => (a.time || '').localeCompare(b.time || ''))
              .map((app, idx) => (
              <div 
                key={app.id}
                className={`group flex items-center gap-5 p-5 rounded-3xl border transition-all animate-fade-in-up ${
                  app.status === 'in_progress' 
                    ? 'bg-primary text-white border-primary shadow-2xl shadow-primary/30 scale-[1.02]' 
                    : 'bg-white border-outline-variant/5 hover:border-primary/20 hover:shadow-xl hover:shadow-black/5'
                }`}
                style={{ animationDelay: `${idx * 0.05}s` }}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl shrink-0 transition-transform group-hover:rotate-3 ${
                  app.status === 'in_progress' ? 'bg-white/20' : 'bg-primary/5 text-primary'
                }`}>
                  {app.patientName.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h4 className={`font-black truncate tracking-tight text-lg ${app.status === 'in_progress' ? 'text-white' : 'text-on-surface'}`}>
                      {app.patientName}
                    </h4>
                    {app.patientAge && (
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        app.status === 'in_progress' ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {app.patientAge} {isRtl ? 'سنة' : 'Years'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`px-3 py-1 rounded-xl flex items-center gap-2 ${
                      app.status === 'in_progress' ? 'bg-white/10 text-white' : 'bg-primary/5 text-primary'
                    }`}>
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-60">
                        {isRtl ? 'الدور' : 'Turn'}
                      </span>
                      <span className="text-sm font-black italic">
                        #{app.turnNumber || idx + 1}
                      </span>
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-xl ${
                      app.status === 'in_progress' ? 'bg-white/10 text-white' : 'bg-surface-container-low text-on-surface-variant/60'
                    }`}>
                      {app.time || "—"}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {app.status === 'confirmed' && (
                    <button 
                      onClick={() => handleStatusChange(app.id, 'in_progress')}
                      disabled={!!currentPatient || actionLoading === app.id}
                      className="w-10 h-10 flex items-center justify-center rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all disabled:opacity-20 active:scale-90"
                    >
                      <span className="material-symbols-outlined text-xl">play_arrow</span>
                    </button>
                  )}
                  {app.status === 'in_progress' && (
                    <button 
                      onClick={() => handleStatusChange(app.id, 'completed')}
                      disabled={actionLoading === app.id}
                      className="px-4 h-10 flex items-center justify-center rounded-xl bg-white text-primary font-black text-[10px] uppercase tracking-widest hover:bg-white/90 transition-all active:scale-90"
                    >
                      Done
                    </button>
                  )}
                  {app.status === 'completed' && (
                    <span className="material-symbols-outlined text-green-500 font-black">check_circle</span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center px-10 py-20 grayscale opacity-40 pointer-events-none select-none">
              <div className="w-48 h-48 bg-surface-container-low rounded-full flex items-center justify-center mb-10 relative">
                 <div className="absolute inset-0 rounded-full border-4 border-dashed border-primary/20 animate-spin-slow" />
                 <span className="material-symbols-outlined text-8xl text-primary/40">bedtime</span>
              </div>
              <h3 className="text-2xl font-black text-on-surface uppercase tracking-tight mb-4">
                {isRtl ? "لا يوجد حجوزات" : "No Appointments"}
              </h3>
              <p className="text-sm font-medium text-on-surface-variant max-w-[220px] leading-relaxed">
                {isRtl ? "هذا اليوم لا يحتوي على أي مواعيد مسجلة حتى الآن." : "There are no appointments scheduled for this date."}
              </p>
            </div>
          )}
        </div>

        {/* Footer: Print Button */}
        <div className="p-10 bg-white border-t border-outline-variant/10">
          <button 
            onClick={() => window.print()}
            className="w-full py-5 bg-on-surface text-surface rounded-3xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-on-surface/10 hover:shadow-on-surface/30 hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-4 group"
          >
            <span className="material-symbols-outlined text-xl group-hover:rotate-12 transition-transform">print</span>
            <span>{isRtl ? "طباعة جدول اليوم" : "Print Schedule"}</span>
          </button>
        </div>
      </aside>

      {/* ── Main Panel: Monthly Calendar ── */}
      <main className="flex-1 bg-white rounded-[40px] shadow-2xl shadow-primary/5 border border-outline-variant/10 flex flex-col overflow-hidden">
        <header className="p-10 flex items-center justify-between border-b border-outline-variant/5">
          <div className={isRtl ? 'text-right' : 'text-left'}>
            <h1 className="text-6xl font-black text-on-surface tracking-tighter leading-none mb-4 uppercase">
              {format(currentMonth, "MMMM yyyy", { locale })}
            </h1>
            <div className={`flex items-center gap-8 ${isRtl ? 'flex-row-reverse' : ''}`}>
               <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-40">
                    {allAppointments.length} {isRtl ? "إجمالي الحجوزات" : "Total Sessions"}
                  </span>
               </div>
               <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-secondary" />
                  <span className="text-xs font-black uppercase tracking-widest text-on-surface-variant opacity-40">
                    {allAppointments.filter(a => a.status === 'completed').length} {isRtl ? "مكتمل" : "Completed Tasks"}
                  </span>
               </div>
            </div>
          </div>
          
          <div className="flex gap-4">
             <button onClick={prevMonth} className="w-16 h-16 rounded-[24px] bg-surface-container-low/50 border border-outline-variant/5 text-on-surface hover:bg-primary hover:text-white transition-all flex items-center justify-center shadow-xl shadow-black/5 hover:shadow-primary/20 hover:-translate-y-1 active:scale-90">
               <span className="material-symbols-outlined text-3xl">{isRtl ? 'chevron_right' : 'chevron_left'}</span>
             </button>
             <button onClick={() => { 
                const today = new Date();
                setSelectedDate(today);
                setCurrentMonth(startOfMonth(today));
             }} className="px-10 h-16 bg-surface-container-low/50 text-on-surface font-black uppercase tracking-[0.2em] text-xs rounded-[24px] hover:bg-primary hover:text-white transition-all shadow-xl shadow-black/5 hover:shadow-primary/20 hover:-translate-y-1 active:scale-90">
               {isRtl ? "اليوم" : "Today"}
             </button>
             <button onClick={nextMonth} className="w-16 h-16 rounded-[24px] bg-surface-container-low/50 border border-outline-variant/5 text-on-surface hover:bg-primary hover:text-white transition-all flex items-center justify-center shadow-xl shadow-black/5 hover:shadow-primary/20 hover:-translate-y-1 active:scale-90">
               <span className="material-symbols-outlined text-3xl">{isRtl ? 'chevron_left' : 'chevron_right'}</span>
             </button>
          </div>
        </header>

        <div className="flex-1 grid grid-cols-7 px-6 pb-6 mt-6">
          {/* Weekday Labels */}
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
            <div key={day} className="py-8 text-center text-[10px] font-black uppercase tracking-[0.3em] text-on-surface-variant opacity-25">
               {isRtl ? ({
                 'Sun': 'أحد', 'Mon': 'إثن', 'Tue': 'ثلا', 'Wed': 'أرب', 'Thu': 'خمي', 'Fri': 'جمعة', 'Sat': 'سبت'
               })[day] : day}
            </div>
          ))}

          {/* Calendar Grid */}
          {days.map((day, idx) => {
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isToday = isSameDay(day, new Date());
            const isSelected = isSameDay(day, selectedDate);
            const dayAppts = allAppointments.filter(a => {
              const d = a.date instanceof Date ? a.date : new Date(a.date);
              return isSameDay(d, day);
            });

            return (
              <button
                key={day.toISOString()}
                onClick={() => handleDayClick(day)}
                disabled={!isCurrentMonth}
                className={`group relative h-full min-h-[120px] p-5 border border-outline-variant/5 transition-all flex flex-col items-start ${
                  !isCurrentMonth ? 'opacity-5 cursor-default' : 'hover:bg-primary/[0.04] cursor-pointer'
                } ${isSelected ? 'bg-primary/[0.06] border-primary/20 z-10' : ''}`}
              >
                <div className="flex justify-between items-start w-full mb-4">
                  <span className={`w-10 h-10 flex items-center justify-center rounded-2xl text-base font-black transition-all ${
                    isToday ? 'bg-secondary text-white shadow-2xl shadow-secondary/40 scale-110' : 
                    isSelected ? 'bg-primary text-white shadow-xl shadow-primary/20' : 'text-on-surface-variant/40'
                  }`}>
                    {format(day, "d")}
                  </span>
                  {dayAppts.length > 0 && isCurrentMonth && (
                    <div className="flex -space-x-1">
                       {dayAppts.slice(0, 3).map((_, i) => (
                         <div key={i} className="w-2.5 h-2.5 rounded-full bg-primary border-2 border-white shadow-[0_0_8px_rgba(var(--primary-rgb),0.3)]" />
                       ))}
                    </div>
                  )}
                </div>

                <div className="flex-1 w-full space-y-1.5 overflow-hidden">
                  {isCurrentMonth && dayAppts.slice(0, 2).map((app) => (
                    <div key={app.id} className="text-[10px] font-bold text-on-surface-variant/70 bg-surface-container-low/50 px-3 py-1.5 rounded-xl truncate border border-outline-variant/5 group-hover:bg-white transition-colors">
                      {app.patientName}
                    </div>
                  ))}
                  {isCurrentMonth && dayAppts.length > 2 && (
                    <div className="text-[9px] font-black text-on-surface-variant opacity-20 px-2 pt-1">
                      + {dayAppts.length - 2} {isRtl ? "حجوزات" : "Events"}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </main>
      
      {/* ── Responsive Note ── */}
      <style>{`
        @media print {
          aside { width: 100% !important; border: none !important; box-shadow: none !important; }
          main, header, .no-print { display: none !important; }
          #root { padding: 0 !important; }
        }
      `}</style>
    </div>
  );
}
