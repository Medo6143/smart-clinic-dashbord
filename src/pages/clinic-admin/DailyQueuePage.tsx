import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import type { Appointment } from "@/domain/entities/Appointment";
import { format, isSameDay, parseISO } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { 
  IoArrowBackOutline, 
  IoArrowForwardOutline,
  IoPrintOutline,
  IoCheckmarkCircle,
  IoTimeOutline,
  IoPersonOutline,
  IoEllipsisVertical,
  IoEyeOutline,
  IoPlayOutline,
  IoCalendarOutline
} from "react-icons/io5";

const appointmentRepo = new FirebaseAppointmentRepository();

export default function DailyQueuePage() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const locale = isRtl ? ar : enUS;

  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [visitCounts, setVisitCounts] = useState<Record<string, number>>({});
  const [estimatedWait, setEstimatedWait] = useState<number>(0);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const selectedDate = useMemo(() => {
    return date ? parseISO(date) : new Date();
  }, [date]);

  // Fetch visit counts for all patients in the queue
  const fetchVisitCounts = useCallback(async (appts: Appointment[]) => {
    const counts: Record<string, number> = {};
    for (const app of appts) {
      if (!counts[app.patientId]) {
        const count = await appointmentRepo.getPatientVisitCount(app.patientId, app.doctorId);
        counts[app.patientId] = count;
      }
    }
    setVisitCounts(counts);
  }, []);

  useEffect(() => {
    if (!user?.uid || !clinicId) return;

    const unsubscribe = appointmentRepo.subscribeToQueue(user.uid, (data) => {
      const dayAppts = data.filter(a => {
        const d = a.date instanceof Date ? a.date : new Date(a.date);
        return isSameDay(d, selectedDate);
      });
      
      const sorted = dayAppts.sort((a, b) => (a.turnNumber || 0) - (b.turnNumber || 0));
      setAppointments(sorted);
      fetchVisitCounts(sorted);
      
      // Calculate estimated wait for the last person
      appointmentRepo.getEstimatedWait(user.uid, selectedDate).then(setEstimatedWait);
      
      setLoading(false);
    }, clinicId);

    return () => unsubscribe();
  }, [user?.uid, clinicId, selectedDate, fetchVisitCounts]);

  const handleStatusChange = async (appointmentId: string, newStatus: string) => {
    setActionLoading(appointmentId);
    try {
      await appointmentRepo.updateStatus(appointmentId, newStatus as any);
    } catch (error) {
      console.error("Status update error:", error);
    } finally {
      setActionLoading(null);
    }
  };

  const currentPatient = appointments.find(a => a.status === "in_progress");

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-gray-400 animate-pulse uppercase tracking-widest">
          {isRtl ? "جاري تنظيم الطابور..." : "Organizing Queue..."}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-8" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Premium Header Container */}
      <div className="relative overflow-hidden bg-white/40 backdrop-blur-xl border border-white/20 p-8 rounded-[2rem] shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-4 text-right">
            <button 
              onClick={() => navigate('/clinic-admin/queue')}
              className="group flex items-center gap-2 text-primary/60 hover:text-primary transition-all text-xs font-bold uppercase tracking-widest"
            >
              {isRtl ? <IoArrowForwardOutline /> : <IoArrowBackOutline />}
              {isRtl ? "العودة للجدول" : "Back to Calendar"}
            </button>
            <h1 className="text-4xl md:text-6xl font-black text-gray-900 tracking-tight leading-none">
              {format(selectedDate, "EEEE", { locale })}
            </h1>
            <div className="flex items-center gap-2 opacity-50">
              <IoCalendarOutline className="text-xl" />
              <span className="text-lg font-bold">{format(selectedDate, "d MMMM yyyy", { locale })}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="px-8 py-4 bg-white/60 rounded-3xl border border-white/40 text-center min-w-[140px]">
              <span className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{isRtl ? "إجمالي الحالات" : "Total Sessions"}</span>
              <span className="text-3xl font-black text-gray-900">{appointments.length}</span>
            </div>
            <div className="px-8 py-4 bg-primary/5 rounded-3xl border border-primary/10 text-center min-w-[140px]">
              <span className="block text-[10px] font-black text-primary/60 uppercase tracking-widest mb-1">{isRtl ? "وقت الانتظار" : "Est. Wait"}</span>
              <span className="text-3xl font-black text-primary">{estimatedWait} <span className="text-xs">{isRtl ? 'د' : 'm'}</span></span>
            </div>
            <button 
              onClick={() => window.print()}
              className="w-16 h-16 rounded-3xl bg-gray-900 text-white hover:bg-primary transition-all flex items-center justify-center shadow-lg active:scale-95 no-print"
            >
              <IoPrintOutline className="text-2xl" />
            </button>
          </div>
        </div>
        
        {/* Abstract Background Shapes */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -z-0 translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/5 rounded-full blur-3xl -z-0 -translate-x-1/2 translate-y-1/2" />
      </div>

      {/* Modern Queue Table */}
      <div className="bg-white/60 backdrop-blur-xl border border-white/20 rounded-[2.5rem] shadow-2xl overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'رقم الدور' : 'Turn'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'المريض' : 'Patient'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'العمر' : 'Age'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'الزيارات السابقة' : 'Visits'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'الوقت' : 'Time'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{isRtl ? 'الحالة' : 'Status'}</th>
                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/50">
              {appointments.map((app, idx) => (
                <tr 
                  key={app.id} 
                  className={`group hover:bg-white/80 transition-all duration-300 ${app.status === 'in_progress' ? 'bg-primary/[0.03]' : ''}`}
                >
                  <td className="p-6">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg ${
                      app.status === 'in_progress' ? 'bg-primary text-white scale-110 shadow-lg' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {app.turnNumber || idx + 1}
                    </div>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center justify-end gap-3">
                      <div className="text-right">
                        <p className="font-bold text-gray-900 group-hover:text-primary transition-colors">{app.patientName}</p>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-tighter">ID: {app.patientId.slice(-6)}</p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-100 to-gray-50 flex items-center justify-center text-gray-400 font-bold">
                        {app.patientName.charAt(0)}
                      </div>
                    </div>
                  </td>
                  <td className="p-6">
                    <span className="text-sm font-bold text-gray-600">{app.patientAge ? `${app.patientAge} ${isRtl ? 'سنة' : 'yrs'}` : '—'}</span>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className={`text-sm font-black ${visitCounts[app.patientId] > 3 ? 'text-primary' : 'text-gray-900'}`}>
                        {visitCounts[app.patientId] || 0}
                      </span>
                      <IoEyeOutline className="text-gray-300" />
                    </div>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center justify-end gap-2 text-gray-500">
                      <span className="text-sm font-bold">{app.slotTime || '--:--'}</span>
                      <IoTimeOutline />
                    </div>
                  </td>
                  <td className="p-6 text-right">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      app.status === 'in_progress' ? 'bg-primary/10 text-primary animate-pulse' :
                      app.status === 'completed' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-500'
                    }`}>
                      {app.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-6">
                    <div className="flex items-center justify-center gap-2">
                       {app.status === 'confirmed' && (
                        <button 
                          onClick={() => handleStatusChange(app.id, 'in_progress')}
                          disabled={!!currentPatient || actionLoading === app.id}
                          className="w-10 h-10 bg-primary/10 text-primary hover:bg-primary hover:text-white rounded-xl transition-all flex items-center justify-center disabled:opacity-20"
                          title={isRtl ? "بدأ الكشف" : "Start Visit"}
                        >
                          <IoPlayOutline className="text-lg" />
                        </button>
                      )}
                      {app.status === 'in_progress' && (
                        <button 
                          onClick={() => handleStatusChange(app.id, 'completed')}
                          disabled={actionLoading === app.id}
                          className="w-10 h-10 bg-green-500 text-white hover:bg-green-600 rounded-xl transition-all flex items-center justify-center"
                          title={isRtl ? "إتمام" : "Complete"}
                        >
                          <IoCheckmarkCircle className="text-lg" />
                        </button>
                      )}
                      <button className="w-10 h-10 hover:bg-gray-100 text-gray-400 rounded-xl transition-all flex items-center justify-center">
                        <IoEllipsisVertical />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Empty State */}
      {appointments.length === 0 && (
        <div className="py-32 flex flex-col items-center justify-center bg-white/40 border-4 border-dashed border-gray-100 rounded-[3rem] text-center">
          <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center mb-6">
            <IoPersonOutline className="text-4xl text-gray-200" />
          </div>
          <h2 className="text-2xl font-black text-gray-900 mb-2 uppercase tracking-tight">{isRtl ? "الطابور فارغ" : "Queue Empty"}</h2>
          <p className="text-gray-400 font-medium">{isRtl ? "لم يتم تسجيل أي مواعيد لهذا اليوم حتى الآن." : "No appointments scheduled for this date."}</p>
        </div>
      )}

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        .animate-fade-in { animation: fade-in 0.8s ease-out; }
        
        @media print {
          .no-print { display: none !important; }
          .max-w-7xl { max-width: 100% !important; padding: 0 !important; }
          table { width: 100% !important; border-top: 2px solid #000; }
          th, td { border-bottom: 1px solid #ddd !important; }
          .bg-white\/40 { background: white !important; }
        }
      `}</style>
    </div>
  );
}
