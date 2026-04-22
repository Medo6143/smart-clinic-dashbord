import { useState, useEffect } from "react";
import type { User } from "@/domain/entities/User";
import type { BookingSource } from "@/domain/entities/Appointment";
import type { AppointmentPriority, AppointmentType } from "@/domain/value-objects/AppointmentStatus";
import type { WalkInDetails } from "@/use-cases/appointments/registerWalkIn";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";

const userRepo = new FirebaseUserRepository();

interface OfflineBookingFormProps {
  onSubmit: (details: Omit<WalkInDetails, "clinicId">) => Promise<void>;
  isLoading: boolean;
  doctors: User[];
  onClose?: () => void;
}

interface PatientSearchResult {
  uid: string;
  displayName: string;
  phone: string | null;
}

export function OfflineBookingForm({ onSubmit, isLoading, doctors, onClose }: OfflineBookingFormProps) {
  const [formData, setFormData] = useState({
    patientName: "",
    patientPhone: "",
    doctorId: doctors[0]?.uid || "",
    date: new Date().toISOString().split("T")[0],
    time: "09:00",
    type: "in_person" as AppointmentType,
    priority: "normal" as AppointmentPriority,
    bookingSource: "walk_in" as BookingSource,
    notes: "",
  });

  const [patientSearch, setPatientSearch] = useState("");
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [isNewPatient, setIsNewPatient] = useState(true);

  useEffect(() => {
    if (doctors.length > 0 && !formData.doctorId) {
      setFormData((prev) => ({ ...prev, doctorId: doctors[0].uid }));
    }
  }, [doctors]);

  const handlePatientSearch = async (term: string) => {
    setPatientSearch(term);
    if (term.length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const results = await userRepo.searchPatients(term);
      setSearchResults(
        results.map((u) => ({
          uid: u.uid,
          displayName: u.displayName,
          phone: u.phone,
        }))
      );
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const selectExistingPatient = (patient: PatientSearchResult) => {
    setSelectedPatientId(patient.uid);
    setFormData((prev) => ({
      ...prev,
      patientName: patient.displayName,
      patientPhone: patient.phone || "",
    }));
    setIsNewPatient(false);
    setSearchResults([]);
    setPatientSearch("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const datetime = new Date(`${formData.date}T${formData.time}`);
    const selectedDoctor = doctors.find((d) => d.uid === formData.doctorId);

    await onSubmit({
      patientId: selectedPatientId || undefined,
      patientName: formData.patientName,
      patientPhone: formData.patientPhone,
      doctorId: formData.doctorId,
      doctorName: selectedDoctor?.displayName,
      date: datetime,
      time: formData.time,
      type: formData.type,
      priority: formData.priority,
      bookingSource: formData.bookingSource,
      notes: formData.notes,
    });
  };

  const bookingSourceOptions: { value: BookingSource; label: string; icon: string }[] = [
    { value: "walk_in", label: "حضور شخصي", icon: "directions_walk" },
    { value: "phone", label: "مكالمة هاتفية", icon: "call" },
    { value: "whatsapp", label: "واتساب", icon: "chat" },
  ];

  const priorityOptions: { value: AppointmentPriority; label: string; color: string }[] = [
    { value: "normal", label: "عادي", color: "bg-secondary/10 text-secondary border-secondary/20" },
    { value: "urgent", label: "عاجل", color: "bg-tertiary/10 text-tertiary border-tertiary/20" },
    { value: "emergency", label: "طوارئ", color: "bg-error/10 text-error border-error/20" },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-8 text-right animate-fade-in" dir="rtl">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined">event_note</span>
        </div>
        <div>
          <h3 className="text-lg font-black text-on-surface tracking-tight">حجز موعد جديد</h3>
          <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">تسجيل حجز يدوي للمريض</p>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">مصدر الحجز</label>
        <div className="flex gap-2">
          {bookingSourceOptions.map((src) => (
            <button
              key={src.value}
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, bookingSource: src.value }))}
              className={`flex-1 py-3 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-2 ${
                formData.bookingSource === src.value
                  ? "bg-primary text-white border-primary shadow-lg shadow-primary/20"
                  : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/10 hover:bg-surface-container-low"
              }`}
            >
              <span className="material-symbols-outlined text-base">{src.icon}</span>
              {src.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-sm">person</span>
            </div>
            <h4 className="text-sm font-black text-on-surface tracking-tight">بيانات المريض</h4>
          </div>

          <div className="space-y-2 relative">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">بحث عن مريض موجود</label>
            <div className="relative">
              <input
                type="text"
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                placeholder="ابحث بالاسم أو رقم الهاتف..."
                value={patientSearch}
                onChange={(e) => handlePatientSearch(e.target.value)}
              />
              {isSearching && (
                <div className="absolute left-3 top-1/2 -translate-y-1/2">
                  <div className="w-4 h-4 border-2 border-primary/20 border-t-primary animate-spin rounded-full"></div>
                </div>
              )}
            </div>
            {searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-surface-container-lowest border border-outline-variant/10 rounded-xl editorial-shadow z-20 py-2 max-h-48 overflow-y-auto">
                {searchResults.map((patient) => (
                  <button
                    key={patient.uid}
                    type="button"
                    onClick={() => selectExistingPatient(patient)}
                    className="w-full text-right px-4 py-3 hover:bg-surface-container-low transition-colors flex items-center gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary-container/10 flex items-center justify-center text-primary font-bold text-xs">
                      {patient.displayName?.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-on-surface">{patient.displayName}</p>
                      <p className="text-[10px] text-on-surface-variant" dir="ltr">{patient.phone}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isNewPatient && selectedPatientId && (
            <div className="flex items-center gap-2 p-3 bg-secondary/10 rounded-xl">
              <span className="material-symbols-outlined text-secondary text-sm">check_circle</span>
              <span className="text-xs font-bold text-secondary">تم اختيار: {formData.patientName}</span>
              <button type="button" onClick={() => { setIsNewPatient(true); setSelectedPatientId(null); setFormData((prev) => ({ ...prev, patientName: "", patientPhone: "" })); }} className="mr-auto text-on-surface-variant hover:text-error transition-colors">
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">اسم المريض</label>
            <input
              type="text"
              required
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              value={formData.patientName}
              onChange={(e) => setFormData((prev) => ({ ...prev, patientName: e.target.value }))}
              placeholder="أحمد محمد علي"
              disabled={!isNewPatient}
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">رقم الهاتف</label>
            <input
              type="tel"
              required
              dir="ltr"
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none text-right"
              value={formData.patientPhone}
              onChange={(e) => setFormData((prev) => ({ ...prev, patientPhone: e.target.value }))}
              placeholder="01xxxxxxxxx"
              disabled={!isNewPatient}
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-sm">event_available</span>
            </div>
            <h4 className="text-sm font-black text-on-surface tracking-tight">تفاصيل الموعد</h4>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الطبيب المختص</label>
            <select
              required
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none appearance-none"
              value={formData.doctorId}
              onChange={(e) => setFormData((prev) => ({ ...prev, doctorId: e.target.value }))}
            >
              <option value="">اختر الطبيب</option>
              {doctors.map((dr) => (
                <option key={dr.uid} value={dr.uid}>د. {dr.displayName}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">التاريخ</label>
              <input
                type="date"
                required
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الوقت</label>
              <input
                type="time"
                required
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={formData.time}
                onChange={(e) => setFormData((prev) => ({ ...prev, time: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">نوع الكشف</label>
              <select
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={formData.type}
                onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as AppointmentType }))}
              >
                <option value="in_person">في العيادة</option>
                <option value="online">أونلاين</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الأولوية</label>
              <div className="flex gap-2">
                {priorityOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, priority: opt.value }))}
                    className={`flex-1 py-2.5 rounded-xl text-[10px] font-bold transition-all border ${
                      formData.priority === opt.value ? opt.color + " shadow-sm" : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">ملاحظات</label>
        <textarea
          className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
          rows={3}
          value={formData.notes}
          onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="أي ملاحظة طبية أو إدارية..."
        />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        {onClose && (
          <button type="button" onClick={onClose} className="px-8 py-3.5 rounded-2xl text-sm font-bold text-on-surface-variant hover:bg-surface-container-low transition-all">
            إلغاء
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading}
          className="bg-primary text-white px-12 py-3.5 rounded-2xl font-black text-sm shadow-xl shadow-primary/20 hover:scale-[1.03] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center gap-3"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white/20 border-t-white animate-spin rounded-full"></div>
          ) : (
            <>
              <span>تأكيد الحجز</span>
              <span className="material-symbols-outlined">check_circle</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
