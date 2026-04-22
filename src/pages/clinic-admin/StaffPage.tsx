import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import type { User } from "@/domain/entities/User";

const userRepo = new FirebaseUserRepository();
const clinicRepo = new FirebaseClinicRepository();

export default function StaffPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId } = useAuth();

  const [currentStaff, setCurrentStaff] = useState<User[]>([]);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  
  // Shift Management State
  const [selectedDoctorForShifts, setSelectedDoctorForShifts] = useState<User | null>(null);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);

  useEffect(() => {
    if (clinicId) {
      loadStaff();
    }
  }, [clinicId]);

  const loadStaff = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const staff = await clinicRepo.getDoctors(clinicId);
      setCurrentStaff(staff);
    } catch (error) {
      console.error("Error loading staff:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const results = await userRepo.searchDoctors(searchTerm);
      // Filter out those already in currentStaff
      const filteredResults = results.filter(
        res => !currentStaff.some(staff => staff.uid === res.uid)
      );
      setSearchResults(filteredResults);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setSearching(false);
    }
  };

  const handleAddDoctor = async (doctorId: string) => {
    if (!clinicId) return;
    try {
      await clinicRepo.addDoctor(clinicId, doctorId);
      setMessage({ 
        text: isRtl ? "تمت إضافة الطبيب بنجاح" : "Doctor added successfully", 
        type: 'success' 
      });
      setSearchTerm("");
      setSearchResults([]);
      loadStaff();
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ 
        text: isRtl ? "فشل في إضافة الطبيب" : "Failed to add doctor", 
        type: 'error' 
      });
    }
  };

  const handleRemoveDoctor = async (doctorId: string) => {
    if (!clinicId) return;
    if (!confirm(isRtl ? "هل أنت متأكد من إزالة هذا الطبيب؟" : "Are you sure you want to remove this doctor?")) return;
    
    try {
      await clinicRepo.removeDoctor(clinicId, doctorId);
      setMessage({ 
        text: isRtl ? "تمت إزالة الطبيب" : "Doctor removed", 
        type: 'success' 
      });
      loadStaff();
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ 
        text: isRtl ? "فشل في الإزالة" : "Failed to remove", 
        type: 'error' 
      });
    }
  };

  const handleUpdateShifts = async (doctorId: string, shifts: any[]) => {
    try {
      await userRepo.update(doctorId, { shifts } as any);
      setMessage({ 
        text: isRtl ? "تم تحديث المواعيد بنجاح" : "Shifts updated successfully", 
        type: 'success' 
      });
      loadStaff();
      setIsShiftModalOpen(false);
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ 
        text: isRtl ? "فشل في تحديث المواعيد" : "Failed to update shifts", 
        type: 'error' 
      });
    }
  };

  return (
    <div className="space-y-10 animate-fade-in-up">
      <header className={`${isRtl ? 'text-right' : 'text-left'}`}>
        <h2 className="text-3xl font-black text-on-surface tracking-tight mb-2 uppercase">
          {isRtl ? "إدارة الكادر الطبي" : "Medical Staff Management"}
        </h2>
        <p className="text-on-surface/60 font-medium italic">
          {isRtl ? "إدارة الأطباء والمتخصصين المرتبطين بعيادتك" : "Manage doctors and specialists linked to your clinic"}
        </p>
      </header>

      {message && (
        <div className={`p-4 rounded-xl font-bold flex items-center gap-3 animate-bounce shadow-lg ${
          message.type === 'success' ? 'bg-secondary/10 text-secondary' : 'bg-error/10 text-error'
        }`}>
          <span className="material-symbols-outlined">{message.type === 'success' ? 'check_circle' : 'error'}</span>
          <span className="text-xs uppercase tracking-widest">{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Current Staff List */}
        <section className="lg:col-span-12 xl:col-span-12 space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Doctor Add Card / Search trigger inside list or sidebar */}
              <div 
                className="bg-surface-container-low/20 rounded-3xl border-2 border-dashed border-outline-variant/10 p-8 flex flex-col items-center justify-center text-center group cursor-pointer hover:border-primary/20 transition-all min-h-[160px]"
                onClick={() => {
                   // Scroll to search or open modal (simplifying to scroll for now)
                   document.getElementById('doctor-search-input')?.focus();
                }}
              >
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                     <span className="material-symbols-outlined text-3xl">add</span>
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-on-surface/60">{isRtl ? "ربط طبيب جديد" : "Connect Doctor"}</p>
              </div>

              {loading ? (
                Array(2).fill(0).map((_, i) => (
                  <div key={i} className="h-[160px] bg-surface-container-low animate-pulse rounded-3xl"></div>
                ))
              ) : (
                currentStaff.map(staff => (
                  <div key={staff.uid} className="bg-surface-container-lowest p-8 rounded-3xl editorial-shadow border border-outline-variant/10 group hover:translate-y-[-4px] transition-all flex flex-col justify-between">
                    <div className={`flex items-start justify-between ${isRtl ? 'flex-row-reverse' : 'flex-row'}`}>
                       <div className="w-14 h-14 rounded-2xl bg-primary-container/10 flex items-center justify-center font-black text-xl text-primary uppercase">
                          {staff.displayName?.charAt(0)}
                       </div>
                       <button 
                        onClick={() => handleRemoveDoctor(staff.uid)}
                        className="p-2 text-on-surface/10 hover:text-error transition-colors"
                       >
                        <span className="material-symbols-outlined text-xl">delete_forever</span>
                       </button>
                    </div>
                    <div className={`mt-6 ${isRtl ? 'text-right' : 'text-left'}`}>
                      <h4 className="font-black text-on-surface text-lg uppercase tracking-tight">د. {staff.displayName}</h4>
                      <div className="flex items-center gap-2 mt-1 mb-4">
                         <span className="material-symbols-outlined text-sm text-on-surface/40">call</span>
                         <span className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{staff.phone}</span>
                      </div>
                      <div className="flex gap-2">
                         <span className="px-3 py-1 bg-secondary/10 text-secondary text-[8px] font-black rounded-lg uppercase tracking-widest">
                           {isRtl ? "نشط" : "Active"}
                         </span>
                         <span className="px-3 py-1 bg-tertiary/10 text-tertiary text-[8px] font-black rounded-lg uppercase tracking-widest">
                           {isRtl ? "استشاري" : "Consultant"}
                         </span>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => {
                        setSelectedDoctorForShifts(staff);
                        setIsShiftModalOpen(true);
                      }}
                      className="mt-6 w-full py-3 bg-surface-container-high border border-outline-variant/10 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined text-sm">schedule</span>
                      {isRtl ? "مواعيد العمل" : "Manage Shifts"}
                    </button>
                  </div>
                ))
              )}
           </div>
        </section>

        {/* Discovery / Search Results */}
        <section className="lg:col-span-12 xl:col-span-12 border-t border-outline-variant/10 pt-10">
           <div className={`flex flex-col md:flex-row justify-between items-end gap-6 mb-8 ${isRtl ? 'text-right' : 'text-left'}`}>
              <div>
                 <h3 className="text-xl font-black text-on-surface uppercase tracking-tight">{isRtl ? "اكتشاف الأطباء" : "Discover Doctors"}</h3>
                 <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{isRtl ? "ابحث عن أطباء مسجلين لإضافتهم إلى الكادر" : "Search for registered doctors to add to the team"}</p>
              </div>
              <div className="relative w-full max-w-md">
                 <input 
                    id="doctor-search-input"
                    type="text" 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder={isRtl ? "الاسم أو الهاتف..." : "Name or phone..."}
                    className="w-full pl-6 pr-14 py-4 bg-white border border-outline-variant/10 rounded-2xl focus:ring-2 focus:ring-primary/20 text-xs font-bold uppercase transition-all editorial-shadow"
                 />
                 <button 
                    onClick={handleSearch}
                    disabled={searching}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-on-background text-white rounded-xl flex items-center justify-center hover:bg-primary transition-all"
                 >
                   <span className="material-symbols-outlined text-xl">{searching ? 'sync' : 'search'}</span>
                 </button>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {searchResults.map(res => (
                <div key={res.uid} className={`p-6 bg-surface-container-low/40 rounded-3xl border border-outline-variant/5 flex flex-col items-center text-center group hover:bg-white transition-all editorial-shadow`}>
                   <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center font-bold text-lg text-on-surface/40 mb-4 group-hover:bg-primary group-hover:text-white transition-all">
                      {res.displayName?.charAt(0)}
                   </div>
                   <div className="mb-6">
                      <div className="text-sm font-black text-on-surface uppercase tracking-tight">{res.displayName}</div>
                      <div className="text-[9px] text-on-surface/40 font-bold uppercase mt-1">{res.phone}</div>
                   </div>
                   <button 
                      onClick={() => handleAddDoctor(res.uid)}
                      className="w-full bg-primary text-white text-[9px] font-black py-3 rounded-xl uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/10"
                   >
                    {isRtl ? "ربط بالعيادة" : "Connect Clinic"}
                   </button>
                </div>
              ))}
              {searchTerm && searchResults.length === 0 && !searching && (
                <div className="col-span-full py-12 text-center text-on-surface/20 uppercase font-black text-xs italic tracking-widest">
                  {isRtl ? "لم يتم العثور على أطباء متاحين" : "No available doctors found"}
                </div>
              )}
           </div>
        </section>
      </div>

      {isShiftModalOpen && selectedDoctorForShifts && (
        <ShiftModal 
          doctor={selectedDoctorForShifts}
          isRtl={isRtl}
          onClose={() => setIsShiftModalOpen(false)}
          onSave={(shifts) => handleUpdateShifts(selectedDoctorForShifts.uid, shifts)}
        />
      )}
    </div>
  );
}

