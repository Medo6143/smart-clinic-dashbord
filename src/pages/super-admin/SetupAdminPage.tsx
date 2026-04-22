import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/providers/AuthProvider";

export default function SetupAdminPage() {
  const navigate = useNavigate();
  const { } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    adminKey: "",
  });

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Setup logic here
    setTimeout(() => {
      setLoading(false);
      navigate("/super-admin/dashboard");
    }, 1500);
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center animate-fade-in-up" dir="rtl">
      <div className="bg-surface-container-lowest p-12 rounded-[3rem] editorial-shadow border border-outline-variant/10 w-full max-w-xl text-right">
        <div className="text-center mb-10 flex flex-col items-center">
          <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-4xl">admin_panel_settings</span>
          </div>
          <h1 className="font-headline font-black text-3xl text-on-surface mb-2 tracking-tight">إعداد حساب المدير العام</h1>
          <p className="text-on-surface-variant font-medium text-sm">خطوة واحدة فقط للوصول إلى لوحة التحكم الإدارية المركزية.</p>
        </div>

        <form onSubmit={handleSetup} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-2">اسم المستخدم</label>
            <input 
              required
              className="w-full px-6 py-4 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              placeholder="admin"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-2">كلمة المرور الإدارية</label>
            <input 
              required
              type="password"
              className="w-full px-6 py-4 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-widest block mb-2 px-2">مفتاح النظام (System Key)</label>
            <input 
              required
              type="text"
              className="w-full px-6 py-4 bg-surface-container-low border-none rounded-2xl text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none text-center font-bold tracking-widest"
              placeholder="XXXX-XXXX-XXXX"
              value={formData.adminKey}
              onChange={(e) => setFormData({ ...formData, adminKey: e.target.value })}
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-5 bg-gradient-to-r from-primary to-primary-container text-white rounded-2xl font-black text-sm shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <div className="w-5 h-5 border-2 border-white/20 border-t-white animate-spin rounded-full"></div> : <span className="material-symbols-outlined">rocket_launch</span>}
            تهيئة النظام والدخول
          </button>
        </form>
        
        <p className="text-[10px] text-center text-on-surface-variant/40 mt-8 font-medium">© 2026 سمارت كلينيك. تأكد من الحفاظ على سرية مفتاح النظام الإداري.</p>
      </div>
    </div>
  );
}
