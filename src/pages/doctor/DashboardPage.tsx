import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useAppointments } from "@/hooks/useAppointments";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { CalendarView } from "@/components/dashboard/CalendarView";

export default function DoctorDashboardPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const { appointments, loading } = useAppointments(clinicId);

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.doctorId === user?.uid),
    [appointments, user?.uid]
  );

  const todayStr = new Date().toISOString().split("T")[0];

  const todayQueue = useMemo(
    () =>
      myAppointments
        .filter((a) => {
          let d = "";
          if (a.date) {
            const dateObj = typeof a.date === "string" ? new Date(a.date) : a.date;
            // Get local YYYY-MM-DD
            d = new Date(dateObj.getTime() - dateObj.getTimezoneOffset() * 60000).toISOString().split("T")[0];
          }
          const localToday = new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000).toISOString().split("T")[0];
          return d === localToday && a.status !== "cancelled";
        })
        .sort((a, b) => (a.slotTime ?? "").localeCompare(b.slotTime ?? "")),
    [myAppointments, todayStr]
  );

  const stats = useMemo(() => {
    const confirmed = todayQueue.filter((a) => a.status === "confirmed").length;
    const completed = todayQueue.filter((a) => a.status === "completed").length;
    const pending = todayQueue.filter((a) => a.status === "pending").length;
    return { total: todayQueue.length, confirmed, completed, pending };
  }, [todayQueue]);

  if (loading) return <LoadingSkeleton variant="stat" className="p-8" />;

  const statCards = [
    { label: isRtl ? "مرضى اليوم" : "Today's Patients", value: stats.total, icon: "groups", color: "bg-primary/10 text-primary" },
    { label: isRtl ? "مؤكدة" : "Confirmed", value: stats.confirmed, icon: "event_available", color: "bg-secondary/10 text-secondary" },
    { label: isRtl ? "مكتملة" : "Completed", value: stats.completed, icon: "check_circle", color: "bg-secondary/10 text-secondary" },
    { label: isRtl ? "في الانتظار" : "Pending", value: stats.pending, icon: "hourglass_top", color: "bg-tertiary/10 text-tertiary" },
  ];

  return (
    <div className="p-8 space-y-10 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Hero */}
      <section className={`flex flex-col md:flex-row justify-between items-end gap-6 ${isRtl ? "text-right" : "text-left"}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? `مرحباً د. ${user?.displayName?.split(" ")[0] ?? ""}` : `Welcome Dr. ${user?.displayName?.split(" ")[0] ?? ""}`}
          </h1>
          <p className="text-on-surface-variant max-w-md">
            {isRtl
              ? `لديك ${stats.total} موعداً اليوم — ${stats.confirmed} مؤكد.`
              : `You have ${stats.total} appointments today — ${stats.confirmed} confirmed.`}
          </p>
        </div>
      </section>

      {/* Stat Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((s, i) => (
          <div key={i} className="bg-surface-container-lowest p-6 rounded-2xl editorial-shadow border border-outline-variant/10 group hover:translate-y-[-2px] transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-2xl ${s.color}`}>
                <span className="material-symbols-outlined text-2xl">{s.icon}</span>
              </div>
            </div>
            <p className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-1">{s.label}</p>
            <p className="text-3xl font-black tabular-nums text-on-surface">{s.value}</p>
          </div>
        ))}
      </section>

      {/* Calendar */}
      <section>
        <CalendarView appointments={myAppointments} doctorId={user?.uid} />
      </section>

      {/* Today's Queue */}
      <section>
        <h2 className="font-headline font-black text-xl text-on-surface tracking-tight mb-6 uppercase">
          {isRtl ? "طابور اليوم" : "Today's Queue"}
        </h2>
        {todayQueue.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-16 border border-outline-variant/10 flex flex-col items-center text-center">
            <span className="material-symbols-outlined text-5xl text-on-surface/20 mb-4">event_busy</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? "لا مواعيد لليوم" : "No appointments today"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {todayQueue.map((apt) => (
              <div
                key={apt.id}
                className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/10 editorial-shadow flex items-center gap-6 hover:translate-y-[-1px] transition-all"
              >
                {/* Patient avatar */}
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center font-black text-lg text-primary shrink-0">
                  {apt.patientName?.charAt(0)?.toUpperCase() || "P"}
                </div>

                {/* Info */}
                <div className={`flex-1 ${isRtl ? "text-right" : "text-left"}`}>
                  <h4 className="font-black text-on-surface uppercase tracking-tight">{apt.patientName}</h4>
                  <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{apt.patientPhone}</p>
                </div>

                {/* Time */}
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-lg">schedule</span>
                  <span className="font-black text-sm tabular-nums text-on-surface">{apt.slotTime || "—"}</span>
                </div>

                {/* Status badge */}
                <span
                  className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border ${
                    apt.status === "confirmed"
                      ? "bg-secondary/10 text-secondary border-secondary/10"
                      : apt.status === "completed"
                      ? "bg-primary/10 text-primary border-primary/10"
                      : "bg-tertiary/10 text-tertiary border-tertiary/10"
                  }`}
                >
                  {apt.status === "confirmed"
                    ? isRtl ? "مؤكد" : "Confirmed"
                    : apt.status === "completed"
                    ? isRtl ? "مكتمل" : "Completed"
                    : isRtl ? "في الانتظار" : "Pending"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
