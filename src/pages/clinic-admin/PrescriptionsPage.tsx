import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebasePrescriptionRepository } from "@/data/repositories/FirebasePrescriptionRepository";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import type { Prescription } from "@/domain/entities/Prescription";
import type { Appointment } from "@/domain/entities/Appointment";
import { Pagination, usePagination } from "@/components/ui/Pagination";

const prescriptionRepo = new FirebasePrescriptionRepository();
const appointmentRepo = new FirebaseAppointmentRepository();

export default function PrescriptionsPage() {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId, user } = useAuth();

  // Data State
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal / Form State
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingPrescription, setViewingPrescription] = useState<Prescription | null>(null);

  useEffect(() => {
    if (clinicId) {
      loadData();
    }
  }, [clinicId]);

  const loadData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const [pts, appts] = await Promise.all([
        prescriptionRepo.getClinicPrescriptions(clinicId),
        appointmentRepo.getByClinic(clinicId)
      ]);
      setPrescriptions(pts);
      setAppointments(appts.filter((a: Appointment) => a.status === 'confirmed' || a.status === 'completed'));
    } catch (error) {
      console.error("Error loading prescription data:", error);
    } finally {
      setLoading(false);
    }
  };


  const filteredPrescriptions = prescriptions.filter(p => 
    p.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.diagnosis?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedPrescriptions,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filteredPrescriptions, 10);

  return (
    <div className="space-y-12 animate-fade-in-up">
      {/* Header Section */}
      <header className={`flex flex-col md:flex-row justify-between items-start md:items-end gap-6 ${isRtl ? 'text-right' : 'text-left'}`}>
        <div>
          <h1 className="text-3xl font-black text-on-surface tracking-tight font-headline mb-2 uppercase">{t('prescriptions.title')}</h1>
          <p className="text-on-surface/60 text-lg font-medium italic">{isRtl ? 'عرض الوصفات الطبية (للقراءة فقط)' : 'View Prescriptions (Read-Only)'}</p>
        </div>
      </header>

      {/* Main Table Area */}
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 xl:col-span-8">
           <div className="bg-surface-container-lowest rounded-3xl shadow-sm border border-outline-variant/10 overflow-hidden editorial-shadow">
             <div className={`px-8 py-6 flex flex-col md:flex-row items-center justify-between border-b border-outline-variant/5 gap-4`}>
                <h2 className="text-xl font-black text-on-surface uppercase tracking-tight">{isRtl ? 'أرشيف الوصفات' : 'Prescription Archive'}</h2>
                <div className={`flex gap-3 w-full md:w-auto ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
                  <div className="relative flex-1 md:w-64">
                    <span className={`material-symbols-outlined absolute ${isRtl ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-on-surface/40 text-sm`}>search</span>
                    <input 
                      className={`${isRtl ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-3 bg-surface-container-low border-none rounded-xl text-[10px] font-black uppercase tracking-widest focus:ring-2 focus:ring-primary/20 w-full transition-all`} 
                      placeholder={isRtl ? 'ابحث باسم المريض أو التشخيص...' : 'Search Name or Diagnosis...'} 
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
             </div>
             
             <div className="overflow-x-auto">
                <table className={`w-full ${isRtl ? 'text-right' : 'text-left'}`}>
                  <thead>
                    <tr className="bg-surface-container-low/30 text-on-surface/30 text-[9px] font-black uppercase tracking-widest">
                      <th className="px-8 py-4">{t('prescriptions.patientName')}</th>
                      <th className="px-8 py-4">{isRtl ? 'التشخيص' : 'Diagnosis'}</th>
                      <th className="px-8 py-4">{isRtl ? 'التاريخ' : 'Date'}</th>
                      <th className="px-8 py-4 text-center">{isRtl ? 'إجراءات' : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/5">
                    {loading ? (
                      <tr><td colSpan={4} className="p-12 text-center text-xs font-bold uppercase text-on-surface/20">Loading archive...</td></tr>
                    ) : filteredPrescriptions.length === 0 ? (
                      <tr><td colSpan={4} className="p-12 text-center text-xs font-bold uppercase text-on-surface/20 italic">No prescriptions found</td></tr>
                    ) : (
                      pagedPrescriptions.map((rx) => (
                        <tr key={rx.id} className="hover:bg-surface-container-low/20 transition-colors group">
                           <td className="px-8 py-6">
                              <div className={`flex items-center gap-4 ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
                                 <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary font-black text-xs uppercase">
                                    {rx.patientName?.charAt(0)}
                                 </div>
                                 <div className={isRtl ? 'text-right' : 'text-left'}>
                                    <p className="font-black text-on-surface text-sm uppercase tracking-tight">{rx.patientName}</p>
                                    <p className="text-[9px] text-on-surface/40 font-bold uppercase italic">د. {rx.doctorName}</p>
                                 </div>
                              </div>
                           </td>
                           <td className="px-8 py-6">
                              <span className="text-xs font-black text-on-surface/80 uppercase tracking-tight">{rx.diagnosis}</span>
                           </td>
                           <td className="px-8 py-6">
                              <div className="text-[10px] font-bold text-on-surface/40 tabular-nums uppercase">
                                 {rx.createdAt.toLocaleDateString()}
                              </div>
                           </td>
                           <td className="px-8 py-6">
                              <div className="flex justify-center gap-2">
                                <button onClick={() => setViewingPrescription(rx)} className="p-2.5 text-primary hover:bg-primary/5 rounded-xl transition-all">
                                  <span className="material-symbols-outlined text-lg">visibility</span>
                                </button>
                                <button className="p-2.5 text-on-surface/20 hover:text-secondary rounded-xl transition-all">
                                  <span className="material-symbols-outlined text-lg">print</span>
                                </button>
                              </div>
                           </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
             </div>

             {/* Pagination */}
             {filteredPrescriptions.length > 0 && (
               <div className="px-8 py-6 border-t border-outline-variant/5">
                 <Pagination
                   currentPage={currentPage}
                   totalItems={totalItems}
                   pageSize={pageSize}
                   onPageChange={onPageChange}
                   onPageSizeChange={onPageSizeChange}
                 />
               </div>
             )}
           </div>

            {/* View Modal */}
            {viewingPrescription && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                <div className="bg-surface p-8 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto relative animate-fade-in-up shadow-2xl">
                  <button onClick={() => setViewingPrescription(null)} className="absolute top-6 right-6 p-2 bg-on-surface/5 text-on-surface hover:bg-error/10 hover:text-error rounded-full transition-all shrink-0">
                    <span className="material-symbols-outlined">close</span>
                  </button>
                  <h3 className="text-2xl font-black mb-6 uppercase tracking-tight pr-12">{isRtl ? "تفاصيل الوصفة الطبية" : "Prescription Details"}</h3>

                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/10">
                        <span className="text-[10px] uppercase font-black tracking-widest text-on-surface/40 mb-1 block">{t('prescriptions.patientName')}</span>
                        <p className="font-bold">{viewingPrescription.patientName}</p>
                      </div>
                      <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/10">
                        <span className="text-[10px] uppercase font-black tracking-widest text-on-surface/40 mb-1 block">{isRtl ? "الدكتور المعالج" : "Attending Doctor"}</span>
                        <p className="font-bold text-primary">د. {viewingPrescription.doctorName}</p>
                      </div>
                      <div className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/10 col-span-2">
                        <span className="text-[10px] uppercase font-black tracking-widest text-on-surface/40 mb-1 block">{isRtl ? "التشخيص" : "Diagnosis"}</span>
                        <p className="font-bold">{viewingPrescription.diagnosis}</p>
                      </div>
                    </div>

                    <h4 className="font-black pt-4 border-t border-outline-variant/10">{isRtl ? "الأدوية (لا يمكن التعديل)" : "Medications (Read-Only)"}</h4>
                    <div className="space-y-3">
                      {viewingPrescription.medications.map((med: any, i: number) => (
                        <div key={i} className="flex justify-between items-center bg-surface-container-low/50 p-4 rounded-xl border border-outline-variant/5 hover:bg-surface-container-low transition-colors">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black">{i + 1}</span>
                            <div>
                              <p className="font-black text-sm">{med.name}</p>
                              <p className="text-[10px] text-on-surface/60 font-bold mt-1">
                                {isRtl ? "الجرعة:" : "Dosage:"} {med.dosage} 
                                {med.route ? <span className="ml-2 px-1.5 py-0.5 bg-on-surface/10 rounded">{med.route}</span> : ""}
                              </p>
                            </div>
                          </div>
                          <div className={`text-[10px] font-black uppercase tracking-widest text-on-surface-variant ${isRtl ? "text-left" : "text-right"}`}>
                            <p className="text-secondary">{med.frequency}</p>
                            <p>{med.duration}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {viewingPrescription.notes && (
                      <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/10 italic text-on-surface/60 text-sm">
                        <strong className="text-[10px] not-italic block uppercase tracking-widest text-on-surface mb-2">{isRtl ? "ملاحظات سريرية:" : "Clinical Notes:"}</strong>
                        "{viewingPrescription.notes}"
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
        </div>

        {/* Side Widgets Area */}
        <div className="col-span-12 xl:col-span-4 space-y-8">
           {/* Sidebar Info Card */}
           <div className="bg-primary p-8 rounded-[40px] text-white shadow-2xl relative overflow-hidden group">
              <span className="material-symbols-outlined absolute -bottom-10 -right-10 text-[200px] opacity-10 rotate-12">medical_services</span>
              <div className="relative z-10">
                 <h3 className="text-2xl font-black mb-4 leading-tight uppercase tracking-widest">{isRtl ? 'دليل الوصفات' : 'Smart RX Guide'}</h3>
                 <p className="text-sm font-medium opacity-70 leading-relaxed mb-8 uppercase tracking-tight">
                    {isRtl 
                      ? "تم دمج هذا النظام مع سجلات المرضى لضمان تتبع دقيق لكل خطة علاجية." 
                      : "This system is integrated with patient records to ensure accurate tracking of every treatment plan."}
                 </p>
                 <div className="bg-white/10 p-6 rounded-3xl border border-white/20">
                    <div className="flex items-center justify-between mb-4">
                       <span className="text-[10px] font-black uppercase opacity-60">{isRtl ? "إجمالي الصادرة" : "Total Issued"}</span>
                       <span className="material-symbols-outlined text-sm">trending_up</span>
                    </div>
                    <div className="text-4xl font-black tabular-nums">{prescriptions.length}</div>
                 </div>
              </div>
           </div>

           {/* Templates / Placeholder */}
           <div className="bg-surface-container-lowest p-8 rounded-[40px] editorial-shadow border border-outline-variant/10">
              <h3 className="text-xs font-black text-on-surface/40 uppercase tracking-widest mb-6">{isRtl ? "قوالب سريعة" : "Quick Protocols"}</h3>
              <div className="space-y-3">
                 {[
                   isRtl ? "بروتوكول ما بعد العملية" : "Post-Op Protocol",
                   isRtl ? "خطة علاج السكري" : "Diabetes Management",
                   isRtl ? "مجموعة التحاليل الشاملة" : "General Labs List"
                 ].map((p, i) => (
                   <div key={i} className={`p-4 bg-surface-container-low/40 rounded-2xl border border-transparent hover:border-primary/20 cursor-pointer transition-all flex items-center justify-between group ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
                      <span className="material-symbols-outlined text-on-surface/20 group-hover:text-primary transition-colors">bolt</span>
                      <span className="text-[10px] font-black uppercase text-on-surface/60 group-hover:text-primary">{p}</span>
                   </div>
                 ))}
              </div>
           </div>
        </div>
      </div>

    </div>
  );
}
