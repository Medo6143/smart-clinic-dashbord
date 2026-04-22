import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { Appointment } from "@/domain/entities/Appointment";
import type { Prescription } from "@/domain/entities/Prescription";
import type { MedicalHistory } from "@/domain/entities/MedicalHistory";
import { FirebaseFollowUpRepository } from "@/data/repositories/FirebaseFollowUpRepository";
import { FirebaseMedicalHistoryRepository } from "@/data/repositories/FirebaseMedicalHistoryRepository";
import { ALL_SKILLS } from "@/ai/skills/index";
import { Timestamp } from "firebase/firestore";

const followUpRepo = new FirebaseFollowUpRepository();
const medicalHistoryRepo = new FirebaseMedicalHistoryRepository();

/** Convert MedicalHistory dates to Firestore-compatible format */
function convertHistoryToSnapshot(history: MedicalHistory[]): Record<string, unknown>[] {
  return history.map((h) => ({
    ...h,
    diagnosisDate: h.diagnosisDate instanceof Date ? Timestamp.fromDate(h.diagnosisDate) : h.diagnosisDate,
    createdAt: h.createdAt instanceof Date ? Timestamp.fromDate(h.createdAt) : h.createdAt,
    // Remove id to avoid confusion (it's a snapshot, not a reference)
    id: undefined,
  }));
}

const SPECIALTY_OPTIONS = ALL_SKILLS.map((s) => ({ value: s.specialty, label: `${s.nameAr} (${s.specialty})` }));

interface Props {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment;
  prescription?: Prescription | null;
  doctorId: string;
  doctorName: string;
  clinicId: string;
}

export function SendFollowUpModal({ isOpen, onClose, appointment, prescription, doctorId, doctorName, clinicId }: Props) {
  const { toast } = useToast();
  const [specialty, setSpecialty] = useState(ALL_SKILLS[0].specialty);
  const [autoSendDays, setAutoSendDays] = useState(7);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    setLoading(true);
    try {
      const patientAge = appointment.patientAge ?? 30;
      const now = new Date();

      // Fetch full patient medical history for AI context
      const history = await medicalHistoryRepo.getByPatient(appointment.patientId);

      // Fetch previous follow-up IDs to maintain chronological chain
      const previousFollowUps = await followUpRepo.getByPatient(appointment.patientId);
      const previousFollowUpIds = previousFollowUps
        .map((f) => f.id)
        .filter((id) => id !== undefined);

      await followUpRepo.create({
        appointmentId: appointment.id,
        prescriptionId: prescription?.id ?? null,
        patientId: appointment.patientId,
        patientName: appointment.patientName ?? "Unknown Patient",
        patientAge,
        doctorId,
        doctorName,
        clinicId,
        specialty,

        diagnosis: prescription?.diagnosis ?? (appointment.symptoms ?? ""),
        diagnosisCodes: prescription?.diagnosisCodes ?? [],
        medications: prescription?.medications ?? [],
        ...(prescription?.vitalSigns ? { vitalSigns: prescription.vitalSigns } : {}),
        symptoms: appointment.symptoms ?? null,
        allergies: Array.isArray(prescription?.allergies) ? prescription.allergies : [],

        // Rich context for AI analysis (converted to Firestore-compatible format)
        medicalHistorySnapshot: convertHistoryToSnapshot(history) as any,
        previousFollowUpIds: previousFollowUpIds.length > 0 ? previousFollowUpIds : undefined,

        status: "pending",
        doctorReviewed: false,
        notifiedDoctor: false,
        notifiedClinic: false,

        sentAt: now,
        scheduledSendAt: null,
        autoSendAfterDays: autoSendDays,
      });

      toast("✓ تم إرسال المتابعة — ستظهر للمريض في تطبيقه فوراً", "success");
      onClose();
    } catch (err) {
      console.error(err);
      toast("فشل إرسال المتابعة", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="إرسال متابعة ذكية للمريض">
        <div className="space-y-5">
          <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
            <p className="text-sm font-bold text-on-surface">{appointment.patientName}</p>
            <p className="text-xs text-on-surface-variant mt-1">
              {(appointment.date instanceof Date ? appointment.date : new Date(appointment.date))
                .toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })}
            </p>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-on-surface/50 mb-2">التخصص الطبي</label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-4 py-3 bg-surface-container-low rounded-xl border border-outline-variant/20 text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none"
            >
              {SPECIALTY_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <p className="text-[10px] text-on-surface/30 mt-1">سيستخدم الذكاء الاصطناعي هذا التخصص لتحليل تقرير المتابعة</p>
          </div>

          <div>
            <label className="block text-xs font-black uppercase tracking-widest text-on-surface/50 mb-2">إرسال بعد (أيام)</label>
            <div className="grid grid-cols-5 gap-2">
              {[0, 3, 7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAutoSendDays(d)}
                  className={`py-2.5 rounded-xl text-xs font-black border-2 transition-all ${
                    autoSendDays === d
                      ? d === 0 ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-primary bg-primary/5 text-primary"
                      : "border-outline-variant/20 text-on-surface/60 hover:border-primary/30"
                  }`}
                >
                  {d === 0 ? "فوري ⚡" : `${d} أيام`}
                </button>
              ))}
            </div>
          </div>

          {prescription && (
            <div className="p-3 bg-green-50 rounded-xl border border-green-100 text-xs text-green-700">
              <p className="font-bold mb-1">✓ تم ربط الوصفة الطبية تلقائياً</p>
              <p className="text-green-600">{prescription.diagnosis}</p>
            </div>
          )}

          <div className="p-3 bg-blue-50 rounded-xl border border-blue-100 text-xs text-blue-700">
            <p className="font-bold mb-0.5">كيف يعمل النظام؟</p>
            <ul className="space-y-1 text-blue-600 list-disc list-inside">
              <li>تظهر المتابعة فوراً في حساب المريض داخل التطبيق</li>
              <li>يملأ المريض استبيان حالته الصحية</li>
              <li>يُحلِّل الذكاء الاصطناعي الإجابات ويصلك التقرير</li>
            </ul>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="ghost" onClick={onClose} className="flex-1">إلغاء</Button>
            <Button variant="primary" onClick={handleSend} loading={loading} className="flex-1">
              إرسال المتابعة
            </Button>
          </div>
        </div>
    </Modal>
  );
}
