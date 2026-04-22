import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useAppointments } from "@/hooks/useAppointments";
import { usePatients } from "@/hooks/usePatients";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { Modal } from "@/components/ui/Modal";
import { SendFollowUpModal } from "@/components/followup/SendFollowUpModal";
import type { Appointment } from "@/domain/entities/Appointment";
import { FirebaseFollowUpRepository } from "@/data/repositories/FirebaseFollowUpRepository";
import { ALL_SKILLS } from "@/ai/skills/index";

const followUpRepo = new FirebaseFollowUpRepository();

interface PatientSummary {
  patientId: string;
  patientName: string;
  patientPhone: string;
  visitCount: number;
  lastVisitDate: string;
  lastStatus: string;
  age: number | null;
  gender?: string;
  lastCompletedAppointment?: Appointment;
}

export default function DoctorPatientsPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const { appointments, loading: apptsLoading } = useAppointments(clinicId);
  const { patients: fbPatients, loading: patientsLoading } = usePatients(clinicId);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<{ patient: PatientSummary; appointment: Appointment } | null>(null);
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkDone, setBulkDone] = useState(false);
  const loading = apptsLoading || patientsLoading;

  const patients = useMemo(() => {
    const myAppts = appointments.filter((a) => a.doctorId === user?.uid);
    const map = new Map<string, PatientSummary>();
    const lastCompleted = new Map<string, Appointment>();

    for (const a of myAppts) {
      const key = a.patientId || a.patientName;
      const existing = map.get(key);
      const dateStr = typeof a.date === "string" ? a.date.split("T")[0] : "";

      // Track last completed appointment per patient
      if (a.status === "completed") {
        const prev = lastCompleted.get(key);
        const prevDate = prev ? (typeof (prev as unknown as Record<string,unknown>).date === "string" ? ((prev as unknown as Record<string,unknown>).date as string).split("T")[0] : "") : "";
        if (!prev || dateStr > prevDate) {
          lastCompleted.set(key, a as unknown as Appointment);
        }
      }

      // Find patient record to get age
      const patientRecord = fbPatients.find(p => p.uid === a.patientId);
      const age = patientRecord?.birthDate
        ? new Date().getFullYear() - new Date(patientRecord.birthDate).getFullYear()
        : null;

      if (!existing) {
        map.set(key, {
          patientId: a.patientId || "",
          patientName: a.patientName || "",
          patientPhone: a.patientPhone || "",
          visitCount: 1,
          lastVisitDate: dateStr,
          lastStatus: a.status,
          age,
          gender: patientRecord?.gender,
        });
      } else {
        existing.visitCount += 1;
        if (dateStr > existing.lastVisitDate) {
          existing.lastVisitDate = dateStr;
          existing.lastStatus = a.status;
        }
        if (age !== null) existing.age = age;
      }
    }

    // Attach lastCompletedAppointment
    for (const [key, summary] of map) {
      summary.lastCompletedAppointment = lastCompleted.get(key);
    }

    return Array.from(map.values()).sort((a, b) => b.lastVisitDate.localeCompare(a.lastVisitDate));
  }, [appointments, user?.uid, fbPatients]);

  const handleSendToAll = async () => {
    if (!user || !clinicId) return;
    setBulkSending(true);
    setBulkDone(false);
    const defaultSpecialty = ALL_SKILLS[0].specialty;
    const now = new Date();
    let sent = 0;
    for (const p of patients) {
      const apt = p.lastCompletedAppointment;
      if (!apt) continue;
      try {
        await followUpRepo.create({
          appointmentId: apt.id,
          prescriptionId: null,
          patientId: p.patientId,
          patientName: p.patientName,
          patientAge: p.age ?? 30,
          doctorId: user.uid,
          doctorName: user.displayName ?? "الدكتور",
          clinicId,
          specialty: defaultSpecialty,
          diagnosis: apt.symptoms ?? "كشف عام",
          diagnosisCodes: [],
          medications: [],
          symptoms: apt.symptoms ?? null,
          allergies: [],
          status: "pending",
          doctorReviewed: false,
          notifiedDoctor: false,
          notifiedClinic: false,
          sentAt: now,
          scheduledSendAt: null,
          autoSendAfterDays: 0,
        });
        sent++;
      } catch {
        // skip failed patients, continue
      }
    }
    setBulkSending(false);
    if (sent > 0) setBulkDone(true);
  };

  const filtered = patients.filter(
    (p) =>
      p.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.patientPhone.includes(searchTerm)
  );

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedPatients,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filtered, 10);

  if (loading) return <LoadingSkeleton variant="table" lines={5} className="p-8" />;

  return (
    <div className="p-8 space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <section className={isRtl ? "text-right" : "text-left"}>
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
          {isRtl ? "مرضاي" : "My Patients"}
        </h1>
        <p className="text-on-surface-variant">
          {isRtl ? `${patients.length} مريض` : `${patients.length} patients`}
        </p>
      </section>

      {/* Bulk Follow-Up */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSendToAll}
          disabled={bulkSending || patients.filter(p => !!p.lastCompletedAppointment).length === 0}
          className="flex items-center gap-2 px-5 py-3 bg-indigo-600 text-white rounded-xl text-sm font-black hover:bg-indigo-700 active:scale-[0.98] transition-all disabled:opacity-40 shadow-lg shadow-indigo-500/20"
        >
          {bulkSending ? (
            <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />جاري الإرسال...</>
          ) : (
            <><span className="material-symbols-outlined text-base">send</span>متابعة فورية للكل</>
          )}
        </button>
        {bulkDone && (
          <span className="text-xs font-bold text-green-600 flex items-center gap-1">
            <span className="material-symbols-outlined text-base">check_circle</span>
            تم الإرسال للكل
          </span>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <span className={`material-symbols-outlined absolute ${isRtl ? "right-4" : "left-4"} top-1/2 -translate-y-1/2 text-on-surface/40`}>search</span>
        <input
          className={`w-full ${isRtl ? "pr-12 pl-4" : "pl-12 pr-4"} py-3 bg-surface-container-low border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 transition-all outline-none`}
          placeholder={isRtl ? "بحث بالاسم أو الهاتف..." : "Search by name or phone..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Patient Cards */}
      {filtered.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-16 border border-outline-variant/10 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-5xl text-on-surface/20 mb-4">person_off</span>
          <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
            {isRtl ? "لا يوجد مرضى" : "No patients found"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pagedPatients.map((p) => (
            <div
              key={p.patientId || p.patientName}
              className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 editorial-shadow hover:translate-y-[-2px] transition-all cursor-pointer"
              onClick={() => setSelectedPatient(p)}
            >
              <div className={`flex items-center gap-4 mb-4 ${isRtl ? "flex-row" : "flex-row-reverse"}`}>
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-xl text-primary shrink-0">
                  {p.patientName.charAt(0).toUpperCase()}
                </div>
                <div className={`flex-1 min-w-0 ${isRtl ? "text-right" : "text-left"}`}>
                  <h4 className="font-black text-on-surface uppercase tracking-tight truncate">{p.patientName}</h4>
                  <p className="font-mono text-xs text-on-surface/40 tracking-tighter">{p.patientPhone || "—"}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 mt-3 border-t border-outline-variant/10 gap-2 flex-wrap">
                <div className="text-center">
                  <p className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest">{isRtl ? "الزيارات" : "Visits"}</p>
                  <p className="text-lg font-black tabular-nums text-on-surface">{p.visitCount}</p>
                </div>
                <div className="text-center">
                  <p className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest">{isRtl ? "العمر" : "Age"}</p>
                  <p className="text-sm font-black tabular-nums text-on-surface">
                    {p.age !== null ? `${p.age} ${isRtl ? 'سنة' : 'Yrs'}` : '—'}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest">{isRtl ? "آخر زيارة" : "Last Visit"}</p>
                  <p className="text-sm font-black tabular-nums text-on-surface">{p.lastVisitDate || "—"}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                    p.lastStatus === "completed"
                      ? "bg-primary/10 text-primary"
                      : p.lastStatus === "confirmed"
                      ? "bg-secondary/10 text-secondary"
                      : "bg-tertiary/10 text-tertiary"
                  }`}
                >
                  {p.lastStatus === "completed"
                    ? isRtl ? "مكتمل" : "Done"
                    : p.lastStatus === "confirmed"
                    ? isRtl ? "مؤكد" : "Confirmed"
                    : isRtl ? "انتظار" : "Pending"}
                </span>
                {p.lastCompletedAppointment && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setFollowUpTarget({ patient: p, appointment: p.lastCompletedAppointment! }); }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[9px] font-black border border-indigo-200 hover:bg-indigo-600 hover:text-white transition-all"
                    title="متابعة فورية"
                  >
                    <span className="material-symbols-outlined text-sm">monitoring</span>
                    متابعة
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 10 && (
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

      {/* Patient Profile Modal */}
      <Modal
        isOpen={!!selectedPatient}
        onClose={() => setSelectedPatient(null)}
        title={isRtl ? "ملف المريض" : "Patient Profile"}
        width="lg"
      >
        {selectedPatient && (
          <div className="space-y-6">
            <div className={`flex items-center gap-6 p-6 bg-primary/5 rounded-2xl ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
              <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center text-primary text-3xl font-black">
                {selectedPatient.patientName.charAt(0).toUpperCase()}
              </div>
              <div className={`flex-1 ${isRtl ? 'text-right' : 'text-left'}`}>
                <h3 className="text-2xl font-black text-on-surface mb-1">{selectedPatient.patientName}</h3>
                <p className="text-on-surface/60 font-mono text-sm">{selectedPatient.patientPhone || "—"}</p>
                <div className="flex gap-4 mt-3">
                  <span className="bg-white px-3 py-1 rounded-lg text-xs font-bold text-on-surface editorial-shadow border border-outline-variant/10">
                    {isRtl ? "العمر:" : "Age:"} {selectedPatient.age !== null ? `${selectedPatient.age} ${isRtl ? 'سنة' : 'Yrs'}` : '—'}
                  </span>
                  <span className="bg-white px-3 py-1 rounded-lg text-xs font-bold text-on-surface editorial-shadow border border-outline-variant/10">
                    {isRtl ? "الزيارات:" : "Visits:"} {selectedPatient.visitCount}
                  </span>
                  {selectedPatient.gender && (
                    <span className="bg-white px-3 py-1 rounded-lg text-xs font-bold text-on-surface editorial-shadow border border-outline-variant/10">
                      {isRtl ? "الجنس:" : "Gender:"} {selectedPatient.gender === "male" ? (isRtl ? "ذكر" : "Male") : (isRtl ? "أنثى" : "Female")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <h4 className={`text-lg font-black text-on-surface mb-4 ${isRtl ? 'text-right' : 'text-left'}`}>
                {isRtl ? "سجل الزيارات" : "Visit History"}
              </h4>
              <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                {appointments
                  .filter(a => (a.patientId === selectedPatient.patientId || a.patientName === selectedPatient.patientName) && a.doctorId === user?.uid)
                  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                  .map(apt => (
                    <div key={apt.id} className={`p-4 bg-surface-container-low rounded-xl border border-outline-variant/10 flex justify-between items-center ${isRtl ? 'flex-row-reverse' : ''}`}>
                      <div className={isRtl ? 'text-right' : 'text-left'}>
                        <p className="font-bold text-sm text-on-surface">
                          {typeof apt.date === "string" ? apt.date.split("T")[0] : new Date(apt.date).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-on-surface/50 mt-1">{apt.symptoms || (isRtl ? "كشف عام" : "General Consultation")}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-widest ${
                        apt.status === "completed" ? "bg-primary/10 text-primary" : "bg-tertiary/10 text-tertiary"
                      }`}>
                        {apt.status === "completed" ? (isRtl ? "مكتمل" : "Done") : (isRtl ? "انتظار" : "Pending")}
                      </span>
                    </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Per-patient follow-up modal */}
      {followUpTarget && user && clinicId && (
        <SendFollowUpModal
          isOpen={!!followUpTarget}
          onClose={() => setFollowUpTarget(null)}
          appointment={followUpTarget.appointment}
          doctorId={user.uid}
          doctorName={user.displayName ?? "الدكتور"}
          clinicId={clinicId}
        />
      )}
    </div>
  );
}
