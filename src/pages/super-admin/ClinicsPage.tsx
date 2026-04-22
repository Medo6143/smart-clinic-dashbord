import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Clinic } from "@/domain/entities/Clinic";
import { createGetAllClinicsUseCase } from "@/use-cases/clinics";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";

const clinicRepo = new FirebaseClinicRepository();
const getAllClinics = createGetAllClinicsUseCase(clinicRepo);

export default function ClinicsPage() {
  const navigate = useNavigate();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchClinics() {
      try {
        const data = await getAllClinics();
        setClinics(data);
      } catch (error) {
        console.error("Error fetching clinics:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchClinics();
  }, []);

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      await clinicRepo.update(id, { isActive: !currentStatus });
      setClinics(clinics.map(c => c.id === id ? { ...c, isActive: !currentStatus } : c));
    } catch (error) {
      console.error("Error updating clinic status:", error);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in-up text-right" dir="rtl">
      <section className="flex flex-col md:flex-row justify-between items-end gap-6">
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2">إدارة العيادات</h1>
          <p className="text-on-surface-variant max-w-md">تسجيل ومتابعة جميع المنشآت الطبية المسجلة في النظام.</p>
        </div>
        <Link to="/super-admin/clinics/new" className="bg-primary text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 editorial-shadow active:scale-95 transition-all">
          <span className="material-symbols-outlined">add_business</span>
          إضافة عيادة جديدة
        </Link>
      </section>

      <div className="bg-surface-container-lowest rounded-3xl editorial-shadow overflow-hidden border border-outline-variant/10">
        {loading ? (
          <div className="p-20 text-center flex flex-col items-center gap-4">
             <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
             <span className="text-on-surface-variant font-medium">جاري تحميل العيادات...</span>
          </div>
        ) : clinics.length === 0 ? (
          <div className="p-24 text-center flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-surface-container-low rounded-full flex items-center justify-center mb-6">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/30">domain_disabled</span>
            </div>
            <h3 className="text-xl font-black text-on-surface mb-2">لا توجد عيادات مسجلة</h3>
            <p className="text-on-surface-variant mb-8 max-w-xs mx-auto">ابدأ بإضافة أول عيادة للنظام للبدء في تقديم الخدمات الطبية.</p>
            <Link to="/super-admin/clinics/new" className="bg-surface-container px-8 py-3 rounded-xl font-bold text-primary hover:bg-primary/5 transition-all">إنشاء أول عيادة</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="bg-surface-container-low text-[10px] font-black text-on-surface-variant tracking-wider uppercase">
                  <th className="px-6 py-4">اسم العيادة</th>
                  <th className="px-6 py-4">الموقع / العنوان</th>
                  <th className="px-6 py-4">رقم التواصل</th>
                  <th className="px-6 py-4">الحالة</th>
                  <th className="px-6 py-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/5">
                {clinics.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-container-low/30 transition-colors group">
                    <td className="px-6 py-5">
                      <div className="text-sm font-bold text-on-surface">{c.nameAr || c.name}</div>
                      <div className="text-[10px] text-on-surface-variant font-medium opacity-60">{c.name}</div>
                    </td>
                    <td className="px-6 py-5 text-xs text-on-surface-variant font-medium max-w-[200px] truncate">{c.address}</td>
                    <td className="px-6 py-5 text-xs text-on-surface-variant font-medium">{c.phone}</td>
                    <td className="px-6 py-5">
                      <button 
                        onClick={() => handleToggleStatus(c.id, c.isActive)}
                        className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all hover:scale-105 active:scale-95 ${
                        c.isActive ? "bg-secondary/10 text-secondary border-secondary/20" : "bg-surface-container text-on-surface-variant border-outline-variant/10"
                      }`}>
                        {c.isActive ? "نشط" : "غير نشط"}
                      </button>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2 justify-end">
                        <button onClick={() => navigate(`/super-admin/clinics/${c.id}/edit`)} className="p-2 hover:bg-primary/10 hover:text-primary rounded-lg text-on-surface-variant transition-all">
                          <span className="material-symbols-outlined text-lg">edit</span>
                        </button>
                        <button className="p-2 hover:bg-surface-container-high rounded-lg text-on-surface-variant transition-all">
                          <span className="material-symbols-outlined text-lg">settings</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
