import { useEffect, useState } from "react";
import { FirebaseAppointmentRepository } from "@/data/repositories/FirebaseAppointmentRepository";
import { FirebaseClinicRepository } from "@/data/repositories/FirebaseClinicRepository";
import type { Appointment } from "@/domain/entities/Appointment";
import type { Clinic } from "@/domain/entities/Clinic";
import { Pagination, usePagination } from "@/components/ui/Pagination";

const appointmentRepo = new FirebaseAppointmentRepository();
const clinicRepo = new FirebaseClinicRepository();

type TabKey = "all" | "pending" | "pending_approval" | "confirmed" | "paid" | "cancelled";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "all",              label: "الكل",           icon: "list" },
  { key: "pending",          label: "بانتظار الدفع",  icon: "schedule" },
  { key: "pending_approval", label: "بانتظار الموافقة", icon: "pending_actions" },
  { key: "confirmed",        label: "مؤكد / مدفوع",   icon: "check_circle" },
  { key: "cancelled",        label: "ملغية / مرفوضة", icon: "cancel" },
];

function statusBadge(status: string) {
  const map: Record<string, string> = {
    pending:          "bg-amber-100 text-amber-700",
    pending_payment:  "bg-amber-100 text-amber-700",
    pending_approval: "bg-blue-100 text-blue-700",
    confirmed:        "bg-green-100 text-green-700",
    in_progress:      "bg-primary/10 text-primary",
    completed:        "bg-surface-container text-on-surface-variant",
    cancelled:        "bg-red-50 text-red-400",
    rejected:         "bg-red-100 text-red-700",
    no_show:          "bg-on-surface/10 text-on-surface/50",
  };
  return map[status] ?? "bg-on-surface/10 text-on-surface";
}

function paymentBadge(status?: string) {
  if (status === "paid")     return "bg-primary/10 text-primary";
  if (status === "refunded") return "bg-blue-100 text-blue-700";
  return "bg-on-surface/10 text-on-surface/50";
}

export default function SuperAdminAppointmentsPage() {
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [selectedClinic, setSelectedClinic] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const clinicList = await clinicRepo.getAll();
        setClinics(clinicList);

        // Fetch appointments per clinic in parallel
        const perClinic = await Promise.all(
          clinicList.map(c => appointmentRepo.getByClinic(c.id))
        );
        setAllAppointments(perClinic.flat());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const clinicMap = Object.fromEntries(clinics.map(c => [c.id, c]));

  const filtered = allAppointments.filter(a => {
    // Clinic filter
    if (selectedClinic !== "all" && a.clinicId !== selectedClinic) return false;

    // Tab filter
    if (activeTab === "pending")          return a.status === "pending" || a.status === "pending_payment";
    if (activeTab === "pending_approval") return a.status === "pending_approval";
    if (activeTab === "confirmed")        return a.status === "confirmed" || a.paymentStatus === "paid";
    if (activeTab === "cancelled")        return a.status === "cancelled" || a.status === "rejected";

    // Search
    if (search) {
      const s = search.toLowerCase();
      return (
        a.patientName?.toLowerCase().includes(s) ||
        a.doctorName?.toLowerCase().includes(s) ||
        a.id?.toLowerCase().includes(s)
      );
    }
    return true;
  }).filter(a => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      a.patientName?.toLowerCase().includes(s) ||
      a.doctorName?.toLowerCase().includes(s) ||
      a.id?.toLowerCase().includes(s)
    );
  });

  const {
    currentPage,
    pageSize,
    paginatedItems: pagedFiltered,
    totalItems,
    onPageChange,
    onPageSizeChange,
  } = usePagination(filtered, 15);

  // Count per tab
  const counts: Record<string, number> = {
    all:              allAppointments.length,
    pending:          allAppointments.filter(a => a.status === "pending" || a.status === "pending_payment").length,
    pending_approval: allAppointments.filter(a => a.status === "pending_approval").length,
    confirmed:        allAppointments.filter(a => a.status === "confirmed" || a.paymentStatus === "paid").length,
    cancelled:        allAppointments.filter(a => a.status === "cancelled" || a.status === "rejected").length,
  };

  return (
    <div className="space-y-8 animate-fade-in-up" dir="rtl">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-1">جميع المواعيد</h1>
          <p className="text-on-surface-variant text-sm">عرض شامل لمواعيد جميع العيادات</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Clinic filter */}
          <select
            value={selectedClinic}
            onChange={e => setSelectedClinic(e.target.value)}
            className="px-4 py-2.5 bg-surface-container-low border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none"
          >
            <option value="all">جميع العيادات</option>
            {clinics.map(c => <option key={c.id} value={c.id}>{c.nameAr || c.name}</option>)}
          </select>
          {/* Search */}
          <div className="relative">
            <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface/30 text-lg">search</span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="بحث باسم المريض أو الطبيب..."
              className="pr-10 pl-4 py-2.5 bg-surface-container-low border-none rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20 w-52"
            />
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? "bg-primary text-white shadow-lg shadow-primary/20"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
            }`}
          >
            <span className="material-symbols-outlined text-base">{tab.icon}</span>
            {tab.label}
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === tab.key ? "bg-white/20 text-white" : "bg-on-surface/10"}`}>
              {counts[tab.key] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-surface-container-lowest rounded-3xl editorial-shadow overflow-hidden border border-outline-variant/10">
        {loading ? (
          <div className="p-20 flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-on-surface-variant text-sm font-medium">جاري التحميل...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center">
            <span className="material-symbols-outlined text-5xl text-on-surface/10 block mb-4">calendar_today</span>
            <p className="text-on-surface-variant font-bold">لا توجد مواعيد في هذا التصنيف</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="bg-surface-container-low text-[10px] font-black text-on-surface-variant tracking-wider uppercase">
                  <th className="px-5 py-4">المريض</th>
                  <th className="px-5 py-4">الطبيب</th>
                  <th className="px-5 py-4">العيادة</th>
                  <th className="px-5 py-4">التاريخ</th>
                  <th className="px-5 py-4">الحالة</th>
                  <th className="px-5 py-4">الدفع</th>
                  <th className="px-5 py-4">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/5">
                {pagedFiltered.map(a => {
                  const clinic = clinicMap[a.clinicId];
                  const date = a.date instanceof Date ? a.date : a.date ? new Date(a.date) : null;
                  return (
                    <tr key={a.id} className="hover:bg-surface-container-low/30 transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-bold text-on-surface">{a.patientName}</p>
                        <p className="text-[10px] text-on-surface/40">{(a as any).patientEmail}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-on-surface">{a.doctorName}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-on-surface">{clinic?.nameAr || clinic?.name || a.clinicId}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-on-surface-variant font-medium whitespace-nowrap">
                        {date ? date.toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                        <br />
                        <span className="text-[10px]">{date ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest ${statusBadge(a.status)}`}>
                          {a.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest ${paymentBadge(a.paymentStatus)}`}>
                          {a.paymentStatus || "unpaid"}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-black text-on-surface">
                        {a.amount ? `${a.amount.toLocaleString()} EGP` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="px-6 py-5 border-t border-outline-variant/5">
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
              pageSizeOptions={[15, 30, 50]}
            />
          </div>
        )}
      </div>
    </div>
  );
}
