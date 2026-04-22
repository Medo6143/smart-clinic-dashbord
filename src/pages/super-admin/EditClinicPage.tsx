import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import { FirebaseUserRepository } from "@/data/repositories/FirebaseUserRepository";
import type { Clinic } from "@/domain/entities/Clinic";
import type { User } from "@/domain/entities/User";

type StaffRole = "doctor" | "admin";

interface SelectedStaff extends User {
  assignedRole: StaffRole;
}

const clinicRepo = new FirebaseClinicRepository();
const userRepo = new FirebaseUserRepository();

const days = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export default function EditClinicPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    name: "", nameAr: "", address: "", phone: "", email: "",
    logoUrl: "", whatsappNumber: "", consultationFee: "0",
  });

  const [workingHours, setWorkingHours] = useState<Record<string, { open: string; close: string; active: boolean }>>(
    days.reduce((acc, day) => ({ ...acc, [day]: { open: "09:00", close: "17:00", active: true } }), {} as Record<string, { open: string; close: string; active: boolean }>)
  );

  // Admin state
  const [clinicAdmin, setClinicAdmin] = useState<User | null>(null);
  const [adminSearchTerm, setAdminSearchTerm] = useState("");
  const [adminResults, setAdminResults] = useState<User[]>([]);
  const [adminSearching, setAdminSearching] = useState(false);

  // Staff state
  const [selectedStaff, setSelectedStaff] = useState<SelectedStaff[]>([]);
  const [staffSearchTerm, setStaffSearchTerm] = useState("");
  const [staffResults, setStaffResults] = useState<User[]>([]);
  const [staffSearching, setStaffSearching] = useState(false);

  // Load clinic
  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const c = await clinicRepo.getById(id);
        if (!c) { navigate("/super-admin/clinics"); return; }
        setClinic(c);
        setFormData({
          name: c.name ?? "",
          nameAr: c.nameAr ?? "",
          address: c.address ?? "",
          phone: c.phone ?? "",
          email: c.email ?? "",
          logoUrl: c.logoUrl ?? "",
          whatsappNumber: c.whatsappNumber ?? "",
          consultationFee: String(c.settings?.consultationFee ?? 0),
        });

        // Rebuild working hours from saved data
        const savedHours: Record<string, { open: string; close: string; active: boolean }> = {};
        days.forEach(day => {
          const h = c.settings?.workingHours?.[day];
          savedHours[day] = h ? { open: h.open, close: h.close, active: true } : { open: "09:00", close: "17:00", active: false };
        });
        setWorkingHours(savedHours);

        // Load clinic admin
        if (c.adminId) {
          const admin = await userRepo.getById(c.adminId);
          if (admin) setClinicAdmin(admin);
        }

        // Load staff (doctors + other staff)
        const allIds = [...(c.doctorIds ?? []), ...(c.staffIds ?? [])];
        if (allIds.length > 0) {
          const users = await Promise.all(allIds.map(uid => userRepo.getById(uid)));
          const staffList: SelectedStaff[] = users
            .filter((u): u is User => u !== null)
            .map(u => ({
              ...u,
              assignedRole: (c.doctorIds ?? []).includes(u.uid) ? "doctor" : "admin",
            }));
          setSelectedStaff(staffList);
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load clinic data");
      } finally {
        setPageLoading(false);
      }
    })();
  }, [id, navigate]);

  const handleAdminSearch = useCallback(async () => {
    if (!adminSearchTerm.trim()) return;
    setAdminSearching(true);
    try {
      const all = await userRepo.getAll();
      const term = adminSearchTerm.toLowerCase();
      setAdminResults(all.filter(u =>
        u.uid !== clinicAdmin?.uid &&
        (u.displayName?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term))
      ).slice(0, 8));
    } finally { setAdminSearching(false); }
  }, [adminSearchTerm, clinicAdmin]);

  const handleStaffSearch = useCallback(async () => {
    if (!staffSearchTerm.trim()) return;
    setStaffSearching(true);
    try {
      const all = await userRepo.getAll();
      const term = staffSearchTerm.toLowerCase();
      setStaffResults(all.filter(u =>
        !selectedStaff.find(s => s.uid === u.uid) &&
        u.uid !== clinicAdmin?.uid &&
        (u.displayName?.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term))
      ).slice(0, 8));
    } finally { setStaffSearching(false); }
  }, [staffSearchTerm, selectedStaff, clinicAdmin]);

  const addStaff = (user: User, role: StaffRole) => {
    setSelectedStaff(prev => [...prev, { ...user, assignedRole: role }]);
    setStaffResults(prev => prev.filter(r => r.uid !== user.uid));
  };
  const removeStaff = (uid: string) => setSelectedStaff(prev => prev.filter(s => s.uid !== uid));
  const updateStaffRole = (uid: string, role: StaffRole) =>
    setSelectedStaff(prev => prev.map(s => s.uid === uid ? { ...s, assignedRole: role } : s));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      const builtHours = Object.keys(workingHours).reduce((acc: Record<string, { open: string; close: string } | null>, day) => {
        acc[day] = workingHours[day].active ? { open: workingHours[day].open, close: workingHours[day].close } : null;
        return acc;
      }, {});

      await clinicRepo.update(id, {
        name: formData.name,
        nameAr: formData.nameAr,
        address: formData.address,
        addressAr: formData.address,
        phone: formData.phone,
        email: formData.email || undefined,
        whatsappNumber: formData.whatsappNumber || formData.phone,
        logoUrl: formData.logoUrl || null,
        adminId: clinicAdmin?.uid ?? null,
        doctorIds: selectedStaff.filter(s => s.assignedRole === "doctor").map(s => s.uid),
        staffIds: selectedStaff.filter(s => s.assignedRole === "admin").map(s => s.uid),
        settings: {
          ...(clinic?.settings ?? {}),
          workingHours: builtHours,
          consultationFee: parseFloat(formData.consultationFee) || 0,
          slotDurationMinutes: clinic?.settings?.slotDurationMinutes ?? 30,
          allowOnlineBooking: clinic?.settings?.allowOnlineBooking ?? true,
          allowOnlineConsultation: clinic?.settings?.allowOnlineConsultation ?? false,
          currency: clinic?.settings?.currency ?? "EGP",
        },
      });

      // Update admin user document
      if (clinicAdmin) {
        await userRepo.update(clinicAdmin.uid, { role: "admin", clinicId: id });
      }
      // Update staff documents
      await Promise.all(
        selectedStaff.map(s => userRepo.update(s.uid, { role: s.assignedRole, clinicId: id }))
      );

      setSuccess(true);
      setTimeout(() => navigate("/super-admin/clinics"), 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  if (pageLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in-up pb-20" dir="rtl">
      <section className="flex justify-between items-center">
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-1">تعديل العيادة</h1>
          <p className="text-on-surface-variant text-sm">{clinic?.nameAr || clinic?.name}</p>
        </div>
        <button onClick={() => navigate(-1)} className="p-3 bg-surface-container hover:bg-surface-container-high rounded-2xl text-on-surface-variant transition-all">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
      </section>

      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm">
          <span className="material-symbols-outlined text-red-500">error</span>
          <span className="font-bold">{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-2xl text-green-700 text-sm">
          <span className="material-symbols-outlined text-green-500">check_circle</span>
          <span className="font-bold">تم حفظ التغييرات بنجاح</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ── Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-2 bg-surface-container-lowest p-8 rounded-3xl editorial-shadow border border-outline-variant/10 space-y-8">

          {/* Basic Info */}
          <div>
            <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-4">بيانات العيادة</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">اسم العيادة (عربي)</label>
                <input required className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none" value={formData.nameAr} onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })} />
              </div>
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">Clinic Name (English)</label>
                <input required dir="ltr" className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">العنوان</label>
                <input required className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
              </div>
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">رقم الهاتف</label>
                <input required dir="ltr" className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none text-right" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
              </div>
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">البريد الإلكتروني</label>
                <input dir="ltr" type="email" className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none text-right" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
              </div>
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">رسوم الكشف (EGP)</label>
                <input dir="ltr" type="number" min="0" className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none text-right" value={formData.consultationFee} onChange={(e) => setFormData({ ...formData, consultationFee: e.target.value })} />
              </div>
              <div>
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block mb-1 px-1">رقم الواتساب</label>
                <input dir="ltr" className="w-full px-4 py-3 bg-surface-container-low border-none rounded-xl text-sm focus:ring-2 focus:ring-primary/20 outline-none text-right" value={formData.whatsappNumber} onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Working Hours */}
          <div>
            <p className="text-xs font-black text-on-surface-variant uppercase tracking-widest mb-4">ساعات العمل</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {days.map(day => (
                <div key={day} className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl border border-outline-variant/10">
                  <input type="checkbox" checked={workingHours[day].active} onChange={(e) => setWorkingHours({ ...workingHours, [day]: { ...workingHours[day], active: e.target.checked } })} className="w-4 h-4 accent-primary" />
                  <span className="text-xs font-bold w-20 text-on-surface">{day}</span>
                  <div className="flex gap-1 flex-1 items-center">
                    <input type="time" disabled={!workingHours[day].active} className="bg-transparent border-none text-[11px] p-0 focus:ring-0 disabled:opacity-30 flex-1" value={workingHours[day].open} onChange={(e) => setWorkingHours({ ...workingHours, [day]: { ...workingHours[day], open: e.target.value } })} />
                    <span className="text-[10px] text-on-surface-variant">–</span>
                    <input type="time" disabled={!workingHours[day].active} className="bg-transparent border-none text-[11px] p-0 focus:ring-0 disabled:opacity-30 flex-1" value={workingHours[day].close} onChange={(e) => setWorkingHours({ ...workingHours, [day]: { ...workingHours[day], close: e.target.value } })} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-outline-variant/10">
            <button type="submit" disabled={saving} className="w-full bg-primary text-white py-4 rounded-2xl font-black text-sm hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-3 editorial-shadow">
              {saving ? <div className="w-5 h-5 border-2 border-white/20 border-t-white animate-spin rounded-full" /> : <span className="material-symbols-outlined">save</span>}
              حفظ التغييرات
            </button>
          </div>
        </form>

        {/* ── Sidebar */}
        <div className="space-y-6">

          {/* Clinic Admin */}
          <div className="bg-surface-container-lowest p-6 rounded-3xl editorial-shadow border border-outline-variant/10">
            <h3 className="font-headline font-black text-base text-on-surface uppercase tracking-tight mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">manage_accounts</span>
              مدير العيادة
            </h3>
            {clinicAdmin ? (
              <div className="flex items-center gap-3 p-3 bg-primary/5 rounded-xl border border-primary/20">
                <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white font-black text-sm shrink-0">{clinicAdmin.displayName?.charAt(0) ?? "A"}</div>
                <div className="flex-1 min-w-0 text-right">
                  <p className="text-xs font-black text-on-surface truncate">{clinicAdmin.displayName}</p>
                  <p className="text-[10px] text-on-surface/40 truncate">{clinicAdmin.email}</p>
                </div>
                <button type="button" onClick={() => setClinicAdmin(null)} className="p-1 text-on-surface/30 hover:text-error transition-colors">
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2 mb-3">
                  <input type="text" className="flex-1 px-3 py-2.5 bg-surface-container-low border-none rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20" placeholder="ابحث بالاسم أو الإيميل..." value={adminSearchTerm} onChange={(e) => setAdminSearchTerm(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleAdminSearch()} />
                  <button type="button" onClick={handleAdminSearch} disabled={adminSearching} className="p-2.5 bg-primary/10 text-primary rounded-xl hover:bg-primary hover:text-white transition-all">
                    <span className="material-symbols-outlined text-sm">{adminSearching ? "sync" : "search"}</span>
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {adminResults.map(u => (
                    <div key={u.uid} className="flex items-center justify-between p-2.5 bg-surface-container-low/50 rounded-xl hover:bg-white transition-colors">
                      <div className="text-right min-w-0 flex-1">
                        <p className="text-[11px] font-black text-on-surface truncate">{u.displayName}</p>
                        <p className="text-[9px] text-on-surface/40 truncate">{u.email}</p>
                      </div>
                      <button type="button" onClick={() => { setClinicAdmin(u); setAdminResults([]); setAdminSearchTerm(""); }} className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-all shrink-0">
                        <span className="material-symbols-outlined text-sm">person_add</span>
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Staff */}
          <div className="bg-surface-container-lowest p-6 rounded-3xl editorial-shadow border border-outline-variant/10">
            <h3 className="font-headline font-black text-base text-on-surface uppercase tracking-tight mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">person_search</span>
              الطاقم الطبي والإداري
            </h3>
            <div className="flex gap-2 mb-3">
              <input type="text" className="flex-1 px-3 py-2.5 bg-surface-container-low border-none rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20" placeholder="ابحث بالاسم أو الإيميل..." value={staffSearchTerm} onChange={(e) => setStaffSearchTerm(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleStaffSearch()} />
              <button type="button" onClick={handleStaffSearch} disabled={staffSearching} className="p-2.5 bg-primary/10 text-primary rounded-xl hover:bg-primary hover:text-white transition-all">
                <span className="material-symbols-outlined text-sm">{staffSearching ? "sync" : "search"}</span>
              </button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto mb-3">
              {staffResults.map(u => (
                <div key={u.uid} className="flex items-center gap-2 p-2.5 bg-surface-container-low/50 rounded-xl hover:bg-white transition-colors">
                  <div className="flex-1 min-w-0 text-right">
                    <p className="text-[11px] font-black text-on-surface truncate">{u.displayName}</p>
                    <p className="text-[9px] text-on-surface/40 truncate">{u.email}</p>
                  </div>
                  <button type="button" onClick={() => addStaff(u, "doctor")} className="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 text-[9px] font-black hover:bg-blue-600 hover:text-white transition-all">طبيب</button>
                  <button type="button" onClick={() => addStaff(u, "admin")} className="px-2 py-1 rounded-lg bg-orange-100 text-orange-700 text-[9px] font-black hover:bg-orange-500 hover:text-white transition-all">مدير</button>
                </div>
              ))}
            </div>

            {selectedStaff.length > 0 ? (
              <div className="space-y-2 border-t border-outline-variant/10 pt-3">
                <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">الطاقم الحالي ({selectedStaff.length})</p>
                {selectedStaff.map(s => (
                  <div key={s.uid} className="flex items-center gap-2 p-2.5 bg-primary/5 rounded-xl border border-primary/10">
                    <div className="flex-1 min-w-0 text-right">
                      <p className="text-[11px] font-black text-on-surface truncate">{s.displayName}</p>
                    </div>
                    <select value={s.assignedRole} onChange={(e) => updateStaffRole(s.uid, e.target.value as StaffRole)} className="text-[10px] font-black bg-white border border-outline-variant/20 rounded-lg px-2 py-1 focus:ring-1 focus:ring-primary/20 outline-none">
                      <option value="doctor">طبيب</option>
                      <option value="admin">مدير</option>
                    </select>
                    <button type="button" onClick={() => removeStaff(s.uid)} className="p-1 text-on-surface/20 hover:text-error transition-colors">
                      <span className="material-symbols-outlined text-sm">close</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-[10px] font-bold text-primary/30 uppercase italic py-2">لا يوجد طاقم مضاف</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
