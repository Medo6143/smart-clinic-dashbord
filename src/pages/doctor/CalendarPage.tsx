import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useAppointments } from "@/hooks/useAppointments";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { CalendarView } from "@/components/dashboard/CalendarView";

export default function DoctorCalendarPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const { appointments, loading } = useAppointments(clinicId);

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.doctorId === user?.uid),
    [appointments, user?.uid]
  );

  if (loading) return <LoadingSkeleton variant="stat" className="p-8" />;

  return (
    <div className="p-8 space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <section className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${isRtl ? "text-right" : "text-left"}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? "التقويم" : "Calendar"}
          </h1>
          <p className="text-on-surface-variant">
            {isRtl ? "عرض المواعيد حسب التاريخ" : "View appointments by date"}
          </p>
        </div>
      </section>

      {/* Calendar */}
      <section>
        <CalendarView appointments={myAppointments} doctorId={user?.uid} />
      </section>
    </div>
  );
}
