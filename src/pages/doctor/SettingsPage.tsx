import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

const userRepo = new FirebaseUserRepository();

export default function DoctorSettingsPage() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const isRtl = i18n.language === "ar";
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [userData, setUserData] = useState({
    displayName: "",
    phone: "",
    onlineConsultationFee: 400,
    offlineConsultationFee: 600,
  });

  useEffect(() => {
    if (user?.uid) {
      userRepo.getById(user.uid).then((u) => {
        if (u) {
          setUserData({
            displayName: u.displayName || "",
            phone: u.phone || "",
            onlineConsultationFee: u.onlineConsultationFee ?? 400,
            offlineConsultationFee: u.offlineConsultationFee ?? 600,
          });
        }
      });
    }
  }, [user]);

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;
    setLoading(true);
    try {
      await userRepo.update(user.uid, {
        displayName: userData.displayName,
        phone: userData.phone,
        onlineConsultationFee: userData.onlineConsultationFee,
        offlineConsultationFee: userData.offlineConsultationFee,
      });
      toast(isRtl ? "تم تحديث بياناتك بنجاح" : "Settings updated successfully", "success");
    } catch (err) {
      console.error(err);
      toast(isRtl ? "حدث خطأ" : "Update failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-8 animate-fade-in-up" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <section className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${isRtl ? "text-right" : "text-left"}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">
            {isRtl ? "الإعدادات" : "Settings"}
          </h1>
          <p className="text-on-surface-variant">
            {isRtl ? "إدارة بياناتك الشخصية ورسوم الكشف" : "Manage your profile and consultation fees"}
          </p>
        </div>
      </section>

      {/* Profile Settings */}
      <div className="bg-surface-container-lowest rounded-3xl editorial-shadow border border-outline-variant/10 overflow-hidden">
        <div className="p-8 border-b border-outline-variant/10">
          <h2 className="font-headline font-black text-xl text-on-surface uppercase tracking-tight">
            {isRtl ? "البيانات الشخصية" : "Personal Information"}
          </h2>
          <p className="text-sm text-on-surface-variant mt-1">
            {isRtl ? "تحديث اسمك ورقم هاتفك" : "Update your name and phone number"}
          </p>
        </div>
        <form onSubmit={handleUpdateUser} className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input
              label={isRtl ? "الاسم المعروض" : "Display Name"}
              value={userData.displayName}
              onChange={(e) => setUserData({ ...userData, displayName: e.target.value })}
              required
            />
            <Input
              label={isRtl ? "رقم الهاتف" : "Phone Number"}
              value={userData.phone}
              onChange={(e) => setUserData({ ...userData, phone: e.target.value })}
            />
          </div>

          {/* Consultation Fees */}
          <div className="pt-6 border-t border-outline-variant/10">
            <h3 className="font-headline font-black text-lg text-on-surface uppercase tracking-tight mb-4">
              {isRtl ? "رسوم الكشف" : "Consultation Fees"}
            </h3>
            <p className="text-sm text-on-surface-variant mb-6">
              {isRtl
                ? "حدد رسوم الكشف للمواعيد الأونلاين والحضورية. هذه الرسوم ستظهر للمرضى عند الحجز."
                : "Set your consultation fees for online and in-clinic appointments. These fees will be shown to patients when booking."}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-2">
                  {isRtl ? "رسوم الكشف الأونلاين (ج.م)" : "Online Consultation Fee (EGP)"}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={userData.onlineConsultationFee}
                    onChange={(e) =>
                      setUserData({ ...userData, onlineConsultationFee: parseInt(e.target.value) || 0 })
                    }
                    className="flex-1 px-4 py-3 bg-surface-container-low rounded-xl border-none focus:ring-2 focus:ring-primary/20 text-sm font-bold outline-none"
                  />
                  <span className="material-symbols-outlined text-primary text-xl">videocam</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-2">
                  {isRtl ? "رسوم الكشف الحضوري (ج.م)" : "Clinic Consultation Fee (EGP)"}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={userData.offlineConsultationFee}
                    onChange={(e) =>
                      setUserData({ ...userData, offlineConsultationFee: parseInt(e.target.value) || 0 })
                    }
                    className="flex-1 px-4 py-3 bg-surface-container-low rounded-xl border-none focus:ring-2 focus:ring-primary/20 text-sm font-bold outline-none"
                  />
                  <span className="material-symbols-outlined text-primary text-xl">local_hospital</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Button
              type="submit"
              variant="primary"
              className="w-full md:w-auto px-8 py-4 text-xs font-black"
              loading={loading}
            >
              {isRtl ? "حفظ التغييرات" : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
