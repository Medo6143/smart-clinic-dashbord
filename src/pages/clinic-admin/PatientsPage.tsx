import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePatients } from "@/hooks/usePatients";
import { useAppointments } from "@/hooks/useAppointments";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Dropdown } from "@/components/ui/Dropdown";
import { DatePicker } from "@/components/ui/DatePicker";
import { TextArea } from "@/components/ui/TextArea";
import { useToast } from "@/components/ui/Toast";
import { Pagination, usePagination } from "@/components/ui/Pagination";

const userRepo = new FirebaseUserRepository();

export default function PatientsPage() {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [globalSearchTerm, setGlobalSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [newPatient, setNewPatient] = useState({ name: "", phone: "", gender: "male" as "male" | "female", birthDate: "", notes: "" });

  const { patients: fbPatients, loading, addPatient } = usePatients(clinicId);
  const { appointments } = useAppointments(clinicId);

  const handleGlobalSearch = async () => {
    if (!globalSearchTerm.trim()) return;
    setSearching(true);
    try {
      const results = await userRepo.searchPatients(globalSearchTerm);
      const filtered = results.filter(r => !fbPatients.some(p => p.uid === r.uid));
      setSearchResults(filtered);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setSearching(false);
    }
  };

  const handleLinkPatient = async (patientId: string) => {
    if (!clinicId) return;
    try {
      await userRepo.update(patientId, { clinicId });
      setShowSearchModal(false);
      setGlobalSearchTerm("");
      setSearchResults([]);
    } catch (error) {
      console.error("Link error:", error);
    }
  };

  const mappedPatients = fbPatients.map(p => ({
    ...p,
    age: p.birthDate ? new Date().getFullYear() - new Date(p.birthDate).getFullYear() : 0,
    initial: p.name.charAt(0),
    status: 'active',
    lastVisit: p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString(isRtl ? 'ar-EG' : 'en-US') : '-'
  }));

  // Computed stats from real data
  const patientStats = useMemo(() => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStr = now.toISOString().split('T')[0];

    const newThisMonth = fbPatients.filter(p => {
      if (!p.createdAt) return false;
      const created = p.createdAt?.toDate ? p.createdAt.toDate() : new Date(p.createdAt);
      return created >= startOfMonth;
    }).length;

    const visitsToday = appointments.filter(a => {
      const aDate = typeof a.date === 'string' ? a.date.split('T')[0] : '';
      return aDate === todayStr && (a.status === 'confirmed' || a.status === 'completed');
    }).length;

    const ages = mappedPatients.filter(p => p.age > 0).map(p => p.age);
    const avgAge = ages.length > 0 ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : 0;

    return { newThisMonth, visitsToday, avgAge };
  }, [fbPatients, appointments, mappedPatients]);

  const handleAddPatient = async () => {
    if (!clinicId || !newPatient.name.trim() || !newPatient.phone.trim()) {
      toast(isRtl ? 'يرجى إدخال الاسم ورقم الهاتف' : 'Name and phone are required', 'error');
      return;
    }
    setAddLoading(true);
    try {
      await addPatient({
        name: newPatient.name,
        displayName: newPatient.name,
        phone: newPatient.phone,
        gender: newPatient.gender,
        birthDate: newPatient.birthDate || undefined,
        clinicId,
      });
      toast(isRtl ? 'تمت إضافة المريض بنجاح' : 'Patient added successfully', 'success');
      setShowAddModal(false);
      setNewPatient({ name: "", phone: "", gender: "male", birthDate: "", notes: "" });
    } catch (err) {
      console.error(err);
      toast(isRtl ? 'حدث خطأ أثناء الإضافة' : 'Error adding patient', 'error');
    } finally {
      setAddLoading(false);
    }
  };

  const filteredPatients = mappedPatients.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.uid.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.phone.includes(searchTerm)
  );

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedPatients,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filteredPatients, 10);

  return (
    <div className="space-y-10 animate-fade-in-up">
      {/* Header Section */}
      <section className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 ${isRtl ? 'text-right' : 'text-left'}`}>
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-2 uppercase">{t('patients.title') || 'Patients Directory'}</h1>
          <p className="text-on-surface/60 font-medium">{t('patients.subtitle') || 'Manage patient records, medical history, and clinical files.'}</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setShowSearchModal(true)}
            className="bg-surface-container-high text-on-surface px-8 py-4 rounded-2xl font-black flex items-center gap-2 hover:bg-on-background hover:text-white transition-all editorial-shadow"
          >
            <span className="material-symbols-outlined text-2xl">search</span>
            <span className="text-xs uppercase tracking-widest">{isRtl ? 'بحث في قاعدة البيانات' : 'Search Database'}</span>
          </button>
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-primary text-white px-8 py-4 rounded-2xl font-black flex items-center gap-2 shadow-xl shadow-primary/20 hover:shadow-primary/40 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-2xl">person_add</span>
            <span className="text-xs uppercase tracking-widest">{t('patients.addPatient') || 'Add Patient'}</span>
          </button>
        </div>
      </section>

      {/* Global Search Results Area (Conditional Overlay) */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-on-background/20 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface-container-lowest w-full max-w-4xl rounded-[2.5rem] p-10 editorial-shadow border border-outline-variant/10 max-h-[80vh] overflow-y-auto" dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="flex justify-between items-center mb-8">
               <h3 className="text-2xl font-black text-on-surface uppercase tracking-tight">{isRtl ? 'البحث عن مريض مسجل' : 'Find Registered Patient'}</h3>
               <button onClick={() => setShowSearchModal(false)} className="w-12 h-12 rounded-full hover:bg-surface-container-high transition-all">
                  <span className="material-symbols-outlined">close</span>
               </button>
            </div>

            <div className="relative mb-8">
               <input 
                  type="text" 
                  value={globalSearchTerm}
                  onChange={(e) => setGlobalSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGlobalSearch()}
                  placeholder={isRtl ? "أدخل الاسم أو رقم الهاتف..." : "Enter name or phone..."}
                  className="w-full pl-6 pr-14 py-5 bg-surface-container-low border border-transparent rounded-[1.5rem] focus:ring-2 focus:ring-primary/20 transition-all font-bold uppercase"
               />
               <button 
                  onClick={handleGlobalSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-12 h-12 bg-on-background text-white rounded-2xl flex items-center justify-center hover:bg-primary transition-all"
               >
                  <span className="material-symbols-outlined">{searching ? 'sync' : 'search'}</span>
               </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               {searchResults.map(res => (
                  <div key={res.uid} className="p-6 bg-surface-container-low/50 rounded-3xl border border-outline-variant/5 flex items-center justify-between group hover:bg-white transition-all">
                     <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary uppercase">
                           {res.displayName?.charAt(0)}
                        </div>
                        <div className={isRtl ? 'text-right' : 'text-left'}>
                           <div className="text-sm font-black text-on-surface uppercase">{res.displayName}</div>
                           <div className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{res.phone}</div>
                        </div>
                     </div>
                     <button 
                        onClick={() => handleLinkPatient(res.uid)}
                        className="p-3 bg-primary text-white rounded-xl hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/10"
                     >
                        <span className="material-symbols-outlined">add</span>
                     </button>
                  </div>
               ))}
               {globalSearchTerm && searchResults.length === 0 && !searching && (
                  <div className="col-span-full py-10 text-center text-on-surface/20 font-black uppercase text-xs italic">
                     {isRtl ? 'لم يتم العثور على نتائج' : 'No results found'}
                  </div>
               )}
            </div>
          </div>
        </div>
      )}

      {/* Stats Bento Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/10 shadow-sm group hover:border-primary/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-primary/10 rounded-2xl text-primary group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-2xl">groups</span>
            </div>
            <span className="text-[10px] font-black text-secondary uppercase tracking-widest">+12%</span>
          </div>
          <p className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-1">{t('patients.totalPatients') || 'Total Patients'}</p>
          <p className="text-3xl font-black tabular-nums text-on-surface">{mappedPatients.length}</p>
        </div>
        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/10 shadow-sm group hover:border-secondary/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-secondary/10 rounded-2xl text-secondary group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-2xl">person_celebrate</span>
            </div>
            <span className="text-[10px] font-black text-secondary uppercase tracking-widest">New</span>
          </div>
          <p className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-1">{t('patients.newPatients') || 'New this month'}</p>
          <p className="text-3xl font-black tabular-nums text-on-surface">{patientStats.newThisMonth}</p>
        </div>
        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/10 shadow-sm group hover:border-tertiary/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-tertiary/10 rounded-2xl text-tertiary group-hover:scale-110 transition-transform">
              <span className="material-symbols-outlined text-2xl">medical_services</span>
            </div>
          </div>
          <p className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-1">{isRtl ? 'زيارات اليوم' : 'Visits Today'}</p>
          <p className="text-3xl font-black tabular-nums text-on-surface">{patientStats.visitsToday}</p>
        </div>
        <div className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/10 shadow-sm group hover:border-primary/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-surface-container-high rounded-2xl text-on-surface/40">
              <span className="material-symbols-outlined text-2xl">monitoring</span>
            </div>
          </div>
          <p className="text-[10px] font-black text-on-surface/40 uppercase tracking-widest mb-1">{isRtl ? 'متوسط العمر' : 'Avg Age'}</p>
          <p className="text-3xl font-black tabular-nums text-on-surface">{patientStats.avgAge || '—'}</p>
        </div>
      </section>

      {/* Directory Table Area */}
      <div className="bg-surface-container-lowest rounded-[2.5rem] border border-outline-variant/10 shadow-xl overflow-hidden">
        <div className={`p-8 border-b border-outline-variant/5 flex flex-col lg:flex-row justify-between items-center gap-6 ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className="relative w-full lg:w-[400px]">
            <span className={`material-symbols-outlined absolute ${isRtl ? 'right-5' : 'left-5'} top-1/2 -translate-y-1/2 text-on-surface/40`}>search</span>
            <input 
              type="text" 
              placeholder={isRtl ? "البحث بالاسم، الكود، أو رقم الهاتف..." : "Search by name, ID, or phone..."} 
              className={`w-full ${isRtl ? 'pr-14 pl-6' : 'pl-14 pr-6'} py-4 bg-surface-container-low/50 border border-transparent rounded-2xl text-sm font-bold focus:ring-2 focus:ring-primary/20 focus:border-primary/20 transition-all outline-none uppercase tracking-tight`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className={`flex items-center gap-3 ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
            <button className="px-5 py-3 bg-surface-container-low text-[10px] font-black uppercase tracking-widest text-on-surface/60 rounded-xl hover:bg-primary/10 hover:text-primary transition-all border border-outline-variant/5">
              {isRtl ? 'ترتيب هجائي' : 'Sort A-Z'}
            </button>
            <button className="px-5 py-3 bg-primary/10 text-[10px] font-black uppercase tracking-widest text-primary rounded-xl transition-all border border-primary/10">
              {isRtl ? 'الأحدث زيارة' : 'Recent Visits'}
            </button>
            <div className="w-px h-8 bg-outline-variant/20 mx-2"></div>
            <button className="p-3 bg-white border border-outline-variant/10 rounded-xl text-on-surface/40 hover:text-primary transition-all">
              <span className="material-symbols-outlined text-xl">tune</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full ${isRtl ? 'text-right' : 'text-left'}`}>
            <thead>
              <tr className="bg-surface-container-low/30 text-[10px] font-black text-on-surface/30 tracking-widest uppercase">
                <th className="px-8 py-5">{isRtl ? 'المريض' : 'Patient'}</th>
                <th className="px-8 py-5">{isRtl ? 'العمر' : 'Age'}</th>
                <th className="px-8 py-5">{isRtl ? 'رقم الهاتف' : 'Phone'}</th>
                <th className="px-8 py-5">{isRtl ? 'آخر زيارة' : 'Last Visit'}</th>
                <th className={`px-8 py-5 ${isRtl ? 'text-left' : 'text-right'}`}>{isRtl ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-8 py-12 text-center text-on-surface-variant font-bold">
                    جاري تحميل المرضى...
                  </td>
                </tr>
              ) : filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-12 text-center text-on-surface-variant font-bold">
                    لا يوجد مرضى
                  </td>
                </tr>
              ) : (
              pagedPatients.map((patient) => (
                <tr key={patient.uid} className="hover:bg-surface-container-low/20 transition-all group cursor-pointer">
                  <td className="px-8 py-6">
                    <div className={`flex items-center gap-4 ${isRtl ? 'flex-row' : 'flex-row-reverse'}`}>
                      <div className="w-12 h-12 rounded-2xl bg-primary-container/10 flex items-center justify-center font-black text-lg text-primary border border-primary/10 group-hover:scale-110 transition-transform">
                        {patient.initial}
                      </div>
                      <div className={isRtl ? 'text-right' : 'text-left'}>
                        <div className="text-sm font-black text-on-surface uppercase tracking-tight">{patient.name}</div>
                        <div className="text-[10px] text-on-surface/40 font-bold uppercase tracking-widest">{isRtl ? 'كود' : 'ID'}: {patient.uid.substring(0, 8)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="text-xs font-black text-on-surface tabular-nums">{patient.age} {isRtl ? 'سنة' : 'Yrs'}</div>
                    <div className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{patient.gender}</div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="font-mono text-xs font-black text-on-surface tracking-tighter">{patient.phone}</div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="text-xs font-black text-on-surface tabular-nums">{patient.lastVisit}</div>
                    <div className="flex items-center gap-1 mt-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${patient.status === 'active' ? 'bg-secondary' : 'bg-tertiary'}`}></span>
                      <span className={`text-[9px] font-black uppercase tracking-widest ${patient.status === 'active' ? 'text-secondary' : 'text-tertiary'}`}>
                        {patient.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className={`flex items-center gap-3 ${isRtl ? 'justify-start' : 'justify-end'}`}>
                      <button className="p-3 hover:bg-primary/10 hover:text-primary rounded-xl text-on-surface/40 transition-all" title="Edit">
                        <span className="material-symbols-outlined text-xl">edit_square</span>
                      </button>
                      <button className="p-3 bg-surface-container-high rounded-xl text-on-surface/40 transition-all" title="History">
                        <span className="material-symbols-outlined text-xl">history_edu</span>
                      </button>
                      <button className="bg-surface-container-high hover:bg-on-surface hover:text-white px-5 py-2.5 rounded-xl text-[10px] font-black text-on-surface transition-all uppercase tracking-widest">
                        {isRtl ? 'التفاصيل' : 'Details'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer with Pagination */}
        <div className="p-8 bg-surface-container-low/20 border-t border-outline-variant/5">
          <Pagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      </div>

      {/* Add Patient Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title={isRtl ? 'إضافة مريض جديد' : 'Add New Patient'} width="md">
        <div className="space-y-6" dir={isRtl ? 'rtl' : 'ltr'}>
          <Input
            label={isRtl ? 'اسم المريض' : 'Patient Name'}
            placeholder={isRtl ? 'أدخل الاسم الكامل...' : 'Enter full name...'}
            value={newPatient.name}
            onChange={(e) => setNewPatient(prev => ({ ...prev, name: e.target.value }))}
            required
          />
          <Input
            label={isRtl ? 'رقم الهاتف' : 'Phone Number'}
            placeholder={isRtl ? '01xxxxxxxxx' : '01xxxxxxxxx'}
            type="tel"
            value={newPatient.phone}
            onChange={(e) => setNewPatient(prev => ({ ...prev, phone: e.target.value }))}
            required
          />
          <Dropdown
            label={isRtl ? 'الجنس' : 'Gender'}
            options={[
              { value: 'male', label: isRtl ? 'ذكر' : 'Male' },
              { value: 'female', label: isRtl ? 'أنثى' : 'Female' },
            ]}
            value={newPatient.gender}
            onChange={(v) => setNewPatient(prev => ({ ...prev, gender: v as 'male' | 'female' }))}
          />
          <DatePicker
            label={isRtl ? 'تاريخ الميلاد' : 'Date of Birth'}
            value={newPatient.birthDate}
            onChange={(e) => setNewPatient(prev => ({ ...prev, birthDate: e.target.value }))}
          />
          <TextArea
            label={isRtl ? 'ملاحظات' : 'Notes'}
            placeholder={isRtl ? 'ملاحظات إضافية...' : 'Additional notes...'}
            value={newPatient.notes}
            onChange={(e) => setNewPatient(prev => ({ ...prev, notes: e.target.value }))}
            rows={3}
          />
          <div className="flex gap-3 pt-4">
            <button
              onClick={handleAddPatient}
              disabled={addLoading}
              className="flex-1 bg-primary text-white py-3.5 rounded-xl font-black text-sm uppercase tracking-widest hover:shadow-lg hover:shadow-primary/20 active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {addLoading 
                ? (isRtl ? 'جاري الإضافة...' : 'Adding...') 
                : (isRtl ? 'إضافة المريض' : 'Add Patient')}
            </button>
            <button
              onClick={() => setShowAddModal(false)}
              className="px-6 py-3.5 bg-surface-container-low rounded-xl font-black text-sm text-on-surface-variant uppercase tracking-widest hover:bg-surface-container-high transition-all"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
