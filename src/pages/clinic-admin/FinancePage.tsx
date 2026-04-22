import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/providers/AuthProvider";
import { useFinance, type FinanceTransaction } from "@/hooks/useFinance";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import {
  IoWalletOutline,
  IoTrendingUpOutline,
  IoTrendingDownOutline,
  IoStatsChartOutline,
  IoAddOutline,
  IoPrintOutline,
  IoChevronForwardOutline,
  IoCalendarOutline,
  IoPeopleOutline,
  IoFilterOutline,
  IoReceiptOutline,
} from "react-icons/io5";

export default function FinancePage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId } = useAuth();
  const {
    transactions,
    loading,
    addTransaction,
    monthlySummary,
    incomeTotal,
    expenseTotal,
    netTotal,
    patientsTotal,
  } = useFinance(clinicId);
  const { toast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMonthDetail, setSelectedMonthDetail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    patientName: "",
    amount: "",
    type: "cash" as FinanceTransaction["type"],
    category: "consultation" as FinanceTransaction["category"],
    nature: "income" as FinanceTransaction["nature"],
    description: "",
  });

  const cashTotal = transactions.filter((t) => t.type === "cash").reduce((sum, t) => sum + t.amount, 0);

  const monthDetails = useMemo(() => {
    if (!selectedMonthDetail) return [];
    return transactions.filter((t) => (t.date?.slice(0, 7) || "") === selectedMonthDetail);
  }, [selectedMonthDetail, transactions]);

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId || !formData.amount) return;

    setSubmitting(true);
    try {
      await addTransaction({
        clinicId,
        patientName: formData.patientName || (isRtl ? "مصدر خارجي" : "External Source"),
        amount: Number(formData.amount),
        type: formData.type,
        category: formData.category,
        nature: formData.nature,
        description: formData.description,
        date: new Date().toISOString().split("T")[0],
      });
      setIsModalOpen(false);
      setFormData({
        patientName: "",
        amount: "",
        type: "cash",
        category: "consultation",
        nature: "income",
        description: "",
      });
      toast(isRtl ? "تم تسجيل المعاملة بنجاح" : "Transaction registered successfully", "success");
    } catch (err: any) {
      console.error(err);
      toast(isRtl ? "حدث خطأ" : "Error occurred", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center h-full flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary/20 border-t-primary animate-spin rounded-full mx-auto mb-4"></div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface/40">
          {isRtl ? "جاري مزامنة السجلات المالية..." : "Synchronizing Financial Data..."}
        </p>
      </div>
    );
  }

  return (
    <div className={`p-8 space-y-10 animate-fade-in ${isRtl ? "text-right" : "text-left"}`} dir={isRtl ? "rtl" : "ltr"}>
      {/* ── Header Section ── */}
      <section className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-6xl font-black font-headline text-on-surface tracking-tighter leading-none mb-4 uppercase">
            {isRtl ? "المركز المالي" : "Financial Center"}
          </h1>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(var(--primary-rgb),0.5)]" />
            <p className="text-[10px] text-on-surface-variant font-black uppercase tracking-[0.3em] opacity-40">
              {isRtl ? "الإدارة المالية الموحدة" : "Unified Financial Management"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => window.print()}
            className="w-16 h-16 flex items-center justify-center rounded-3xl bg-white border border-outline-variant/10 text-on-surface hover:bg-on-surface hover:text-white transition-all shadow-xl shadow-black/5 active:scale-90"
          >
            <IoPrintOutline className="text-2xl" />
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="h-16 px-10 bg-primary text-white rounded-[24px] font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-1 active:scale-95 transition-all flex items-center gap-4"
          >
            <IoAddOutline className="text-2xl" />
            {isRtl ? "تسجيل معاملة" : "New Transaction"}
          </button>
        </div>
      </section>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-10 rounded-[40px] border border-outline-variant/5 editorial-shadow flex flex-col justify-between group hover:bg-primary transition-all duration-500">
          <div className="flex justify-between items-start mb-10">
            <div className="p-4 bg-primary/5 rounded-[20px] text-primary group-hover:bg-white group-hover:text-primary transition-colors">
              <IoTrendingUpOutline className="text-3xl" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-30 group-hover:text-white group-hover:opacity-100">
              {isRtl ? "النمو" : "Growth"}
            </span>
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface/40 group-hover:text-white/60 mb-2">
              {isRtl ? "إجمالي الإيرادات" : "Total Revenue"}
            </h4>
            <p className="text-4xl font-black text-on-surface group-hover:text-white tracking-tighter leading-none">
              {incomeTotal.toLocaleString()} <span className="text-xl">ج.م</span>
            </p>
          </div>
        </div>

        <div className="bg-white p-10 rounded-[40px] border border-outline-variant/5 editorial-shadow flex flex-col justify-between group hover:bg-tertiary transition-all duration-500">
          <div className="flex justify-between items-start mb-10">
            <div className="p-4 bg-tertiary/5 rounded-[20px] text-tertiary group-hover:bg-white group-hover:text-tertiary transition-colors">
              <IoTrendingDownOutline className="text-3xl" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-30 group-hover:text-white group-hover:opacity-100">
               {isRtl ? "خسائر" : "Outflow"}
            </span>
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface/40 group-hover:text-white/60 mb-2">
               {isRtl ? "إجمالي المصروفات" : "Total Expenses"}
            </h4>
            <p className="text-4xl font-black text-on-surface group-hover:text-white tracking-tighter leading-none">
              {expenseTotal.toLocaleString()} <span className="text-xl">ج.م</span>
            </p>
          </div>
        </div>

        <div className="bg-white p-10 rounded-[40px] border border-outline-variant/5 editorial-shadow flex flex-col justify-between group hover:bg-secondary transition-all duration-500">
          <div className="flex justify-between items-start mb-10">
            <div className="p-4 bg-secondary/5 rounded-[20px] text-secondary group-hover:bg-white group-hover:text-secondary transition-colors">
              <IoWalletOutline className="text-3xl" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-30 group-hover:text-white group-hover:opacity-100">
              {isRtl ? "الخزينة" : "Vault"}
            </span>
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface/40 group-hover:text-white/60 mb-2">
              {isRtl ? "الصافي النقدي" : "Net Balance"}
            </h4>
            <p className="text-4xl font-black text-on-surface group-hover:text-white tracking-tighter leading-none">
              {netTotal.toLocaleString()} <span className="text-xl">ج.م</span>
            </p>
          </div>
        </div>

        <div className="bg-white p-10 rounded-[40px] border border-outline-variant/5 editorial-shadow flex flex-col justify-between group hover:bg-on-surface transition-all duration-500">
          <div className="flex justify-between items-start mb-10">
            <div className="p-4 bg-on-surface/5 rounded-[20px] text-on-surface group-hover:bg-white group-hover:text-on-surface transition-colors">
              <IoPeopleOutline className="text-3xl" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-30 group-hover:text-white group-hover:opacity-100">
              {isRtl ? "المبيعات" : "Activity"}
            </span>
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-on-surface/40 group-hover:text-white/60 mb-2">
              {isRtl ? "إجمالي الكشوفات" : "Total Sessions"}
            </h4>
            <p className="text-4xl font-black text-on-surface group-hover:text-white tracking-tighter leading-none">
              {patientsTotal.toLocaleString()} <span className="text-xl">زيارة</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* ── Monthly Archives ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between px-2">
             <h3 className="text-2xl font-black uppercase tracking-tighter text-on-surface">
               {isRtl ? "أرشيف الأشهر" : "Monthly Archives"}
             </h3>
             <IoStatsChartOutline className="text-2xl text-primary/20" />
          </div>
          
          <div className="grid grid-cols-1 gap-4">
            {monthlySummary.map((summary, idx) => (
              <button
                key={summary.month}
                onClick={() => setSelectedMonthDetail(summary.month)}
                className="group w-full bg-white p-6 rounded-[32px] border border-outline-variant/10 editorial-shadow hover:translate-y-[-4px] transition-all flex items-center justify-between"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-2xl bg-surface-container-low flex flex-col items-center justify-center group-hover:bg-primary transition-colors">
                    <span className="text-[9px] font-black uppercase text-on-surface/30 group-hover:text-white/40">
                      {summary.month.split("-")[0]}
                    </span>
                    <span className="text-xl font-black text-on-surface group-hover:text-white">
                      {summary.month.split("-")[1]}
                    </span>
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-on-surface/30 uppercase tracking-widest mb-1">
                      {summary.patientCount} {isRtl ? "كشف طبي" : "Examinations"}
                    </p>
                    <p className="text-2xl font-black text-on-surface tracking-tight uppercase">
                      {summary.net.toLocaleString()} <span className="text-sm">ج.م الصافي</span>
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-10">
                  <div className="hidden md:flex gap-6 text-right">
                    <div className="space-y-1">
                      <span className="text-[8px] font-black uppercase text-primary tracking-widest">{isRtl ? "الوارد" : "IN"}</span>
                      <p className="font-bold text-xs">{summary.income.toLocaleString()}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[8px] font-black uppercase text-tertiary tracking-widest">{isRtl ? "الصادر" : "OUT"}</span>
                      <p className="font-bold text-xs">{summary.expense.toLocaleString()}</p>
                    </div>
                  </div>
                  <IoChevronForwardOutline className={`text-2xl text-on-surface/10 group-hover:text-primary transition-all group-hover:translate-x-2 ${isRtl ? 'rotate-180 group-hover:-translate-x-2' : ''}`} />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── Distribution & Charts ── */}
        <div className="space-y-6">
          <h3 className="text-2xl font-black uppercase tracking-tighter text-on-surface px-2">
            {isRtl ? "تحليل الدخل" : "Income Distribution"}
          </h3>
          <div className="bg-white p-8 rounded-[40px] border border-outline-variant/10 editorial-shadow space-y-8">
             <div className="space-y-4">
               <div className="flex justify-between items-end">
                 <span className="text-[10px] font-black uppercase tracking-widest text-on-surface/40">{isRtl ? "دفع نقدي (كاش)" : "Cash Payments"}</span>
                 <span className="font-black text-secondary">{Math.round((cashTotal / (incomeTotal || 1)) * 100)}%</span>
               </div>
               <div className="h-3 bg-surface-container-low rounded-full overflow-hidden">
                 <div className="h-full bg-secondary rounded-full" style={{ width: `${(cashTotal / (incomeTotal || 1)) * 100}%` }} />
               </div>
             </div>

             <div className="space-y-4">
               <div className="flex justify-between items-end">
                 <span className="text-[10px] font-black uppercase tracking-widest text-on-surface/40">{isRtl ? "مصروفات التشغيل" : "Operational Costs"}</span>
                 <span className="font-black text-tertiary">{Math.round((expenseTotal / (incomeTotal || 1)) * 100)}%</span>
               </div>
               <div className="h-3 bg-surface-container-low rounded-full overflow-hidden">
                 <div className="h-full bg-tertiary rounded-full" style={{ width: `${(expenseTotal / (incomeTotal || 1)) * 100}%` }} />
               </div>
             </div>

             <div className="pt-6 border-t border-outline-variant/5">
                <div className="flex items-center gap-4 text-xs font-bold text-on-surface-variant/60 bg-surface-container-low/50 p-4 rounded-2xl">
                   <IoFilterOutline className="text-xl" />
                   {isRtl ? "تقارير الربع السنوي متاحة للتحميل الآن" : "Quarterly reports now available for download"}
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* ── Detail Archive Modal ── */}
      <Modal 
        isOpen={!!selectedMonthDetail} 
        onClose={() => setSelectedMonthDetail(null)}
        title={isRtl ? `سجل شهر ${selectedMonthDetail}` : `Registry for ${selectedMonthDetail}`}
        width="lg"
      >
         <div className="space-y-6 max-h-[60vh] overflow-y-auto no-scrollbar pr-2">
           {monthDetails.map((t) => (
             <div key={t.id} className="flex items-center justify-between p-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow transition-transform active:scale-[0.98]">
                <div className="flex items-center gap-4">
                   <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${t.nature === 'income' ? 'bg-primary/5 text-primary' : 'bg-tertiary/5 text-tertiary'}`}>
                      {t.nature === 'income' ? <IoTrendingUpOutline className="text-2xl" /> : <IoTrendingDownOutline className="text-2xl" />}
                   </div>
                   <div>
                      <h4 className="font-black text-on-surface tracking-tight uppercase text-sm">{t.patientName}</h4>
                      <p className="text-[10px] font-bold text-on-surface/40 uppercase tracking-widest">{t.category} — {t.type}</p>
                   </div>
                </div>
                <div className="text-right">
                   <p className={`text-lg font-black ${t.nature === 'income' ? 'text-primary' : 'text-tertiary'}`}>
                      {t.nature === 'income' ? '+' : '-'}{t.amount.toLocaleString()} <span className="text-xs">ج.م</span>
                   </p>
                   <p className="text-[10px] font-black text-on-surface/20">{t.date}</p>
                </div>
             </div>
           ))}
         </div>
      </Modal>

      {/* ── Transaction Form Modal ── */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isRtl ? "إضافة قيد مالي" : "New Financial Entry"} width="md">
        <form onSubmit={handleAddTransaction} className="space-y-8" dir={isRtl ? "rtl" : "ltr"}>
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <button 
                type="button" 
                onClick={() => setFormData({...formData, nature: 'income'})}
                className={`py-4 rounded-2xl border-2 font-black uppercase tracking-widest text-xs transition-all ${formData.nature === 'income' ? 'bg-primary border-primary text-white shadow-xl shadow-primary/20' : 'bg-white border-outline-variant/10 text-on-surface/40 hover:border-primary/40'}`}
              >
                {isRtl ? "إيراد" : "Income"}
              </button>
              <button 
                type="button" 
                onClick={() => setFormData({...formData, nature: 'expense'})}
                className={`py-4 rounded-2xl border-2 font-black uppercase tracking-widest text-xs transition-all ${formData.nature === 'expense' ? 'bg-tertiary border-tertiary text-white shadow-xl shadow-tertiary/20' : 'bg-white border-outline-variant/10 text-on-surface/40 hover:border-tertiary/40'}`}
              >
                {isRtl ? "مصروف" : "Expense"}
              </button>
            </div>

            <Input 
              label={isRtl ? "الاسم / المصدر" : "Name / Source"}
              placeholder="e.g. Patient name or Vendor"
              value={formData.patientName}
              onChange={(e) => setFormData({...formData, patientName: e.target.value})}
              required
            />

            <div className="grid grid-cols-2 gap-6">
               <Input 
                label={isRtl ? "المبلغ" : "Amount"}
                type="number"
                value={formData.amount}
                onChange={(e) => setFormData({...formData, amount: e.target.value})}
                required
               />
               <div className="space-y-2">
                 <label className="text-[10px] font-black uppercase tracking-widest px-2 opacity-40">{isRtl ? "الطريقة" : "Method"}</label>
                 <select 
                   className="w-full p-4 bg-surface-container-low rounded-2xl border-none outline-none focus:ring-4 focus:ring-primary/5 font-black text-sm uppercase transition-all"
                   value={formData.type}
                   onChange={(e) => setFormData({...formData, type: e.target.value as any})}
                 >
                   <option value="cash">{isRtl ? "كاش" : "Cash"}</option>
                   <option value="card">{isRtl ? "بطاقة" : "Card"}</option>
                   <option value="transfer">{isRtl ? "تحويل" : "Transfer"}</option>
                 </select>
               </div>
            </div>

            <div className="space-y-2">
               <label className="text-[10px] font-black uppercase tracking-widest px-2 opacity-40">{isRtl ? "الفئة" : "Category"}</label>
               <select 
                 className="w-full p-4 bg-surface-container-low rounded-2xl border-none outline-none focus:ring-4 focus:ring-primary/5 font-black text-sm uppercase transition-all"
                 value={formData.category}
                 onChange={(e) => setFormData({...formData, category: e.target.value as any})}
               >
                 <option value="consultation">{isRtl ? "كشف / استشارة" : "Consultation"}</option>
                 <option value="medication">{isRtl ? "أدوية / مستلزمات" : "Medication"}</option>
                 <option value="procedure">{isRtl ? "إجراء طبي" : "Procedure"}</option>
                 <option value="other">{isRtl ? "أخرى" : "Other"}</option>
               </select>
            </div>

            <Input 
              label={isRtl ? "ملاحظات" : "Description"}
              placeholder="..."
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
            />
          </div>

          <div className="pt-6 border-t border-outline-variant/10 flex gap-4">
             <button type="submit" disabled={submitting} className="flex-1 h-16 bg-on-surface text-surface rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-primary transition-all active:scale-95 disabled:opacity-50">
               {submitting ? (isRtl ? "جاري الحفظ..." : "Processing...") : (isRtl ? "حفظ السجل" : "Confirm Entry")}
             </button>
             <button type="button" onClick={() => setIsModalOpen(false)} className="px-10 h-16 bg-surface-container-low text-on-surface rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-surface-container-high transition-all">
               {isRtl ? "إلغاء" : "Cancel"}
             </button>
          </div>
        </form>
      </Modal>

      <style jsx>{`
        .editorial-shadow { box-shadow: 0 20px 60px -15px rgba(0,0,0,0.05); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @media print {
           section, .grid, .editorial-shadow { color: black !important; }
           button, .no-print { display: none !important; }
        }
      `}</style>
    </div>
  );
}
