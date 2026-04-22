import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ManualBookingForm } from "@/components/appointments/ManualBookingForm";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import { FirebaseChatRepository } from "@/data/repositories/FirebaseChatRepository";
import { createManualBookingUseCase, type ManualBookingDetails } from "@/use-cases/appointments/createManualBooking";
import { useAuth } from "@/providers/AuthProvider";
import type { Appointment } from "@/domain/entities/Appointment";
import type { User } from "@/domain/entities/User";
import { Pagination, usePagination } from "@/components/ui/Pagination";

const appointmentRepo = new FirebaseAppointmentRepository();
const userRepo = new FirebaseUserRepository();
const clinicRepo = new FirebaseClinicRepository();
const createManualBooking = createManualBookingUseCase(appointmentRepo, userRepo);

type TabId = "pending_approval" | "confirmed" | "all";

export default function AppointmentsPage() {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId, user } = useAuth();
  
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBookingLoading, setIsBookingLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("pending_approval");
  const [rejectModal, setRejectModal] = useState<{ id: string; patientName: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [meetLinkModal, setMeetLinkModal] = useState<{ id: string; currentLink: string | null } | null>(null);
  const [meetLinkInput, setMeetLinkInput] = useState("");

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDoctorId, setSelectedDoctorId] = useState("");

  const refreshAppointments = async () => {
    if (!clinicId) return;
    const results = await appointmentRepo.getByClinic(clinicId);
    setAppointments(results);
  };

  useEffect(() => {
    if (!clinicId) { setIsLoading(false); return; }
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [appts, drs] = await Promise.all([
          appointmentRepo.getByClinic(clinicId),
          clinicRepo.getDoctors(clinicId)
        ]);
        setAppointments(appts);
        setDoctors(drs);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [clinicId]);

  const handleManualBooking = async (data: Omit<ManualBookingDetails, "clinicId">) => {
    if (!clinicId) return;
    setIsBookingLoading(true);
    try {
      await createManualBooking({ ...data, clinicId });
      setSuccess(isRtl ? "تمت إضافة الحجز بنجاح" : "Booking added successfully");
      setTimeout(() => setSuccess(null), 3000);
      setShowForm(false);
      await refreshAppointments();
    } catch (error) {
      console.error("Booking error:", error);
      alert(isRtl ? "حدث خطأ أثناء الحجز. حاول مرة أخرى." : "Booking error. Try again.");
    } finally {
      setIsBookingLoading(false);
    }
  };

  const handleMarkAsPaid = async (appointmentId: string) => {
    try {
      await appointmentRepo.update(appointmentId, { paymentId: "offline_paid", paymentStatus: "paid" });
      setSuccess(isRtl ? "تم تحصيل الدفع بنجاح" : "Payment collected successfully");
      setTimeout(() => setSuccess(null), 3000);
      await refreshAppointments();
    } catch (error) {
      console.error("Payment error:", error);
    }
  };

  const handleApprove = async (apt: Appointment) => {
    if (!user) return;
    setActionLoading(apt.id);
    try {
      await appointmentRepo.approve(apt.id, {
        approvedBy: user.uid,
        approvedAt: new Date(),
        meetLink: null, // Meet link added via Phase F
      });
      setSuccess(isRtl ? "تم قبول الموعد وإرسال التأكيد للمريض" : "Appointment approved — patient notified");
      setTimeout(() => setSuccess(null), 4000);
      await refreshAppointments();
    } catch (error) {
      console.error("Approve error:", error);
      alert(isRtl ? "فشل قبول الموعد" : "Failed to approve appointment");
    } finally {
      setActionLoading(null);
    }
  };

  const handleChangeStatus = async (appointmentId: string, newStatus: string) => {
    setActionLoading(appointmentId);
    try {
      await appointmentRepo.update(appointmentId, { status: newStatus as Appointment["status"] });
      setSuccess(isRtl ? "تم تغيير حالة الموعد" : "Appointment status updated");
      setTimeout(() => setSuccess(null), 3000);
      await refreshAppointments();
    } catch (error) {
      console.error("Status change error:", error);
      alert(isRtl ? "فشل تغيير الحالة" : "Failed to change status");
    } finally {
      setActionLoading(null);
    }
  };

  const handleChangePaymentStatus = async (appointmentId: string, newPaymentStatus: string) => {
    setActionLoading(appointmentId);
    try {
      const updateData: Partial<Appointment> = { paymentStatus: newPaymentStatus as Appointment["paymentStatus"] };
      if (newPaymentStatus === "paid" ) {
        updateData.paymentId = updateData.paymentId || "admin_manual";
      }
      await appointmentRepo.update(appointmentId, updateData);
      setSuccess(isRtl ? "تم تغيير حالة الدفع" : "Payment status updated");
      setTimeout(() => setSuccess(null), 3000);
      await refreshAppointments();
    } catch (error) {
      console.error("Payment status change error:", error);
      alert(isRtl ? "فشل تغيير حالة الدفع" : "Failed to change payment status");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveMeetLink = async () => {
    if (!meetLinkModal || !meetLinkInput.trim()) return;
    setActionLoading(meetLinkModal.id);
    try {
      // Update appointment with meet link
      await appointmentRepo.update(meetLinkModal.id, { meetLink: meetLinkInput.trim() });

      // Send meet link to patient chat
      const appointment = appointments.find(a => a.id === meetLinkModal.id);
      if (appointment && appointment.patientId && clinicId) {
        try {
          const chatRepo = new FirebaseChatRepository();
          // Get or create room with patient
          const roomId = await chatRepo.getOrCreateRoom(
            [appointment.patientId, user?.uid || clinicId],
            clinicId,
            {
              appointmentId: appointment.id,
              participantNames: {
                [appointment.patientId]: appointment.patientName || "Patient",
                [user?.uid || clinicId]: user?.displayName || "Clinic",
              }
            }
          );
          // Send system message with meet link
          const aptDateString = new Date(appointment.date).toLocaleDateString(isRtl ? "ar-EG" : "en-US", { day: "numeric", month: "long" });
          const aptTimeString = new Date(appointment.date).toLocaleTimeString(isRtl ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" });
          
          await chatRepo.sendMessage(
            roomId,
            user?.uid || clinicId,
            `الانضمام بموعد: ${aptDateString} الساعة ${aptTimeString}\nرابط الاجتماع: ${meetLinkInput.trim()}\n\nAppointment: ${aptDateString} at ${aptTimeString}\nMeeting Link: ${meetLinkInput.trim()}`,
            { senderName: user?.displayName || "Clinic", type: "system" }
          );
        } catch (chatErr) {
          console.error("Failed to send meet link to chat:", chatErr);
          // Don't fail the whole operation if chat fails
        }
      }

      setSuccess(isRtl ? "تم حفظ رابط الاجتماع وإرساله للمريض" : "Meet link saved and sent to patient");
      setTimeout(() => setSuccess(null), 3000);
      setMeetLinkModal(null);
      setMeetLinkInput("");
      await refreshAppointments();
    } catch (error) {
      console.error("Meet link error:", error);
      alert(isRtl ? "فشل حفظ الرابط" : "Failed to save meet link");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectModal || !user || !rejectReason.trim()) return;
    setActionLoading(rejectModal.id);
    try {
      await appointmentRepo.reject(rejectModal.id, {
        rejectedBy: user.uid,
        rejectedAt: new Date(),
        rejectionReason: rejectReason.trim(),
      });
      setSuccess(isRtl ? "تم رفض الموعد وسيتم استرداد المبلغ" : "Appointment rejected — refund initiated");
      setTimeout(() => setSuccess(null), 4000);
      setRejectModal(null);
      setRejectReason("");
      await refreshAppointments();
    } catch (error) {
      console.error("Reject error:", error);
    } finally {
      setActionLoading(null);
    }
  };

  const filteredAppointments = appointments.filter(appt => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch =
      (appt.patientName?.toLowerCase() || "").includes(searchLower) ||
      (appt.patientPhone || "").includes(searchLower);
    const matchesDoctor = selectedDoctorId === "" || appt.doctorId === selectedDoctorId;
    const matchesTab =
      activeTab === "all" ||
      (activeTab === "pending_approval" && appt.status === "pending_approval") ||
      (activeTab === "confirmed" && (appt.status === "confirmed" || appt.status === "in_progress"));
    return matchesSearch && matchesDoctor && matchesTab;
  });

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedAppointments,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filteredAppointments, 10);

  if (isLoading) {
    return <div className="p-12 text-center font-bold uppercase tracking-widest text-on-surface/40 animate-pulse">{t('common.loading')}...</div>;
  }

  return (
    <div className="space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>

      {/* Meet Link Modal */}
      {meetLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => { setMeetLinkModal(null); setMeetLinkInput(""); }} />
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6 z-10">
            <h3 className="font-black text-xl text-on-surface uppercase tracking-tight">
              {isRtl ? 'رابط الاجتماع' : 'Meeting Link'}
            </h3>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'أدخل رابط Google Meet أو Zoom للمريض والطبيب' : 'Enter a Google Meet or Zoom link for the patient and doctor'}
            </p>
            <input
              type="url"
              value={meetLinkInput}
              onChange={(e) => setMeetLinkInput(e.target.value)}
              placeholder={isRtl ? 'https://meet.google.com/xxx-xxxx-xxx' : 'https://meet.google.com/xxx-xxxx-xxx'}
              className="w-full border border-outline-variant/20 rounded-xl p-4 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary/30 outline-none text-left" dir="ltr"
            />
            <div className="flex gap-3 justify-end">
              <button onClick={() => { setMeetLinkModal(null); setMeetLinkInput(""); }}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-on-surface-variant hover:bg-surface-container transition-colors">
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                disabled={!meetLinkInput.trim() || !!actionLoading}
                onClick={handleSaveMeetLink}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-sm">save</span>
                {actionLoading ? '...' : (isRtl ? 'حفظ الرابط' : 'Save Link')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setRejectModal(null)} />
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6 z-10">
            <h3 className="font-black text-xl text-on-surface uppercase tracking-tight">
              {isRtl ? 'سبب الرفض' : 'Rejection Reason'}
            </h3>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? `رفض موعد: ${rejectModal.patientName}` : `Rejecting appointment for: ${rejectModal.patientName}`}
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={4}
              placeholder={isRtl ? "أدخل سبب الرفض..." : "Enter rejection reason..."}
              className="w-full border border-outline-variant/20 rounded-xl p-4 text-sm focus:ring-2 focus:ring-error/20 focus:border-error/30 outline-none resize-none"
            />
            <div className="flex gap-3 justify-end">
              <button onClick={() => { setRejectModal(null); setRejectReason(""); }}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-on-surface-variant hover:bg-surface-container transition-colors">
                {isRtl ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                disabled={!rejectReason.trim() || !!actionLoading}
                onClick={handleRejectConfirm}
                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {actionLoading ? '...' : (isRtl ? 'تأكيد الرفض' : 'Confirm Reject')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-black text-on-surface tracking-tight mb-2 uppercase">{t('appointments.title')}</h2>
          <p className="text-on-surface/60 font-medium">{t('appointments.subtitle')}</p>
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary text-white px-6 py-3.5 rounded-xl font-bold flex items-center gap-2 shadow-xl shadow-primary/20 hover:shadow-primary/40 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-xl">add</span>
            <span className="text-xs uppercase tracking-widest">{isRtl ? 'حجز جديد' : 'New Walk-in'}</span>
          </button>
        )}
      </header>

      {success && (
        <div className="bg-secondary/10 border border-secondary/20 text-secondary p-5 rounded-2xl font-black flex items-center gap-3 animate-bounce shadow-lg shadow-secondary/5">
          <span className="material-symbols-outlined">check_circle</span>
          <span className="text-sm uppercase tracking-tight">{success}</span>
        </div>
      )}

      {showForm ? (
        <div className="bg-surface-container-lowest p-10 rounded-3xl border border-outline-variant/10 editorial-shadow animate-fade-in-up">
          <div className="flex justify-between items-center mb-10">
            <h2 className="text-xl font-black text-on-surface uppercase tracking-tight">{isRtl ? 'حجز استشارة أونلاين' : 'New Online Consultation'}</h2>
            <button onClick={() => setShowForm(false)} className="text-on-surface-variant/60 hover:text-error transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
              <span className="material-symbols-outlined text-lg">close</span>
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
          <div className="max-w-xl mx-auto">
            <ManualBookingForm onSubmit={handleManualBooking} isLoading={isBookingLoading} doctors={doctors} onClose={() => setShowForm(false)} />
          </div>
        </div>
      ) : (
        <>
          {/* Tabs + Stats */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center bg-surface-container-low p-1.5 rounded-2xl gap-1">
              {([
                { id: "pending_approval", labelAr: "تحتاج موافقة", labelEn: "Needs Approval", count: appointments.filter(a => a.status === "pending_approval").length },
                { id: "confirmed",        labelAr: "مؤكدة",        labelEn: "Confirmed",      count: appointments.filter(a => a.status === "confirmed" || a.status === "in_progress").length },
                { id: "all",             labelAr: "الكل",          labelEn: "All",            count: appointments.length },
              ] as { id: TabId; labelAr: string; labelEn: string; count: number }[]).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                    activeTab === tab.id ? "bg-primary text-white shadow-sm" : "text-on-surface/60 hover:text-on-surface"
                  }`}
                >
                  {isRtl ? tab.labelAr : tab.labelEn}
                  {tab.count > 0 && (
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeTab === tab.id ? "bg-white/20" : "bg-surface-container"}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Search + Doctor filter */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface/30 text-sm">search</span>
                <input
                  className="pl-9 pr-4 py-2.5 bg-white border border-outline-variant/10 rounded-xl text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none w-52"
                  placeholder={t('appointments.searchPatient')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="px-4 py-2.5 bg-white border border-outline-variant/10 rounded-xl text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none"
              >
                <option value="">{isRtl ? 'كل الأطباء' : 'All Doctors'}</option>
                {doctors.map(dr => <option key={dr.uid} value={dr.uid}>د. {dr.displayName}</option>)}
              </select>
            </div>
          </div>

          {/* Appointment Cards */}
          <section className="space-y-3">
            {filteredAppointments.length === 0 ? (
              <div className="rounded-3xl p-20 border-2 border-dashed border-outline-variant/10 flex flex-col items-center justify-center text-center opacity-60">
                <span className="material-symbols-outlined text-5xl text-on-surface/20 mb-4">event_busy</span>
                <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
                  {isRtl ? 'لا توجد مواعيد مطابقة' : 'No matching appointments'}
                </p>
              </div>
            ) : pagedAppointments.map((apt) => (
              <div key={apt.id} className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/10 editorial-shadow hover:-translate-y-px transition-all">
                <div className="flex flex-col md:flex-row md:items-center gap-4">

                  {/* Avatar + Patient */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 shrink-0 flex items-center justify-center font-black text-lg text-primary">
                      {apt.patientName?.charAt(0).toUpperCase() || "P"}
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-on-surface uppercase tracking-tight truncate">{apt.patientName}</h4>
                      <p className="text-[10px] text-on-surface/40 font-bold">{apt.patientPhone}</p>
                      {apt.symptoms && (
                        <p className="text-[10px] text-on-surface-variant italic mt-0.5 truncate max-w-[200px]">{apt.symptoms}</p>
                      )}
                    </div>
                  </div>

                  {/* Date / Booked / Doctor / Mode */}
                  <div className="flex items-center gap-6 text-[10px] font-black uppercase text-on-surface/60">
                    <div>
                      <span className="block text-on-surface/30 mb-0.5">{isRtl ? 'موعد الكشف' : 'Appointment'}</span>
                      <span className="text-on-surface tabular-nums">
                        {new Date(apt.date).toLocaleDateString(isRtl ? "ar-EG" : "en-US", { day: "2-digit", month: "short" })}
                        {" "}
                        {new Date(apt.date).toLocaleTimeString(isRtl ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <div>
                      <span className="block text-on-surface/30 mb-0.5">{isRtl ? 'تاريخ الحجز' : 'Booked'}</span>
                      <span className="text-on-surface tabular-nums">
                        {apt.createdAt
                          ? new Date(apt.createdAt).toLocaleDateString(isRtl ? "ar-EG" : "en-US", { day: "2-digit", month: "short" }) + " " +
                            new Date(apt.createdAt).toLocaleTimeString(isRtl ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-on-surface/30 mb-0.5">{isRtl ? 'الطبيب' : 'Doctor'}</span>
                      <span className="text-on-surface">{apt.doctorName || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-on-surface/30 mb-0.5">{isRtl ? 'النوع' : 'Mode'}</span>
                      <span className="flex items-center gap-1 text-blue-600">
                        <span className="material-symbols-outlined text-sm">videocam</span>
                        {isRtl ? "أونلاين" : "Online"}
                      </span>
                    </div>
                  </div>

                  {/* Status + Payment dropdowns */}
                  <div className="flex flex-col gap-2">
                    {/* Appointment status */}
                    <select
                      value={apt.status}
                      disabled={actionLoading === apt.id}
                      onChange={(e) => handleChangeStatus(apt.id, e.target.value)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border outline-none cursor-pointer transition-colors ${
                        apt.status === "confirmed" ? "bg-green-50 text-green-700 border-green-200" :
                        apt.status === "pending_approval" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        apt.status === "pending" ? "bg-yellow-50 text-yellow-700 border-yellow-200" :
                        apt.status === "in_progress" ? "bg-primary/10 text-primary border-primary/20" :
                        apt.status === "completed" ? "bg-gray-100 text-gray-500 border-gray-200" :
                        apt.status === "rejected" ? "bg-red-50 text-red-600 border-red-200" :
                        apt.status === "cancelled" ? "bg-gray-100 text-gray-400 border-gray-200" :
                        "bg-surface-container border-outline-variant/20"
                      }`}
                    >
                      <option value="pending">{isRtl ? 'بانتظار الدفع' : 'Pending Payment'}</option>
                      <option value="pending_approval">{isRtl ? 'بانتظار الموافقة' : 'Awaiting Approval'}</option>
                      <option value="confirmed">{isRtl ? 'مؤكد' : 'Confirmed'}</option>
                      <option value="in_progress">{isRtl ? 'جارٍ الآن' : 'In Progress'}</option>
                      <option value="completed">{isRtl ? 'مكتمل' : 'Completed'}</option>
                      <option value="cancelled">{isRtl ? 'ملغي' : 'Cancelled'}</option>
                      <option value="rejected">{isRtl ? 'مرفوض' : 'Rejected'}</option>
                      <option value="no_show">{isRtl ? 'لم يحضر' : 'No Show'}</option>
                    </select>
                    {/* Payment status */}
                    <select
                      value={apt.paymentStatus}
                      disabled={actionLoading === apt.id}
                      onChange={(e) => handleChangePaymentStatus(apt.id, e.target.value)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border outline-none cursor-pointer transition-colors ${
                        apt.paymentStatus === "paid" ? "bg-green-50 text-green-700 border-green-200" :
                        apt.paymentStatus === "failed" ? "bg-red-50 text-red-600 border-red-200" :
                        apt.paymentStatus === "refunded" ? "bg-blue-50 text-blue-600 border-blue-200" :
                        "bg-yellow-50 text-yellow-700 border-yellow-200"
                      }`}
                    >
                      <option value="unpaid">{isRtl ? 'غير مدفوع' : 'Unpaid'}</option>
                      <option value="paid">{isRtl ? 'مدفوع' : 'Paid'}</option>
                      <option value="failed">{isRtl ? 'فشل الدفع' : 'Failed'}</option>
                      <option value="refunded">{isRtl ? 'مسترد' : 'Refunded'}</option>
                    </select>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {/* Approve/Reject for pending_approval */}
                    {apt.status === "pending_approval" && (
                      <>
                        <button
                          disabled={actionLoading === apt.id}
                          onClick={() => handleApprove(apt)}
                          className="bg-green-600 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">check_circle</span>
                          {actionLoading === apt.id ? "..." : (isRtl ? "قبول" : "Approve")}
                        </button>
                        <button
                          disabled={actionLoading === apt.id}
                          onClick={() => setRejectModal({ id: apt.id, patientName: apt.patientName || "" })}
                          className="bg-red-50 text-red-600 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition-colors disabled:opacity-50 flex items-center gap-1 border border-red-200"
                        >
                          <span className="material-symbols-outlined text-sm">cancel</span>
                          {isRtl ? "رفض" : "Reject"}
                        </button>
                      </>
                    )}


                    {/* Meet link — show join button or add link button */}
                    {apt.meetLink ? (
                      <a href={apt.meetLink} target="_blank" rel="noopener noreferrer"
                        className="bg-blue-50 text-blue-700 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 hover:text-white transition-colors flex items-center gap-1 border border-blue-200"
                      >
                        <span className="material-symbols-outlined text-sm">videocam</span>
                        {isRtl ? 'انضم' : 'Join Meet'}
                      </a>
                    ) : (apt.status === "confirmed" || apt.status === "pending_approval") ? (
                      <button
                        onClick={() => { setMeetLinkModal({ id: apt.id, currentLink: apt.meetLink ?? null }); setMeetLinkInput(apt.meetLink || ""); }}
                        className="bg-blue-50 text-blue-700 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 hover:text-white transition-colors flex items-center gap-1 border border-blue-200"
                      >
                        <span className="material-symbols-outlined text-sm">add_link</span>
                        {isRtl ? 'إضافة رابط' : 'Add Meet Link'}
                      </button>
                    ) : null}
                    {/* Edit existing meet link */}
                    {apt.meetLink && (apt.status === "confirmed" || apt.status === "pending_approval") && (
                      <button
                        onClick={() => { setMeetLinkModal({ id: apt.id, currentLink: apt.meetLink ?? null }); setMeetLinkInput(apt.meetLink || ""); }}
                        className="text-on-surface/40 hover:text-blue-600 transition-colors" title={isRtl ? 'تعديل الرابط' : 'Edit link'}
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                    )}

                    {/* Rejection reason tooltip */}
                    {apt.status === "rejected" && apt.rejectionReason && (
                      <span className="text-[10px] text-red-500 italic max-w-[180px] truncate" title={apt.rejectionReason}>
                        {apt.rejectionReason}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Pagination */}
          {filteredAppointments.length > 0 && (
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
        </>
      )}
    </div>
  );
}
