import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_AR: Record<string, string> = {
  Sunday: "الأحد", Monday: "الإثنين", Tuesday: "الثلاثاء",
  Wednesday: "الأربعاء", Thursday: "الخميس", Friday: "الجمعة", Saturday: "السبت",
};
type WorkingHours = Record<string, { open: string; close: string; active: boolean }>;

const clinicRepo = new FirebaseClinicRepository();
const userRepo = new FirebaseUserRepository();

export default function SettingsPage() {
  const { i18n } = useTranslation();
  const { clinicId, user } = useAuth();
  const isRtl = i18n.language === "ar";
  
  const { toast } = useToast();
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form States
  const [clinicData, setClinicData] = useState({ name: "", address: "", phone: "" });
  const [userData, setUserData] = useState({ displayName: "", phone: "" });
  const [workingHours, setWorkingHours] = useState<WorkingHours>(
    DAYS.reduce((acc, day) => ({ ...acc, [day]: { open: "09:00", close: "17:00", active: day !== "Friday" && day !== "Saturday" } }), {} as WorkingHours)
  );

  useEffect(() => {
    if (clinicId) {
      clinicRepo.getById(clinicId).then(c => {
        if (c) {
          setClinicData({ name: c.name || "", address: c.address || "", phone: c.phone || "" });
          if (c.settings?.workingHours) {
            const saved: WorkingHours = {};
            DAYS.forEach(day => {
              const h = c.settings.workingHours[day];
              saved[day] = h ? { open: h.open, close: h.close, active: true } : { open: "09:00", close: "17:00", active: false };
            });
            setWorkingHours(saved);
          }
        }
      });
    }
    if (user?.uid) {
      userRepo.getById(user.uid).then(u => {
        if (u) setUserData({ displayName: u.displayName || "", phone: u.phone || "" });
      });
    }
  }, [clinicId, user]);

  const handleUpdateClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;
    setLoading(true);
    try {
      await clinicRepo.update(clinicId, clinicData);
      toast(isRtl ? "تم تحديث بيانات العيادة" : "Clinic updated successfully", "success");
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast(isRtl ? "حدث خطأ" : "Update failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setLoading(true);
    try {
      await userRepo.update(user.uid, userData);
      toast(isRtl ? "تم تحديث بيانات الحساب" : "Account updated successfully", "success");
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast(isRtl ? "حدث خطأ" : "Update failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;
    setLoading(true);
    try {
      const builtHours = DAYS.reduce((acc: Record<string, { open: string; close: string } | null>, day) => {
        acc[day] = workingHours[day].active ? { open: workingHours[day].open, close: workingHours[day].close } : null;
        return acc;
      }, {});
      await clinicRepo.update(clinicId, { settings: { workingHours: builtHours } as never });
      toast(isRtl ? "تم تحديث ساعات العمل" : "Working hours updated", "success");
      setActiveModal(null);
    } catch (err) {
      console.error(err);
      toast(isRtl ? "حدث خطأ في الحفظ" : "Failed to save", "error");
    } finally {
      setLoading(false);
    }
  };

  const settingSections = [
    { id: 'clinic', title: "معلومات العيادة", icon: "domain", description: "تعديل اسم العيادة، العنوان، وأرقام التواصل.", action: "تعديل" },
    { id: 'account', title: "إدارة الحساب", icon: "person_setting", description: "تحديث اسم الطبيب، التخصص، والبيانات الشخصية.", action: "تحديث" },
    { id: 'schedule', title: "ساعات العمل", icon: "schedule", description: "تحديد أيام العمل والمواعيد المتاحة للحجز.", action: "ضبط" },
    { id: 'notifications', title: isRtl ? "الإشعارات" : "Notifications", icon: "notifications_active", description: isRtl ? "تعديل تنبيهات الجوال والبريد الإلكتروني للرسائل والمواعيد." : "Manage mobile and email alerts for messages and appointments.", action: isRtl ? "إدارة" : "Manage" },
    { id: 'security', title: isRtl ? "الأمان" : "Security", icon: "encrypted", description: isRtl ? "تغيير كلمة المرور وإعدادات الخصوصية." : "Change password and privacy settings.", action: isRtl ? "تغيير" : "Change" },
  ];

  return (
    <div className="space-y-8 animate-fade-in-up text-right" dir="rtl">
      <section className="text-right">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2">الإعدادات</h1>
        <p className="text-on-surface-variant max-w-md">تحكم في هوية عيادتك، مواعيدك، وإدارة حسابك بشكل كامل.</p>
      </section>

      {/* Language Toggle */}
      <div className="bg-surface-container-lowest p-8 rounded-3xl border border-outline-variant/10 editorial-shadow flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="w-14 h-14 rounded-2xl bg-tertiary/10 flex items-center justify-center text-tertiary">
            <span className="material-symbols-outlined text-2xl">language</span>
          </div>
          <div>
            <h2 className="text-lg font-black text-on-surface uppercase tracking-tight">{isRtl ? 'اللغة' : 'Language'}</h2>
            <p className="text-sm text-on-surface-variant font-medium">{isRtl ? 'تبديل لغة الواجهة' : 'Switch interface language'}</p>
          </div>
        </div>
        <button
          onClick={() => i18n.changeLanguage(isRtl ? 'en' : 'ar')}
          className="bg-surface-container-high px-8 py-3 rounded-xl text-[10px] font-black text-on-surface-variant hover:bg-primary hover:text-white transition-all uppercase tracking-widest shadow-sm"
        >
          {isRtl ? 'English' : 'العربية'}
        </button>
      </div>

      <div className="bg-surface-container-lowest rounded-3xl editorial-shadow overflow-hidden border border-outline-variant/10">
        <div className="flex flex-col divide-y divide-outline-variant/10">
          {settingSections.map((section) => (
            <div key={section.id} className="p-8 hover:bg-surface-container-low transition-colors flex items-center justify-between">
              <div className="flex items-center gap-6">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-2xl">{section.icon}</span>
                </div>
                <div>
                  <h2 className="text-lg font-black text-on-surface uppercase tracking-tight">{section.title}</h2>
                  <p className="text-sm text-on-surface-variant font-medium">{section.description}</p>
                </div>
              </div>
              <button 
                onClick={() => setActiveModal(section.id)}
                className="bg-surface-container-high px-8 py-3 rounded-xl text-[10px] font-black text-on-surface-variant hover:bg-primary hover:text-white transition-all uppercase tracking-widest shadow-sm"
              >
                {section.action}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-error/5 p-8 rounded-3xl border border-error/20 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-error uppercase tracking-tight">منطقة الخطر</h2>
          <p className="text-sm text-error/60 font-medium">حذف الحساب أو تعطيل العيادة بشكل كامل.</p>
        </div>
        <button className="bg-error text-white px-8 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest editorial-shadow active:scale-95 transition-all">حذف العيادة</button>
      </div>

      {/* Clinic Modal */}
      <Modal 
        isOpen={activeModal === 'clinic'} 
        onClose={() => setActiveModal(null)} 
        title="تحديث بيانات العيادة"
      >
        <form onSubmit={handleUpdateClinic} className="space-y-6">
          <Input 
            label="اسم العيادة"
            value={clinicData.name}
            onChange={(e) => setClinicData({...clinicData, name: e.target.value})}
            required
          />
          <Input 
            label="العنوان"
            value={clinicData.address}
            onChange={(e) => setClinicData({...clinicData, address: e.target.value})}
          />
          <Input 
            label="رقم الهاتف"
            value={clinicData.phone}
            onChange={(e) => setClinicData({...clinicData, phone: e.target.value})}
          />
          <Button type="submit" variant="primary" className="w-full py-4 text-xs font-black" loading={loading}>
            حفظ التغييرات
          </Button>
        </form>
      </Modal>

      {/* Account Modal */}
      <Modal 
        isOpen={activeModal === 'account'} 
        onClose={() => setActiveModal(null)} 
        title="تحديث بيانات الحساب"
      >
        <form onSubmit={handleUpdateUser} className="space-y-6">
          <Input 
            label="الاسم المعروض"
            value={userData.displayName}
            onChange={(e) => setUserData({...userData, displayName: e.target.value})}
            required
          />
          <Input 
            label="رقم الهاتف"
            value={userData.phone}
            onChange={(e) => setUserData({...userData, phone: e.target.value})}
          />
          <Button type="submit" variant="primary" className="w-full py-4 text-xs font-black" loading={loading}>
            حفظ البيانات
          </Button>
        </form>
      </Modal>

      {/* Schedule Modal */}
      <Modal
        isOpen={activeModal === 'schedule'}
        onClose={() => setActiveModal(null)}
        title="ضبط ساعات العمل"
      >
        <form onSubmit={handleUpdateSchedule} className="space-y-4">
          <p className="text-xs text-on-surface-variant font-medium mb-4">حدد أيام وساعات عمل العيادة المتاحة للحجز</p>
          <div className="space-y-3">
            {DAYS.map(day => (
              <div key={day} className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl border border-outline-variant/10">
                <input
                  type="checkbox"
                  id={`day-${day}`}
                  checked={workingHours[day]?.active ?? false}
                  onChange={(e) => setWorkingHours(prev => ({ ...prev, [day]: { ...prev[day], active: e.target.checked } }))}
                  className="w-4 h-4 accent-primary"
                />
                <label htmlFor={`day-${day}`} className="text-sm font-bold w-24 text-on-surface cursor-pointer">
                  {DAYS_AR[day]}
                </label>
                <div className="flex gap-2 flex-1 items-center">
                  <div className="flex flex-col gap-1 flex-1">
                    <label className="text-[10px] font-bold text-on-surface-variant">من</label>
                    <input
                      type="time"
                      disabled={!workingHours[day]?.active}
                      value={workingHours[day]?.open ?? "09:00"}
                      onChange={(e) => setWorkingHours(prev => ({ ...prev, [day]: { ...prev[day], open: e.target.value } }))}
                      className="bg-white border border-outline-variant/20 rounded-lg px-2 py-1.5 text-xs focus:ring-1 focus:ring-primary/30 outline-none disabled:opacity-30 disabled:cursor-not-allowed"
                    />
                  </div>
                  <span className="text-on-surface-variant mt-4">—</span>
                  <div className="flex flex-col gap-1 flex-1">
                    <label className="text-[10px] font-bold text-on-surface-variant">إلى</label>
                    <input
                      type="time"
                      disabled={!workingHours[day]?.active}
                      value={workingHours[day]?.close ?? "17:00"}
                      onChange={(e) => setWorkingHours(prev => ({ ...prev, [day]: { ...prev[day], close: e.target.value } }))}
                      className="bg-white border border-outline-variant/20 rounded-lg px-2 py-1.5 text-xs focus:ring-1 focus:ring-primary/30 outline-none disabled:opacity-30 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Button type="submit" variant="primary" className="w-full py-4 text-xs font-black" loading={loading}>
            حفظ ساعات العمل
          </Button>
        </form>
      </Modal>
    </div>
  );
}