// Sub-component for Shift Management
function ShiftModal({ doctor, isRtl, onClose, onSave }: { 
  doctor: User, 
  isRtl: boolean, 
  onClose: () => void, 
  onSave: (shifts: any[]) => void 
}) {
  const DAYS = [
    { id: 'monday', label: isRtl ? 'الإثنين' : 'Monday' },
    { id: 'tuesday', label: isRtl ? 'الثلاثاء' : 'Tuesday' },
    { id: 'wednesday', label: isRtl ? 'الأربعاء' : 'Wednesday' },
    { id: 'thursday', label: isRtl ? 'الخميس' : 'Thursday' },
    { id: 'friday', label: isRtl ? 'الجمعة' : 'Friday' },
    { id: 'saturday', label: isRtl ? 'السبت' : 'Saturday' },
    { id: 'sunday', label: isRtl ? 'الأحد' : 'Sunday' },
  ];

  const [shifts, setShifts] = useState<{ day: string; start: string; end: string; isOpen: boolean }[]>(
    doctor.shifts || DAYS.map(d => ({ day: d.id, start: '09:00', end: '17:00', isOpen: false }))
  );

  const toggleDay = (dayId: string) => {
    setShifts(prev => prev.map(s => s.day === dayId ? { ...s, isOpen: !s.isOpen } : s));
  };

  const updateTime = (dayId: string, field: 'start' | 'end', value: string) => {
    setShifts(prev => prev.map(s => s.day === dayId ? { ...s, [field]: value } : s));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-surface rounded-[40px] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col editorial-shadow border border-outline-variant/10">
        <header className="px-10 py-8 border-b border-outline-variant/10 flex justify-between items-center bg-surface-container-lowest">
          <div>
            <h3 className="text-2xl font-black text-on-surface uppercase tracking-tight">
              {isRtl ? "مواعيد عمل الطبيب" : "Doctor Shifts"}
            </h3>
            <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest mt-1">
              {doctor.displayName}
            </p>
          </div>
          <button onClick={onClose} className="w-12 h-12 rounded-full hover:bg-surface-container-high transition-all flex items-center justify-center">
            <span className="material-symbols-outlined text-2xl">close</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-10 space-y-4">
          {DAYS.map((day) => {
            const shift = shifts.find(s => s.day === day.id) || { day: day.id, start: '09:00', end: '17:00', isOpen: false };
            return (
              <div 
                key={day.id} 
                className={`flex items-center justify-between p-6 rounded-3xl border transition-all ${
                  shift.isOpen ? 'bg-primary/5 border-primary/20' : 'bg-surface-container-lowest border-outline-variant/5'
                }`}
              >
                <div className="flex items-center gap-6">
                  <button 
                    onClick={() => toggleDay(day.id)}
                    className={`w-14 h-8 rounded-full transition-all relative ${shift.isOpen ? 'bg-primary' : 'bg-outline-variant/30'}`}
                  >
                    <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${isRtl ? (shift.isOpen ? 'left-1' : 'right-1') : (shift.isOpen ? 'right-1' : 'left-1')}`}></div>
                  </button>
                  <span className={`font-black text-sm uppercase tracking-tight ${shift.isOpen ? 'text-primary' : 'text-on-surface/40'}`}>
                    {day.label}
                  </span>
                </div>

                <div className={`flex items-center gap-3 transition-opacity ${shift.isOpen ? 'opacity-100' : 'opacity-20 pointer-events-none'}`}>
                  <input 
                    type="time" 
                    value={shift.start}
                    onChange={(e) => updateTime(day.id, 'start', e.target.value)}
                    className="bg-white border border-outline-variant/10 px-4 py-2 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <span className="text-[10px] font-black text-on-surface/20 uppercase tracking-widest">
                    {isRtl ? "إلى" : "To"}
                  </span>
                  <input 
                    type="time" 
                    value={shift.end}
                    onChange={(e) => updateTime(day.id, 'end', e.target.value)}
                    className="bg-white border border-outline-variant/10 px-4 py-2 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <footer className="px-10 py-8 border-t border-outline-variant/10 bg-surface-container-lowest flex justify-end gap-4">
          <button 
            onClick={onClose}
            className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-on-surface/40 hover:text-on-surface transition-all"
          >
            {isRtl ? "إلغاء" : "Cancel"}
          </button>
          <button 
            onClick={() => onSave(shifts)}
            className="px-10 py-4 bg-on-background text-white text-[10px] font-black uppercase tracking-widest rounded-2xl hover:bg-primary transition-all shadow-xl shadow-primary/10"
          >
            {isRtl ? "حفظ التغييرات" : "Save Changes"}
          </button>
        </footer>
      </div>
    </div>
  );
}
