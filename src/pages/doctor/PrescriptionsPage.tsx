import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useAppointments } from "@/hooks/useAppointments";
import { FirebasePrescriptionRepository } from "@/data/repositories/FirebasePrescriptionRepository";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { TextArea } from "@/components/ui/TextArea";
import { Dropdown } from "@/components/ui/Dropdown";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import type { Prescription, Medication } from "@/domain/entities/Prescription";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import type { User } from "@/domain/entities/User";

const prescriptionRepo = new FirebasePrescriptionRepository();
const appointmentRepo = new FirebaseAppointmentRepository();
const userRepo = new FirebaseUserRepository();

export default function DoctorPrescriptionsPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { user, clinicId } = useAuth();
  const { toast } = useToast();
  const { appointments } = useAppointments(clinicId);

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingPrescription, setEditingPrescription] = useState<Prescription | null>(null);

  // Form state
  const [selectedApptId, setSelectedApptId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [meds, setMeds] = useState<Medication[]>([{ name: "", dosage: "", frequency: "", duration: "" }]);
  const [notes, setNotes] = useState("");
  const [patientInstructions, setPatientInstructions] = useState("");
  const [consultationFee, setConsultationFee] = useState<string>("0");
  const [selectedPatientProfile, setSelectedPatientProfile] = useState<User | null>(null);
  const [visitCount, setVisitCount] = useState(0);
  const [loadingPatient, setLoadingPatient] = useState(false);

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.doctorId === user?.uid && (a.status === "confirmed" || a.status === "completed")),
    [appointments, user?.uid]
  );

  useEffect(() => {
    if (!selectedApptId) {
      setSelectedPatientProfile(null);
      setVisitCount(0);
      return;
    }

    const fetchPatientDetails = async () => {
      setLoadingPatient(true);
      try {
        const appt = myAppointments.find(a => a.id === selectedApptId);
        if (!appt || !appt.patientId) return;

        const [profile, history] = await Promise.all([
          userRepo.getById(appt.patientId),
          prescriptionRepo.getPatientPrescriptions(appt.patientId)
        ]);

        setSelectedPatientProfile(profile);
        // Visit count is how many times they had a prescription FROM THIS DOCTOR
        setVisitCount(history.filter(h => h.doctorId === user?.uid).length);
      } catch (err) {
        console.error("Error fetching patient details:", err);
      } finally {
        setLoadingPatient(false);
      }
    };

    fetchPatientDetails();
  }, [selectedApptId, myAppointments, user?.uid]);

  useEffect(() => {
    if (!clinicId || !user?.uid) return;
    loadPrescriptions();
  }, [clinicId, user?.uid]);

  const loadPrescriptions = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const all = await prescriptionRepo.getClinicPrescriptions(clinicId);
      setPrescriptions(all.filter((p) => p.doctorId === user?.uid));
    } catch (err) {
      console.error("Error loading prescriptions:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMed = () => setMeds([...meds, { name: "", dosage: "", frequency: "", duration: "" }]);
  const handleRemoveMed = (index: number) => setMeds(meds.filter((_, i) => i !== index));
  const handleMedChange = (index: number, field: keyof Medication, value: string) => {
    const updated = [...meds];
    updated[index] = { ...updated[index], [field]: value };
    setMeds(updated);
  };

  const openEditModal = (rx: Prescription) => {
    setEditingPrescription(rx);
    setSelectedApptId(rx.appointmentId);
    setDiagnosis(rx.diagnosis);
    setMeds(rx.medications?.length ? rx.medications.map(m => ({ ...m })) : [{ name: "", dosage: "", frequency: "", duration: "" }]);
    setNotes(rx.notes || "");
    setPatientInstructions((rx as any).patientInstructions || "");
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!clinicId || !diagnosis.trim()) {
      toast(isRtl ? "يرجى ملء جميع الحقول المطلوبة" : "Please fill all required fields", "error");
      return;
    }
    if (!editingPrescription && !selectedApptId) {
      toast(isRtl ? "يرجى اختيار الموعد" : "Please select an appointment", "error");
      return;
    }
    const validMeds = meds.filter((m) => m.name.trim());
    if (validMeds.length === 0) {
      toast(isRtl ? "أضف دواء واحد على الأقل" : "Add at least one medication", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingPrescription) {
        await prescriptionRepo.updatePrescription(editingPrescription.id, {
          diagnosis,
          medications: validMeds,
          notes: notes || null,
        });
        toast(isRtl ? "تم تحديث الوصفة بنجاح" : "Prescription updated", "success");
      } else {
        const appt = myAppointments.find((a) => a.id === selectedApptId);
        if (!appt) return;
        
        // 1. Create prescription
        await prescriptionRepo.createPrescription({
          appointmentId: selectedApptId,
          patientId: appt.patientId || "",
          patientName: appt.patientName || "",
          patientAge: selectedPatientProfile?.age || appt.patientAge,
          doctorId: user?.uid || "",
          doctorName: user?.displayName || "",
          clinicId,
          diagnosis,
          medications: validMeds,
          patientInstructions: patientInstructions || undefined,
          notes: notes || undefined,
        });

        // 2. Update appointment amount and status to completed (this triggers finance entry in repo)
        const fee = parseFloat(consultationFee) || 0;
        await appointmentRepo.update(selectedApptId, { amount: fee });
        await appointmentRepo.updateStatus(selectedApptId, 'completed');

        toast(isRtl ? "تم إنشاء الوصفة وإكمال الكشف بنجاح" : "Prescription created and examination completed", "success");
      }
      setShowModal(false);
      resetForm();
      loadPrescriptions();
    } catch (err) {
      console.error(err);
      toast(isRtl ? "حدث خطأ" : "Error saving prescription", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setEditingPrescription(null);
    setSelectedApptId("");
    setDiagnosis("");
    setMeds([{ name: "", dosage: "", frequency: "", duration: "" }]);
    setNotes("");
    setPatientInstructions("");
    setConsultationFee("0");
  };

  const filteredPrescriptions = prescriptions.filter(
    (p) =>
      (p.patientName ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.diagnosis ?? "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedPrescriptions,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filteredPrescriptions, 10);

  if (loading) return <LoadingSkeleton variant="table" lines={4} className="p-8" />;

  return (
    <div className="p-8 space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <section className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${isRtl ? "text-right" : "text-left"}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? "الوصفات الطبية" : "Prescriptions"}
          </h1>
          <p className="text-on-surface-variant">{isRtl ? `${prescriptions.length} وصفة` : `${prescriptions.length} prescriptions`}</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowModal(true); }}
          className="bg-primary text-white px-6 py-3.5 rounded-xl font-bold flex items-center gap-2 shadow-xl shadow-primary/20 hover:shadow-primary/40 active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined text-xl">add</span>
          <span className="text-xs uppercase tracking-widest">{isRtl ? "وصفة جديدة" : "New Prescription"}</span>
        </button>
      </section>

      {/* Search */}
      <div className="relative max-w-md">
        <span className={`material-symbols-outlined absolute ${isRtl ? "right-4" : "left-4"} top-1/2 -translate-y-1/2 text-on-surface/40`}>search</span>
        <input
          className={`w-full ${isRtl ? "pr-12 pl-4" : "pl-12 pr-4"} py-3 bg-surface-container-low border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 transition-all outline-none`}
          placeholder={isRtl ? "بحث بالمريض أو التشخيص..." : "Search by patient or diagnosis..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Prescriptions List */}
      {filteredPrescriptions.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-16 border border-outline-variant/10 flex flex-col items-center text-center">
          <span className="material-symbols-outlined text-5xl text-on-surface/20 mb-4">clinical_notes</span>
          <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
            {isRtl ? "لا توجد وصفات" : "No prescriptions found"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pagedPrescriptions.map((rx) => (
            <div
              key={rx.id}
              className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 editorial-shadow hover:translate-y-[-1px] transition-all"
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className={isRtl ? "text-right" : "text-left"}>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-on-surface uppercase tracking-tight">{rx.patientName}</h4>
                    {rx.patientAge && (
                      <span className="text-xs font-bold text-on-surface/40">({rx.patientAge} {isRtl ? "سنة" : "yrs"})</span>
                    )}
                  </div>
                  <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest mt-1">
                    {rx.createdAt ? new Date(rx.createdAt).toLocaleDateString(isRtl ? "ar-EG" : "en-US") : "—"}
                  </p>
                </div>
                <span className="px-3 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-black uppercase tracking-widest">
                  {isRtl ? "نشطة" : "Active"}
                </span>
              </div>

              <div className="mb-3">
                <span className="text-[9px] font-black text-on-surface/30 uppercase tracking-widest">{isRtl ? "التشخيص" : "Diagnosis"}</span>
                <p className="text-sm font-bold text-on-surface mt-1">{rx.diagnosis}</p>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  {rx.medications?.map((med, i) => (
                    <span key={i} className="px-3 py-1.5 bg-surface-container-low rounded-lg text-xs font-bold text-on-surface-variant">
                      {med.name} — {med.dosage} {med.route ? `(${med.route})` : ""}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => openEditModal(rx)}
                  className="shrink-0 p-2.5 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-all"
                  title={isRtl ? "تعديل الوصفة" : "Edit Prescription"}
                >
                  <span className="material-symbols-outlined text-lg">edit</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {filteredPrescriptions.length > 10 && (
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

      {/* Create Prescription Modal */}
      <Modal isOpen={showModal} onClose={() => { setShowModal(false); resetForm(); }} title={editingPrescription ? (isRtl ? "تعديل الوصفة" : "Edit Prescription") : (isRtl ? "وصفة طبية جديدة" : "New Prescription")} width="lg">
        <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
          {/* Appointment selector (hidden when editing) */}
          {editingPrescription ? (
            <div className="bg-surface-container-low/50 p-4 rounded-xl">
              <span className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest">{isRtl ? "المريض" : "Patient"}</span>
              <p className="font-bold text-on-surface mt-1">{editingPrescription.patientName}</p>
            </div>
          ) : (
            <Dropdown
              label={isRtl ? "اختر الموعد / المريض" : "Select Appointment / Patient"}
              options={myAppointments.map((a) => ({
                value: a.id,
                label: `${a.patientName} — ${typeof a.date === "string" ? a.date.split("T")[0] : ""}`,
              }))}
              value={selectedApptId}
              onChange={setSelectedApptId}
              placeholder={isRtl ? "اختر..." : "Select..."}
            />
          )}

          {/* Patient Profile Summary */}
          {(selectedPatientProfile || loadingPatient) && !editingPrescription && (
            <div className="bg-primary/5 border border-primary/10 p-5 rounded-2xl animate-fade-in">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-lg">person</span>
                    <h5 className="font-black text-on-surface uppercase tracking-tight text-xs">{isRtl ? "ملف المريض" : "Patient Profile"}</h5>
                  </div>
                  {loadingPatient ? (
                    <div className="h-4 w-32 bg-primary/10 animate-pulse rounded" />
                  ) : (
                    <div className="flex gap-4">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-on-surface/40 uppercase tracking-widest">{isRtl ? "العمر" : "Age"}</span>
                        <span className="text-sm font-black text-on-surface">{selectedPatientProfile?.age || "—"} {isRtl ? "سنة" : "yrs"}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-on-surface/40 uppercase tracking-widest">{isRtl ? "الجنس" : "Gender"}</span>
                        <span className="text-sm font-black text-on-surface">
                          {selectedPatientProfile?.gender ? (isRtl ? (selectedPatientProfile.gender === 'male' ? 'ذكر' : 'أنثى') : selectedPatientProfile.gender) : "—"}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-on-surface/40 uppercase tracking-widest">{isRtl ? "عدد الزيارات" : "Visits"}</span>
                        <span className="text-sm font-black text-secondary">{visitCount} {isRtl ? "زيارات" : "visits"}</span>
                      </div>
                    </div>
                  )}
                </div>
                {!loadingPatient && selectedPatientProfile?.phone && (
                  <div className="text-right">
                    <span className="text-[9px] font-bold text-on-surface/40 uppercase tracking-widest">{isRtl ? "الهاتف" : "Phone"}</span>
                    <p className="text-xs font-medium text-on-surface">{selectedPatientProfile.phone}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Symptoms from Appointment */}
          {!editingPrescription && selectedApptId && (() => {
            const appt = myAppointments.find(a => a.id === selectedApptId);
            return appt?.symptoms ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1.5">
                  {isRtl ? "أعراض المريض (جاء بها)" : "Patient's Reported Symptoms"}
                </p>
                <p className="text-sm text-amber-900">{appt.symptoms}</p>
              </div>
            ) : null;
          })()}

          {/* Diagnosis & Fee Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <TextArea
                label={isRtl ? "التشخيص" : "Diagnosis"}
                placeholder={isRtl ? "اكتب التشخيص..." : "Enter diagnosis..."}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                required
                rows={2}
              />
            </div>
            {!editingPrescription && (
              <Input
                label={isRtl ? "سعر الكشف (EGP)" : "Consultation Fee (EGP)"}
                type="number"
                value={consultationFee}
                onChange={(e) => setConsultationFee(e.target.value)}
                placeholder="0.00"
              />
            )}
          </div>

          {/* Medications */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest px-2">
                {isRtl ? "الأدوية" : "Medications"}
              </label>
              <button
                type="button"
                onClick={handleAddMed}
                className="text-primary text-[10px] font-black uppercase tracking-widest flex items-center gap-1 hover:underline"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                {isRtl ? "إضافة دواء" : "Add Medication"}
              </button>
            </div>
            <div className="space-y-4">
              {meds.map((med, i) => (
                <div key={i} className="grid grid-cols-2 lg:grid-cols-6 gap-3 items-end bg-surface-container-low/30 p-4 rounded-xl">
                  <Input
                    label={isRtl ? "اسم الدواء" : "Name"}
                    value={med.name}
                    onChange={(e) => handleMedChange(i, "name", e.target.value)}
                    placeholder={isRtl ? "مثال: أموكسيسيلين" : "e.g. Amoxicillin"}
                  />
                  <Input
                    label={isRtl ? "الجرعة" : "Dosage"}
                    value={med.dosage}
                    onChange={(e) => handleMedChange(i, "dosage", e.target.value)}
                    placeholder="500mg"
                  />
                  <Input
                    label={isRtl ? "التكرار" : "Frequency"}
                    value={med.frequency}
                    onChange={(e) => handleMedChange(i, "frequency", e.target.value)}
                    placeholder={isRtl ? "3 مرات يومياً" : "3x daily"}
                  />
                  <Input
                    label={isRtl ? "المدة" : "Duration"}
                    value={med.duration}
                    onChange={(e) => handleMedChange(i, "duration", e.target.value)}
                    placeholder={isRtl ? "7 أيام" : "7 days"}
                  />
                  <Dropdown
                    label={isRtl ? "طريقة الأخذ" : "Route"}
                    value={med.route || ""}
                    onChange={(val) => handleMedChange(i, "route", val)}
                    options={[
                      { value: "", label: isRtl ? "اختر..." : "Select..." },
                      { value: "فم", label: isRtl ? "فم (أقراص/شراب)" : "PO (Oral)" },
                      { value: "عضل", label: isRtl ? "عضلي (حقن)" : "IM (Injection)" },
                      { value: "تحت اللسان", label: isRtl ? "تحت اللسان" : "Sublingual" },
                      { value: "استنشاق", label: isRtl ? "استنشاق" : "Inhaled" },
                      { value: "قطرة", label: isRtl ? "قطرة" : "Drops" },
                    ]}
                  />
                  {meds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMed(i)}
                      className="p-2 text-error hover:bg-error/10 rounded-lg transition-colors self-end mb-1"
                    >
                      <span className="material-symbols-outlined text-lg">delete</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Patient Instructions */}
          <TextArea
            label={isRtl ? "تعليمات للمريض" : "Patient Instructions"}
            value={patientInstructions}
            onChange={(e) => setPatientInstructions(e.target.value)}
            rows={2}
            placeholder={isRtl ? "مثال: الراحة التامة، الإكثار من السوائل، تجنب المجهود..." : "e.g. Rest, increase fluids, avoid strenuous activity..."}
          />

          {/* Notes */}
          <TextArea
            label={isRtl ? "ملاحظات إضافية" : "Additional Notes"}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={isRtl ? "ملاحظات خاصة للطبيب..." : "Internal notes..."}
          />

          {/* Submit */}
          <div className="flex gap-3 pt-4">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1 bg-primary text-white py-3.5 rounded-xl font-black text-sm uppercase tracking-widest hover:shadow-lg hover:shadow-primary/20 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {isSubmitting
                ? (isRtl ? "جاري الحفظ..." : "Saving...")
                : editingPrescription
                  ? (isRtl ? "تحديث الوصفة" : "Update Prescription")
                  : (isRtl ? "حفظ الوصفة" : "Save Prescription")}
            </button>
            <button
              onClick={() => { setShowModal(false); resetForm(); }}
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
