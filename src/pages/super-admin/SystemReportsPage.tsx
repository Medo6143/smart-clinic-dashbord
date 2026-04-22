import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";

export default function SystemReportsPage() {
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in" dir="rtl">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black font-headline text-on-surface tracking-tight mb-2">
            تقارير النظام الشاملة
          </h1>
          <p className="text-on-surface-variant font-medium">إحصائيات وأداء جميع العيادات في النظام</p>
        </div>
        <button className="px-6 py-3 bg-surface-container-low text-primary rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container transition-colors shadow-sm">
          <span className="material-symbols-outlined">download</span>
          تصدير التقرير
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="إجمالي العيادات النشطة" value="45" icon="domain" iconColor="primary" change={{value: 12, trend: 'up'}} />
        <StatCard title="المرضى المسجلين" value="12,450" icon="group" iconColor="secondary" change={{value: 8, trend: 'up'}} />
        <StatCard title="الحجوزات (الشهر الحالي)" value="3,210" icon="event" iconColor="tertiary" change={{value: 2, trend: 'up'}} />
        <StatCard title="إجمالي الإيرادات" value="840k ج.م" icon="payments" iconColor="primary" change={{value: 5, trend: 'up'}} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 h-80 flex items-center justify-center">
          <div className="text-center text-on-surface-variant/50">
            <span className="material-symbols-outlined text-4xl mb-2">bar_chart</span>
            <p>رسم بياني للإيرادات عبر العيادات</p>
            <p className="text-xs mt-1">(قريباً)</p>
          </div>
        </Card>
        
        <Card className="p-6 h-80 flex items-center justify-center">
          <div className="text-center text-on-surface-variant/50">
            <span className="material-symbols-outlined text-4xl mb-2">pie_chart</span>
            <p>توزيع المرضى حسب الاختصاص</p>
            <p className="text-xs mt-1">(قريباً)</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
