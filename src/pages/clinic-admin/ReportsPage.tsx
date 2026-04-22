import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useReportsData } from "@/hooks/useReportsData";
import { useAuth } from "@/providers/AuthProvider";

const MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const MONTHS_EN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function ReportsPage() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const { clinicId } = useAuth();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const { data, loading } = useReportsData(clinicId, selectedMonth, selectedYear);

  if (loading) return <div className="p-12 text-center font-bold animate-pulse">{isRtl ? 'جاري التحميل...' : 'Loading...'}</div>;

  const months = isRtl ? MONTHS_AR : MONTHS_EN;
  const maxDaily = Math.max(...data.dailyDistribution, 1);
  const maxMonthly = Math.max(...data.monthlyAppointments, 1);
  const periodLabel = `${months[selectedMonth]} ${selectedYear}`;

  const aptCards = [
    { label: isRtl ? 'إجمالي الحجوزات' : 'Total Appointments', value: data.totalAppointments, icon: 'calendar_today', color: 'text-primary bg-primary/10' },
    { label: isRtl ? 'مرضى فريدون' : 'Unique Patients', value: data.newPatients, icon: 'group', color: 'text-secondary bg-secondary/10' },
    { label: isRtl ? 'أونلاين' : 'Online', value: data.onlineCount, icon: 'videocam', color: 'text-blue-600 bg-blue-50' },
    { label: isRtl ? 'عيادة' : 'In-Clinic', value: data.clinicCount, icon: 'local_hospital', color: 'text-green-600 bg-green-50' },
    { label: isRtl ? 'ملغية / مرفوضة' : 'Cancelled', value: data.cancelledCount, icon: 'cancel', color: 'text-red-500 bg-red-50' },
    { label: isRtl ? 'معدل الإلغاء' : 'Cancel Rate', value: `${data.cancellationRate}%`, icon: 'trending_down', color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="space-y-8 animate-fade-in-up" dir={isRtl ? 'rtl' : 'ltr'}>

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-on-surface tracking-tight">{isRtl ? 'التقارير الشهرية' : 'Monthly Reports'}</h2>
          <p className="text-on-surface/50 font-medium text-sm mt-1">{periodLabel}</p>
        </div>

        {/* Month / Year Picker */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(Number(e.target.value))}
            className="px-4 py-2.5 bg-surface-container-lowest border border-outline-variant/20 rounded-xl text-sm font-bold text-on-surface focus:ring-2 focus:ring-primary/20 outline-none"
          >
            {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <select
            value={selectedYear}
            onChange={e => setSelectedYear(Number(e.target.value))}
            className="px-4 py-2.5 bg-surface-container-lowest border border-outline-variant/20 rounded-xl text-sm font-bold text-on-surface focus:ring-2 focus:ring-primary/20 outline-none"
          >
            {[now.getFullYear() - 1, now.getFullYear()].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all"
          >
            <span className="material-symbols-outlined text-lg">picture_as_pdf</span>
            {isRtl ? 'طباعة' : 'Print'}
          </button>
        </div>
      </header>

      {/* Appointment Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {aptCards.map((c, i) => (
          <div key={i} className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/10 flex flex-col gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.color}`}>
              <span className="material-symbols-outlined text-xl">{c.icon}</span>
            </div>
            <p className="text-xs font-bold text-on-surface/50 leading-tight">{c.label}</p>
            <p className="text-2xl font-black text-on-surface">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: isRtl ? 'إجمالي الإيرادات' : 'Total Revenue', value: data.totalRevenue, icon: 'payments', color: 'primary' },
          { label: isRtl ? 'المصروفات' : 'Expenses', value: data.totalExpenses, icon: 'shopping_cart', color: 'tertiary' },
          { label: isRtl ? 'صافي الربح' : 'Net Profit', value: data.netProfit, icon: 'account_balance_wallet', color: 'secondary' },
        ].map((s) => (
          <div key={s.label} className="bg-surface-container-lowest p-7 rounded-2xl border border-outline-variant/10">
            <div className="flex items-center justify-between mb-4">
              <span className={`text-${s.color} text-xs font-black uppercase tracking-wider`}>{s.label}</span>
              <div className={`w-9 h-9 rounded-xl bg-${s.color}/10 text-${s.color} flex items-center justify-center`}>
                <span className="material-symbols-outlined text-lg">{s.icon}</span>
              </div>
            </div>
            <p className={`text-3xl font-black text-${s.color}`}>{s.value.toLocaleString()} <span className="text-sm opacity-50">ج.م</span></p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Daily Distribution Chart */}
        <div className="col-span-12 lg:col-span-8 bg-surface-container-lowest p-7 rounded-2xl border border-outline-variant/10">
          <h4 className="text-lg font-black mb-6">{isRtl ? `توزيع الحجوزات — ${periodLabel}` : `Appointments by Day — ${periodLabel}`}</h4>
          <div className="h-48 flex items-end gap-0.5 overflow-x-auto">
            {data.dailyDistribution.map((count, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end min-w-[18px] group relative h-full">
                <div
                  className="w-full bg-primary/30 rounded-t hover:bg-primary transition-colors"
                  style={{ height: `${(count / maxDaily) * 100}%`, minHeight: count > 0 ? '4px' : '0' }}
                >
                  {count > 0 && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-on-surface text-white text-[9px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                      {count}
                    </div>
                  )}
                </div>
                {(i + 1) % 5 === 0 || i === 0 ? (
                  <p className="text-[8px] font-bold text-on-surface/30 mt-1">{i + 1}</p>
                ) : <div className="mt-1 h-3" />}
              </div>
            ))}
          </div>
        </div>

        {/* Online vs Clinic Breakdown */}
        <div className="col-span-12 lg:col-span-4 bg-surface-container-lowest p-7 rounded-2xl border border-outline-variant/10">
          <h4 className="text-lg font-black mb-2">{isRtl ? 'نوع الكشف' : 'Consultation Type'}</h4>
          <p className="text-xs text-on-surface/40 font-medium mb-6">{isRtl ? 'أونلاين مقابل عيادة' : 'Online vs In-Clinic'}</p>
          {data.totalAppointments === 0 ? (
            <div className="text-center py-8 text-on-surface/30 text-sm">{isRtl ? 'لا توجد بيانات' : 'No data'}</div>
          ) : (
            <>
              <div className="space-y-4">
                {[
                  { label: isRtl ? 'أونلاين' : 'Online', count: data.onlineCount, color: 'bg-blue-500' },
                  { label: isRtl ? 'عيادة' : 'In-Clinic', count: data.clinicCount, color: 'bg-primary' },
                ].map(item => {
                  const pct = data.totalAppointments > 0 ? Math.round((item.count / data.totalAppointments) * 100) : 0;
                  return (
                    <div key={item.label}>
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-xs font-black text-on-surface">{item.label}</span>
                        <span className="text-xs font-black text-on-surface/60">{item.count} ({pct}%)</span>
                      </div>
                      <div className="h-2.5 bg-surface-container-low rounded-full overflow-hidden">
                        <div className={`${item.color} h-full rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-8 pt-5 border-t border-outline-variant/10">
                <p className="text-xs text-on-surface/40 font-medium mb-1">{isRtl ? 'معدل الإلغاء' : 'Cancellation Rate'}</p>
                <p className="text-2xl font-black text-red-500">{data.cancellationRate}%</p>
              </div>
            </>
          )}
        </div>

        {/* Annual Monthly Chart */}
        <div className="col-span-12 bg-surface-container-lowest p-7 rounded-2xl border border-outline-variant/10">
          <h4 className="text-lg font-black mb-6">{isRtl ? `الحجوزات السنوية — ${selectedYear}` : `Annual Appointments — ${selectedYear}`}</h4>
          <div className="h-40 flex items-end gap-2">
            {data.monthlyAppointments.map((count, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                <div
                  className={`w-full rounded-t transition-colors ${i === selectedMonth ? 'bg-primary' : 'bg-primary/20 hover:bg-primary/40'}`}
                  style={{ height: `${(count / maxMonthly) * 100}%`, minHeight: count > 0 ? '6px' : '0' }}
                >
                  {count > 0 && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-on-surface text-white text-[9px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                      {count}
                    </div>
                  )}
                </div>
                <p className="text-[9px] font-black text-on-surface/40 mt-2 uppercase">{(isRtl ? MONTHS_AR : MONTHS_EN)[i]}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Demographics */}
        <div className="col-span-12 lg:col-span-4 bg-surface-container-lowest p-7 rounded-2xl border border-outline-variant/10">
          <h4 className="text-lg font-black mb-1">{isRtl ? 'الفئات العمرية' : 'Age Groups'}</h4>
          <p className="text-xs text-on-surface/40 mb-5">{isRtl ? 'توزيع المرضى' : 'Patient distribution'}</p>
          <div className="space-y-3">
            {[
              { label: isRtl ? 'أطفال (< 18)' : 'Children (<18)', pct: data.demographics.children, color: 'bg-primary' },
              { label: isRtl ? 'بالغون (18-59)' : 'Adults (18-59)', pct: data.demographics.adults, color: 'bg-secondary' },
              { label: isRtl ? 'كبار السن (60+)' : 'Seniors (60+)', pct: data.demographics.seniors, color: 'bg-tertiary' },
            ].map(item => (
              <div key={item.label}>
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-bold text-on-surface/70">{item.label}</span>
                  <span className="text-xs font-black text-on-surface">{item.pct}%</span>
                </div>
                <div className="h-2 bg-surface-container-low rounded-full overflow-hidden">
                  <div className={`${item.color} h-full rounded-full`} style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Finance Activity */}
        <div className="col-span-12 lg:col-span-8 bg-surface-container-low/40 p-7 rounded-2xl border border-outline-variant/10">
          <h4 className="text-lg font-black mb-5">{isRtl ? 'آخر المعاملات المالية' : 'Recent Financial Activity'}</h4>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-on-surface/40 text-center py-6">{isRtl ? 'لا توجد بيانات مالية لهذا الشهر' : 'No financial data for this period'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={`w-full ${isRtl ? 'text-right' : 'text-left'} border-separate border-spacing-y-2`}>
                <thead>
                  <tr className="text-on-surface/40 text-[10px] font-black uppercase tracking-widest">
                    <th className="pb-2 px-4">{isRtl ? 'التاريخ' : 'Date'}</th>
                    <th className="pb-2">{isRtl ? 'البند' : 'Item'}</th>
                    <th className="pb-2">{isRtl ? 'الفئة' : 'Category'}</th>
                    <th className="pb-2 px-4">{isRtl ? 'المبلغ' : 'Amount'}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentActivity.map((row, i) => (
                    <tr key={i} className="bg-surface-container-lowest rounded-xl">
                      <td className="px-4 py-3 text-sm font-medium rounded-r-xl border-y border-outline-variant/5">{row.date}</td>
                      <td className="py-3 text-sm font-bold text-on-surface">{row.item}</td>
                      <td className="py-3">
                        <span className="bg-surface-container px-2.5 py-1 rounded-lg text-[10px] font-bold text-on-surface-variant">{row.category}</span>
                      </td>
                      <td className="px-4 py-3 font-black text-primary rounded-l-xl border-y border-outline-variant/5">{row.amount.toLocaleString()} <span className="text-xs opacity-50">ج.م</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
