import { useState } from "react";

interface BookingFormProps {
  onSubmit: (data: BookingFormData) => void;
  isLoading: boolean;
}

export interface BookingFormData {
  patientName: string;
  patientPhone: string;
  doctorId: string;
  date: string;
  time: string;
  type: "in_person" | "online";
  priority: "normal" | "urgent" | "emergency";
  notes: string;
  source: "walk_in" | "whatsapp" | "phone";
}

export function BookingForm({ onSubmit, isLoading }: BookingFormProps) {
  const [form, setForm] = useState<BookingFormData>({
    patientName: "",
    patientPhone: "",
    doctorId: "",
    date: "",
    time: "",
    type: "in_person",
    priority: "normal",
    notes: "",
    source: "walk_in",
  });

  const update = (field: keyof BookingFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-10 text-right animate-fade-in" dir="rtl">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Patient Info */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-sm">person</span>
            </div>
            <h3 className="text-lg font-black text-on-surface tracking-tight">بيانات المريض</h3>
          </div>
          
          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">اسم المريض بالكامل</label>
            <input 
              required
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              placeholder="مثال: محمد أحمد علي"
              value={form.patientName} 
              onChange={(e) => update("patientName", e.target.value)} 
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">رقم الهاتف</label>
            <input 
              dir="ltr"
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none text-right"
              placeholder="+20 xxx xxx xxxx"
              value={form.patientPhone} 
              onChange={(e) => update("patientPhone", e.target.value)} 
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">مصدر الحجز</label>
            <div className="flex gap-2">
              {["walk_in", "whatsapp", "phone"].map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => update("source", src as any)}
                  className={`flex-1 py-3 px-2 rounded-xl text-[10px] font-bold transition-all border ${
                    form.source === src 
                      ? "bg-primary text-white border-primary shadow-lg shadow-primary/20" 
                      : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/10 hover:bg-surface-container-low"
                  }`}
                >
                  {src === "walk_in" ? "حضور شخصي" : src === "whatsapp" ? "واتساب" : "مكالمة هاتفية"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Appointment Details */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-sm">event_available</span>
            </div>
            <h3 className="text-lg font-black text-on-surface tracking-tight">تفاصيل الموعد</h3>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الطبيب المختص</label>
            <select 
              required
              className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none appearance-none"
              value={form.doctorId} 
              onChange={(e) => update("doctorId", e.target.value)}
            >
              <option value="">اختر الطبيب</option>
              <option value="dr-ahmad">د. أحمد علي (استشاري جراحة)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">تاريخ الحجز</label>
              <input 
                type="date" 
                required
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={form.date} 
                onChange={(e) => update("date", e.target.value)} 
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الوقت</label>
              <input 
                type="time" 
                required
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={form.time} 
                onChange={(e) => update("time", e.target.value)} 
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">نوع الكشف</label>
              <select 
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={form.type} 
                onChange={(e) => update("type", e.target.value as any)}
              >
                <option value="in_person">في العيادة</option>
                <option value="online">أونلاين</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">الأولوية</label>
              <select 
                className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={form.priority} 
                onChange={(e) => update("priority", e.target.value as any)}
              >
                <option value="normal">عادي</option>
                <option value="urgent">عاجل</option>
                <option value="emergency">حالة طارئة</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block px-2">ملاحظات إضافية</label>
        <textarea 
          rows={3}
          className="w-full px-5 py-3.5 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
          placeholder="أضف أي تفاصيل أو ملاحظات خاصة بحالة المريض..."
          value={form.notes} 
          onChange={(e) => update("notes", e.target.value)} 
        />
      </div>

      <div className="flex justify-end pt-4">
        <button 
          type="submit" 
          disabled={isLoading} 
          className="bg-primary text-white px-12 py-4 rounded-2xl font-black text-sm shadow-xl shadow-primary/20 hover:scale-[1.03] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center gap-3"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white/20 border-t-white animate-spin rounded-full"></div>
          ) : (
            <>
              <span>تأكيد حجز الموعد</span>
              <span className="material-symbols-outlined">check_circle</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
