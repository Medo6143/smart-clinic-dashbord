import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/providers/AuthProvider";

export default function UnauthorizedPage() {
  const { t, i18n } = useTranslation();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const isRtl = i18n.language === "ar";

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6" dir={isRtl ? "rtl" : "ltr"}>
      <div className="max-w-md w-full text-center space-y-8 animate-fade-in">
        <div className="relative inline-block">
          <div className="w-24 h-24 bg-error/10 rounded-[2rem] flex items-center justify-center text-error mb-4 mx-auto animate-bounce-subtle">
            <span className="material-symbols-outlined text-5xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              gpp_maybe
            </span>
          </div>
          <div className="absolute -top-2 -right-2 w-8 h-8 bg-error rounded-full border-4 border-surface flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-xs font-black">lock</span>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl font-black text-on-surface tracking-tighter uppercase font-headline">
            {t("common.unauthorized") || (isRtl ? "دخول غير مصرح" : "Access Denied")}
          </h1>
          <p className="text-on-surface/50 font-medium leading-relaxed">
            {isRtl 
              ? "عذراً، ليس لديك الصلاحيات الكافية للوصول إلى هذه الصفحة. يرجى التأكد من تسجيل الدخول بالحساب الصحيح." 
              : "Sorry, you don't have the required permissions to view this page. Please ensure you are logged in with the correct account."}
          </p>
          <div className="bg-surface-container-low px-4 py-2 rounded-xl inline-block mt-4 border border-outline-variant/10">
            <span className="text-[10px] font-black uppercase text-on-surface/40 tracking-widest mr-2">{isRtl ? "دورك الحالي:" : "Current Role:"}</span>
            <span className="text-[10px] font-black uppercase text-primary tracking-widest">{useAuth().role || "unknown"}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Link 
            to="/login"
            className="bg-on-background text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl hover:shadow-on-background/20 transition-all active:scale-95"
          >
            {isRtl ? "العودة لتسجيل الدخول" : "Return to Login"}
          </Link>
          <button 
            onClick={handleLogout}
            className="bg-surface-container-high text-on-surface py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-error/10 hover:text-error transition-all active:scale-95"
          >
            {isRtl ? "تسجيل الخروج" : "Sign Out"}
          </button>
        </div>

        <p className="text-[10px] text-on-surface/30 font-bold uppercase tracking-widest pt-8">
          Smart Clinic Security Protocol • 403 Forbidden
        </p>
      </div>
    </div>
  );
}
