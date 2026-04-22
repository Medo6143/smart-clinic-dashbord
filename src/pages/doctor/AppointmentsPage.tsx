import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useAppointments } from "@/hooks/useAppointments";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { SendFollowUpModal } from "@/components/followup/SendFollowUpModal";
import type { Appointment } from "@/domain/entities/Appointment";
import { useNavigate, useSearchParams } from "react-router-dom";

const appointmentRepo = new FirebaseAppointmentRepository();

export default function DoctorAppointmentsPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const { appointments, loading, updateStatus } = useAppointments(clinicId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dateParam = searchParams.get("date");
  const [filter, setFilter] = useState<"all" | "today" | "upcoming" | "selected">(dateParam ? "selected" : "today");
  const [modeFilter, setModeFilter] = useState<"all" | "online" | "offline">("all");
  const [statusUpdating, setStatusUpdating] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: string; patientName: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [followUpModal, setFollowUpModal] = useState<Appointment | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.doctorId === user?.uid),
    [appointments, user?.uid]
  );

  const filtered = useMemo(() => {
    let result = myAppointments;
    // Date filter
    switch (filter) {
      case "today":
        result = result.filter((a) => {
          const d = typeof a.date === "string" ? a.date.split("T")[0] : "";
          return d === todayStr;
        });
        break;
      case "upcoming":
        result = result.filter((a) => {
          const d = typeof a.date === "string" ? a.date.split("T")[0] : "";
          return d >= todayStr && a.status !== "cancelled";
        });
        break;
      case "selected":
        if (dateParam) {
          result = result.filter((a) => {
            const d = typeof a.date === "string" ? a.date.split("T")[0] : "";
            return d === dateParam;
          });
        }
        break;
    }
    // Mode filter
    if (modeFilter !== "all") {
      result = result.filter((a) => (a.consultationMode || a.type) === modeFilter);
    }
    return result;
  }, [myAppointments, filter, modeFilter, todayStr, dateParam]);

  const sorted = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const cmp = (a.date ?? "").localeCompare(b.date ?? "");
        return cmp !== 0 ? cmp : (a.time ?? "").localeCompare(b.time ?? "");
      }),
    [filtered]
  );

  const handleStatusChange = async (id: string, status: "confirmed" | "completed" | "cancelled") => {
    setStatusUpdating(id);
    try {
      await updateStatus(id, status);
    } catch (err) {
      console.error("Status update failed:", err);
    } finally {
      setStatusUpdating(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModal || !user?.uid) return;
    setStatusUpdating(rejectModal.id);
    try {
      await appointmentRepo.reject(rejectModal.id, {
        rejectedBy: user.uid,
        rejectedAt: new Date(),
        rejectionReason: rejectReason || (isRtl ? "تم الرفض بواسطة الدكتور" : "Rejected by doctor"),
      });
      setRejectModal(null);
      setRejectReason("");
    } catch (err) {
      console.error("Reject failed:", err);
    } finally {
      setStatusUpdating(null);
    }
  };

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedAppointments,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(sorted, 10);

  if (loading) return <LoadingSkeleton variant="table" lines={5} className="p-8" />;

  const filters: { key: typeof filter; label: string }[] = [
    ...(dateParam ? [{ key: "selected" as const, label: dateParam }] : []),
    { key: "today", label: isRtl ? "اليوم" : "Today" },
    { key: "upcoming", label: isRtl ? "القادمة" : "Upcoming" },
    { key: "all", label: isRtl ? "الكل" : "All" },
  ];

  const modeTabs: { key: typeof modeFilter; label: string; icon: string }[] = [
    { key: "all", label: isRtl ? "الكل" : "All", icon: "list" },
    { key: "online", label: isRtl ? "أونلاين" : "Online", icon: "videocam" },
    { key: "offline", label: isRtl ? "حضوري" : "Clinic", icon: "local_hospital" },
  ];

  return (
    <div className="p-8 space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <section className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${isRtl ? "text-right" : "text-left"}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? "مواعيدي" : "My Appointments"}
          </h1>
          <p className="text-on-surface-variant">
            {isRtl ? `${sorted.length} موعد` : `${sorted.length} appointments`}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* Calendar button */}
          <button
            onClick={() => navigate("/doctor/calendar")}
            className="px-5 py-2.5 bg-primary text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-container transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-sm">calendar_month</span>
            {isRtl ? "التقويم" : "Calendar"}
          </button>
          {/* Date filter pills */}
          <div className="flex items-center bg-surface-container-low p-1.5 rounded-full editorial-shadow border border-outline-variant/5">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-6 py-2 rounded-full text-[10px] font-black transition-all uppercase tracking-widest ${
                  filter === f.key
                    ? "bg-white text-primary editorial-shadow shadow-sm"
                    : "text-on-surface/60 hover:text-primary"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {/* Mode tabs */}
          <div className="flex items-center bg-surface-container-low p-1.5 rounded-full editorial-shadow border border-outline-variant/5">
            {modeTabs.map((m) => (
              <button
                key={m.key}
                onClick={() => setModeFilter(m.key)}
                className={`px-5 py-2 rounded-full text-[10px] font-black transition-all uppercase tracking-widest flex items-center gap-1.5 ${
                  modeFilter === m.key
                    ? "bg-white text-primary editorial-shadow shadow-sm"
                    : "text-on-surface/60 hover:text-primary"
                }`}
              >
                <span className="material-symbols-outlined text-sm">{m.icon}</span>
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Appointments List */}
      {sorted.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-16 border border-outline-variant/10 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-5xl text-on-surface/20 mb-4">event_busy</span>
          <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
            {isRtl ? "لا توجد مواعيد" : "No appointments found"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pagedAppointments.map((apt) => {
            const dateStr = typeof apt.date === "string" ? apt.date.split("T")[0] : "";
            const isToday = dateStr === todayStr;
            const displayDate = dateStr
              ? new Date(dateStr).toLocaleDateString(isRtl ? "ar-EG" : "en-US", { day: "2-digit", month: "short" })
              : "—";

            return (
              <div
                key={apt.id}
                className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 editorial-shadow flex flex-col md:flex-row items-center gap-6 hover:translate-y-[-1px] transition-all"
              >
                {/* Patient */}
                <div className={`flex items-center gap-4 flex-1 min-w-0 ${isRtl ? "flex-row" : "flex-row-reverse"}`}>
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-xl text-primary shrink-0">
                    {apt.patientName?.charAt(0)?.toUpperCase() || "P"}
                  </div>
                  <div className={`min-w-0 ${isRtl ? "text-right" : "text-left"}`}>
                    <h4 className="font-black text-on-surface uppercase tracking-tight truncate">{apt.patientName}</h4>
                    <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{apt.patientPhone}</p>
                    {apt.symptoms && (
                      <p className="text-[10px] text-on-surface-variant italic mt-0.5 truncate max-w-[200px]">{apt.symptoms}</p>
                    )}
                  </div>
                </div>

                {/* Date & Time */}
                <div className="flex items-center gap-6 shrink-0">
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest mb-1">
                      {isRtl ? "التاريخ" : "Date"}
                    </span>
                    <span className={`font-black text-sm tabular-nums ${isToday ? "text-primary" : "text-on-surface"}`}>
                      {isToday ? (isRtl ? "اليوم" : "Today") : displayDate}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest mb-1">
                      {isRtl ? "الوقت" : "Time"}
                    </span>
                    <span className="font-black text-sm tabular-nums text-on-surface">{apt.slotTime || apt.time || "—"}</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest mb-1">
                      {isRtl ? "النوع" : "Mode"}
                    </span>
                    <span className={`flex items-center gap-1 text-xs font-bold ${apt.consultationMode === "online" ? "text-blue-600" : "text-green-600"}`}>
                      <span className="material-symbols-outlined text-sm">{apt.consultationMode === "online" ? "videocam" : "local_hospital"}</span>
                      {apt.consultationMode === "online" ? (isRtl ? "أونلاين" : "Online") : (isRtl ? "حضوري" : "Clinic")}
                    </span>
                  </div>
                </div>

                {/* Priority */}
                {apt.priority === "urgent" || apt.priority === "emergency" ? (
                  <Badge variant="error">{apt.priority === "emergency" ? (isRtl ? "طوارئ" : "Emergency") : (isRtl ? "عاجل" : "Urgent")}</Badge>
                ) : null}

                {/* Status */}
                <span
                  className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border shrink-0 ${
                    apt.status === "confirmed"
                      ? "bg-secondary/10 text-secondary border-secondary/10"
                      : apt.status === "completed"
                      ? "bg-primary/10 text-primary border-primary/10"
                      : apt.status === "cancelled" || apt.status === "rejected"
                      ? "bg-error/10 text-error border-error/10"
                      : apt.status === "pending_approval"
                      ? "bg-blue-50 text-blue-600 border-blue-100"
                      : apt.status === "in_progress"
                      ? "bg-warning/10 text-warning border-warning/10"
                      : "bg-tertiary/10 text-tertiary border-tertiary/10"
                  }`}
                >
                  {apt.status === "confirmed"
                    ? isRtl ? "مؤكد" : "Confirmed"
                    : apt.status === "completed"
                    ? isRtl ? "مكتمل" : "Completed"
                    : apt.status === "cancelled"
                    ? isRtl ? "ملغي" : "Cancelled"
                    : apt.status === "pending_approval"
                    ? isRtl ? "بانتظار الموافقة" : "Awaiting Approval"
                    : apt.status === "in_progress"
                    ? isRtl ? "جارٍ" : "In Progress"
                    : apt.status === "rejected"
                    ? isRtl ? "مرفوض" : "Rejected"
                    : isRtl ? "في الانتظار" : "Pending"}
                </span>

                {/* Payment badge */}
                <span
                  className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest border shrink-0 ${
                    apt.paymentStatus === "paid" ? "bg-green-50 text-green-700 border-green-200" :
                    apt.paymentStatus === "failed" ? "bg-red-50 text-red-600 border-red-200" :
                    "bg-yellow-50 text-yellow-700 border-yellow-200"
                  }`}
                >
                  {apt.paymentStatus === "paid" ? (isRtl ? "مدفوع" : "Paid") :
                   apt.paymentStatus === "failed" ? (isRtl ? "فشل" : "Failed") :
                   (isRtl ? "غير مدفوع" : "Unpaid")}
                </span>

                {/* Meet link */}
                {apt.meetLink && (
                  <a href={apt.meetLink} target="_blank" rel="noopener noreferrer"
                    className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 hover:text-white transition-colors flex items-center gap-1 border border-blue-200 shrink-0"
                  >
                    <span className="material-symbols-outlined text-sm">videocam</span>
                    {isRtl ? "انضم" : "Join"}
                  </a>
                )}

                {/* Rejection reason display */}
                {apt.status === "rejected" && apt.rejectionReason && (
                  <span className="text-[10px] italic text-error max-w-[160px] truncate" title={apt.rejectionReason}>
                    {apt.rejectionReason}
                  </span>
                )}

                {/* Follow-up button for completed appointments */}
                {apt.status === "completed" && (
                  <button
                    onClick={() => setFollowUpModal(apt as unknown as Appointment)}
                    className="px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 hover:text-white transition-all border border-indigo-200 flex items-center gap-1 shrink-0"
                  >
                    <span className="material-symbols-outlined text-sm">monitoring</span>
                    {isRtl ? "متابعة" : "Follow Up"}
                  </button>
                )}

                {/* Actions */}
                {apt.status !== "completed" && apt.status !== "cancelled" && apt.status !== "rejected" && (
                  <div className="flex items-center gap-2 shrink-0">
                    {(apt.status === "pending" || apt.status === "pending_approval") && (
                      <button
                        disabled={statusUpdating === apt.id}
                        onClick={() => handleStatusChange(apt.id, "confirmed")}
                        className="px-4 py-2 bg-secondary/10 text-secondary rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-secondary hover:text-white transition-all disabled:opacity-50"
                      >
                        {isRtl ? "تأكيد" : "Confirm"}
                      </button>
                    )}
                    <button
                      disabled={statusUpdating === apt.id}
                      onClick={() => handleStatusChange(apt.id, "completed")}
                      className="px-4 py-2 bg-primary/10 text-primary rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all disabled:opacity-50"
                    >
                      {isRtl ? "إتمام" : "Complete"}
                    </button>
                    <button
                      disabled={statusUpdating === apt.id}
                      onClick={() => setRejectModal({ id: apt.id, patientName: apt.patientName })}
                      className="px-4 py-2 bg-error/10 text-error rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-error hover:text-white transition-all disabled:opacity-50"
                    >
                      {isRtl ? "رفض" : "Reject"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {sorted.length > 10 && (
        <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10">
          <Pagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      )}
      {/* Follow-Up Modal */}
      {followUpModal && user && clinicId && (
        <SendFollowUpModal
          isOpen={!!followUpModal}
          onClose={() => setFollowUpModal(null)}
          appointment={followUpModal}
          doctorId={user.uid}
          doctorName={user.displayName ?? "الدكتور"}
          clinicId={clinicId}
        />
      )}

      {/* Reject Modal */}
      <Modal
        isOpen={!!rejectModal}
        onClose={() => { setRejectModal(null); setRejectReason(""); }}
        title={isRtl ? "رفض الموعد" : "Reject Appointment"}
        width="sm"
      >
        <div className="space-y-5" dir={isRtl ? "rtl" : "ltr"}>
          <p className="text-sm text-on-surface-variant">
            {isRtl
              ? `هل أنت متأكد من رفض موعد ${rejectModal?.patientName}؟`
              : `Are you sure you want to reject ${rejectModal?.patientName}'s appointment?`}
          </p>
          <div>
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-1">
              {isRtl ? "سبب الرفض" : "Rejection Reason"}
            </label>
            <textarea
              className="w-full p-4 bg-surface-container-high rounded-2xl border-none focus:ring-2 focus:ring-error/20 text-sm font-bold resize-none outline-none"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={isRtl ? "اكتب سبب الرفض..." : "Enter rejection reason..."}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleReject}
              disabled={statusUpdating === rejectModal?.id}
              className="flex-1 bg-error text-white py-3.5 rounded-xl font-black text-sm uppercase tracking-widest hover:shadow-lg hover:shadow-error/20 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {statusUpdating === rejectModal?.id ? (isRtl ? "جاري الرفض..." : "Rejecting...") : (isRtl ? "تأكيد الرفض" : "Confirm Rejection")}
            </button>
            <button
              onClick={() => { setRejectModal(null); setRejectReason(""); }}
              className="px-6 py-3.5 bg-surface-container-low rounded-xl font-black text-sm text-on-surface-variant uppercase tracking-widest hover:bg-surface-container-high transition-all"
            >
              {isRtl ? "إلغاء" : "Cancel"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
