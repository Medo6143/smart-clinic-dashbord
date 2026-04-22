import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { analyticsService, type AnalyticsMetrics, type TimeSeriesData, type PredictiveAnalytics } from '@/services/AnalyticsService';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface BusinessDashboardProps {
  clinicId?: string;
}

export function BusinessDashboard({ clinicId }: BusinessDashboardProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  
  const [metrics, setMetrics] = useState<AnalyticsMetrics | null>(null);
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesData[]>([]);
  const [predictions, setPredictions] = useState<PredictiveAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [activeTab, setActiveTab] = useState<'overview' | 'patients' | 'appointments' | 'financial' | 'clinical'>('overview');

  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod, clinicId]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const endDate = new Date();
      const startDate = new Date();
      
      switch (selectedPeriod) {
        case 'week':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(startDate.getMonth() - 1);
          break;
        case 'quarter':
          startDate.setMonth(startDate.getMonth() - 3);
          break;
        case 'year':
          startDate.setFullYear(startDate.getFullYear() - 1);
          break;
      }

      const [metricsData, timeData, predictiveData] = await Promise.all([
        analyticsService.generateAnalyticsReport(selectedPeriod, startDate, endDate, clinicId),
        analyticsService.getTimeSeriesData(startDate, endDate, 'daily', clinicId),
        analyticsService.generatePredictiveAnalytics([], 30)
      ]);

      setMetrics(metricsData);
      setTimeSeriesData(timeData);
      setPredictions(predictiveData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const MetricCard = ({ 
    title, 
    value, 
    change, 
    icon, 
    color = 'primary',
    subtitle
  }: { 
    title: string; 
    value: string | number; 
    change?: number; 
    icon: string;
    color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
    subtitle?: string;
  }) => {
    const colorClasses = {
      primary: 'bg-primary/10 text-primary',
      secondary: 'bg-secondary/10 text-secondary',
      success: 'bg-success/10 text-success',
      warning: 'bg-warning/10 text-warning',
      error: 'bg-error/10 text-error'
    };

    return (
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <div className="flex items-start justify-between">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClasses[color]}`}>
            <span className="material-symbols-outlined">{icon}</span>
          </div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs font-medium ${
              change > 0 ? 'text-success' : change < 0 ? 'text-error' : 'text-on-surface-variant'
            }`}>
              <span className="material-symbols-outlined text-xs">
                {change > 0 ? 'trending_up' : change < 0 ? 'trending_down' : 'trending_flat'}
              </span>
              {Math.abs(change)}%
            </div>
          )}
        </div>
        
        <div className="mt-3">
          <h3 className="text-2xl font-black text-on-surface">{value}</h3>
          <p className="text-sm text-on-surface-variant font-medium">{title}</p>
          {subtitle && <p className="text-xs text-on-surface/40 mt-1">{subtitle}</p>}
        </div>
      </div>
    );
  };

  const SimpleChart = ({ data, dataKey, color = '#2563EB' }: { data: TimeSeriesData[]; dataKey: keyof TimeSeriesData; color?: string }) => {
    if (data.length === 0) return <LoadingSkeleton variant="card" height={150} />;

    const values = data.map(d => d[dataKey] as number);
    const maxValue = Math.max(...values);
    const minValue = Math.min(...values);
    const range = maxValue - minValue || 1;

    return (
      <div className="h-40 relative">
        <svg className="w-full h-full" viewBox={`0 0 ${data.length} 100`} preserveAspectRatio="none">
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map(y => (
            <line
              key={y}
              x1="0" y1={y}
              x2={data.length} y2={y}
              stroke="currentColor"
              strokeWidth="0.5"
              className="text-outline-variant/20"
            />
          ))}
          
          {/* Area fill */}
          <polygon
            points={`0,100 ${data.map((d, i) => {
              const value = d[dataKey] as number;
              const normalized = ((value - minValue) / range) * 80 + 10;
              return `${i},${100 - normalized}`;
            }).join(' ')} ${data.length - 1},100`}
            fill={color}
            fillOpacity="0.1"
          />
          
          {/* Line */}
          <polyline
            points={data.map((d, i) => {
              const value = d[dataKey] as number;
              const normalized = ((value - minValue) / range) * 80 + 10;
              return `${i},${100 - normalized}`;
            }).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth="2"
          />
        </svg>
        
        {/* X-axis labels */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-on-surface-variant px-2">
          {data.filter((_, i) => i % Math.ceil(data.length / 6) === 0).map((d, i) => (
            <span key={i} className="text-center">
              {d.date.slice(5)}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderOverviewTab = () => (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={isRtl ? 'إجمالي الإيرادات' : 'Total Revenue'}
          value={`$${metrics?.financialMetrics.totalRevenue.toLocaleString() || 0}`}
          change={15}
          icon="payments"
          color="success"
        />
        <MetricCard
          title={isRtl ? 'المواعيد' : 'Appointments'}
          value={metrics?.appointmentMetrics.totalAppointments || 0}
          change={8}
          icon="calendar_month"
          color="primary"
        />
        <MetricCard
          title={isRtl ? 'المرضى الجدد' : 'New Patients'}
          value={metrics?.patientMetrics.newPatients || 0}
          change={12}
          icon="person_add"
          color="secondary"
        />
        <MetricCard
          title={isRtl ? 'معدل الرضا' : 'Satisfaction'}
          value={`${metrics?.patientMetrics.patientSatisfaction.toFixed(1) || 0}/5`}
          change={5}
          icon="sentiment_satisfied"
          color="tertiary"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-4">
            {isRtl ? 'اتجاه الإيرادات' : 'Revenue Trend'}
          </h3>
          <SimpleChart data={timeSeriesData} dataKey="revenue" color="#22c55e" />
        </div>

        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-4">
            {isRtl ? 'اتجاه المواعيد' : 'Appointment Trend'}
          </h3>
          <SimpleChart data={timeSeriesData} dataKey="appointments" color="#2563eb" />
        </div>
      </div>

      {/* Predictions */}
      {predictions && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-4">
            {isRtl ? 'التوقعات' : 'Predictions'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-surface-container-high rounded-lg">
              <p className="text-2xl font-black text-primary">
                {predictions.forecast.nextMonthAppointments}
              </p>
              <p className="text-sm text-on-surface-variant">
                {isRtl ? 'المواعيد المتوقعة الشهر القادم' : 'Expected Appointments Next Month'}
              </p>
            </div>
            <div className="text-center p-4 bg-surface-container-high rounded-lg">
              <p className="text-2xl font-black text-success">
                ${predictions.forecast.nextMonthRevenue.toLocaleString()}
              </p>
              <p className="text-sm text-on-surface-variant">
                {isRtl ? 'الإيرادات المتوقعة الشهر القادم' : 'Expected Revenue Next Month'}
              </p>
            </div>
            <div className="text-center p-4 bg-surface-container-high rounded-lg">
              <p className="text-2xl font-black text-warning">
                {predictions.trends.appointmentTrend.direction === 'increasing' ? '+' : ''}
                {predictions.trends.appointmentTrend.percentage.toFixed(1)}%
              </p>
              <p className="text-sm text-on-surface-variant">
                {isRtl ? 'اتجاه النمو' : 'Growth Trend'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Insights */}
      {predictions?.insights && predictions.insights.length > 0 && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-4">
            {isRtl ? 'الرؤى والتوصيات' : 'Insights & Recommendations'}
          </h3>
          <div className="space-y-3">
            {predictions.insights.map((insight, index) => (
              <div 
                key={index} 
                className={`p-3 rounded-lg border-l-4 ${
                  insight.impact === 'positive' ? 'border-l-success bg-success/5' :
                  insight.impact === 'negative' ? 'border-l-error bg-error/5' :
                  'border-l-primary bg-primary/5'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className={`material-symbols-outlined ${
                    insight.impact === 'positive' ? 'text-success' :
                    insight.impact === 'negative' ? 'text-error' :
                    'text-primary'
                  }`}>
                    {insight.impact === 'positive' ? 'trending_up' :
                     insight.impact === 'negative' ? 'trending_down' : 'lightbulb'}
                  </span>
                  <div className="flex-1">
                    <h4 className="font-medium text-on-surface text-sm">{insight.title}</h4>
                    <p className="text-sm text-on-surface-variant mt-1">{insight.description}</p>
                    <p className="text-xs text-primary mt-2">
                      {isRtl ? 'التوصية:' : 'Recommendation:'} {insight.recommendation}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderPatientTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={isRtl ? 'إجمالي المرضى' : 'Total Patients'}
          value={metrics?.patientMetrics.totalPatients || 0}
          icon="people"
          color="primary"
        />
        <MetricCard
          title={isRtl ? 'معدل الاحتفاظ' : 'Retention Rate'}
          value={`${((metrics?.patientMetrics.retentionRate || 0) * 100).toFixed(0)}%`}
          icon="loyalty"
          color="success"
        />
        <MetricCard
          title={isRtl ? 'تكلفة الاكتساب' : 'Acquisition Cost'}
          value={`$${metrics?.patientMetrics.acquisitionCost || 0}`}
          icon="attach_money"
          color="warning"
        />
        <MetricCard
          title={isRtl ? 'المرضى العائدون' : 'Returning Patients'}
          value={metrics?.patientMetrics.returningPatients || 0}
          icon="replay"
          color="secondary"
        />
      </div>

      {/* Demographics */}
      {metrics?.patientMetrics.demographics && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-4">
            {isRtl ? 'التركيبة الديموغرافية' : 'Demographics'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Age Groups */}
            <div>
              <h4 className="text-sm font-medium text-on-surface-variant mb-2">
                {isRtl ? 'الفئات العمرية' : 'Age Groups'}
              </h4>
              <div className="space-y-2">
                {Object.entries(metrics.patientMetrics.demographics.ageGroups).map(([group, count]) => (
                  <div key={group} className="flex items-center justify-between">
                    <span className="text-sm text-on-surface">{group}</span>
                    <span className="text-sm font-medium text-on-surface">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Gender Distribution */}
            <div>
              <h4 className="text-sm font-medium text-on-surface-variant mb-2">
                {isRtl ? 'التوزيع حسب الجنس' : 'Gender Distribution'}
              </h4>
              <div className="space-y-2">
                {Object.entries(metrics.patientMetrics.demographics.genderDistribution).map(([gender, count]) => (
                  <div key={gender} className="flex items-center justify-between">
                    <span className="text-sm text-on-surface capitalize">{gender}</span>
                    <span className="text-sm font-medium text-on-surface">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Insurance Types */}
            <div>
              <h4 className="text-sm font-medium text-on-surface-variant mb-2">
                {isRtl ? 'أنواع التأمين' : 'Insurance Types'}
              </h4>
              <div className="space-y-2">
                {Object.entries(metrics.patientMetrics.demographics.insuranceTypes).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between">
                    <span className="text-sm text-on-surface">{type}</span>
                    <span className="text-sm font-medium text-on-surface">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderAppointmentTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={isRtl ? 'إجمالي المواعيد' : 'Total Appointments'}
          value={metrics?.appointmentMetrics.totalAppointments || 0}
          icon="calendar_month"
          color="primary"
        />
        <MetricCard
          title={isRtl ? 'معدل الحضور' : 'Show Rate'}
          value={`${((metrics?.appointmentMetrics.showRate || 0) * 100).toFixed(0)}%`}
          icon="check_circle"
          color="success"
        />
        <MetricCard
          title={isRtl ? 'متوسط وقت الانتظار' : 'Avg Wait Time'}
          value={`${metrics?.appointmentMetrics.averageWaitTime || 0} min`}
          icon="schedule"
          color="warning"
        />
        <MetricCard
          title={isRtl ? 'معدل الاستغلال' : 'Utilization'}
          value={`${((metrics?.appointmentMetrics.utilizationRate || 0) * 100).toFixed(0)}%`}
          icon="percent"
          color="secondary"
        />
      </div>

      {/* Appointment Status Breakdown */}
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <h3 className="font-bold text-on-surface mb-4">
          {isRtl ? 'حالة المواعيد' : 'Appointment Status'}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-success/10 rounded-lg">
            <p className="text-2xl font-black text-success">
              {metrics?.appointmentMetrics.completedAppointments || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'مكتملة' : 'Completed'}
            </p>
          </div>
          <div className="text-center p-4 bg-error/10 rounded-lg">
            <p className="text-2xl font-black text-error">
              {metrics?.appointmentMetrics.cancelledAppointments || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'ملغاة' : 'Cancelled'}
            </p>
          </div>
          <div className="text-center p-4 bg-warning/10 rounded-lg">
            <p className="text-2xl font-black text-warning">
              {metrics?.appointmentMetrics.noShows || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'عدم حضور' : 'No Shows'}
            </p>
          </div>
          <div className="text-center p-4 bg-primary/10 rounded-lg">
            <p className="text-2xl font-black text-primary">
              {Math.round((metrics?.appointmentMetrics.averageDuration || 0))} min
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'متوسط المدة' : 'Avg Duration'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFinancialTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={isRtl ? 'إجمالي الإيرادات' : 'Total Revenue'}
          value={`$${metrics?.financialMetrics.totalRevenue.toLocaleString() || 0}`}
          change={15}
          icon="payments"
          color="success"
        />
        <MetricCard
          title={isRtl ? 'متوسط الإيراد لكل زيارة' : 'Revenue Per Visit'}
          value={`$${metrics?.financialMetrics.averageRevenuePerVisit || 0}`}
          icon="trending_up"
          color="primary"
        />
        <MetricCard
          title={isRtl ? 'مدفوعات معلقة' : 'Outstanding'}
          value={`$${metrics?.financialMetrics.outstandingPayments.toLocaleString() || 0}`}
          icon="pending"
          color="warning"
        />
        <MetricCard
          title={isRtl ? 'نسبة نجاح الدفع' : 'Payment Success'}
          value={`${((metrics?.financialMetrics.paymentSuccessRate || 0) * 100).toFixed(0)}%`}
          icon="check_circle"
          color="secondary"
        />
      </div>

      {/* Revenue by Service */}
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <h3 className="font-bold text-on-surface mb-4">
          {isRtl ? 'الإيرادات حسب الخدمة' : 'Revenue by Service'}
        </h3>
        <div className="space-y-4">
          {metrics?.financialMetrics.revenueByService.map((service, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-surface-container-high rounded-lg">
              <div className="flex-1">
                <h4 className="font-medium text-on-surface">{service.serviceType}</h4>
                <p className="text-sm text-on-surface-variant">
                  {service.count} {isRtl ? 'خدمة' : 'services'} • {isRtl ? 'متوسط' : 'avg'} ${service.averagePrice}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-success">
                  ${service.revenue.toLocaleString()}
                </p>
                <p className={`text-sm ${service.growth > 0 ? 'text-success' : 'text-error'}`}>
                  {service.growth > 0 ? '+' : ''}{(service.growth * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Insurance Claims */}
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <h3 className="font-bold text-on-surface mb-4">
          {isRtl ? 'مطالبات التأمين' : 'Insurance Claims'}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-surface-container-high rounded-lg">
            <p className="text-2xl font-black text-on-surface">
              {metrics?.financialMetrics.insuranceClaims.totalClaims || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'إجمالي المطالبات' : 'Total Claims'}
            </p>
          </div>
          <div className="text-center p-4 bg-success/10 rounded-lg">
            <p className="text-2xl font-black text-success">
              {metrics?.financialMetrics.insuranceClaims.approvedClaims || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'المعتمدة' : 'Approved'}
            </p>
          </div>
          <div className="text-center p-4 bg-error/10 rounded-lg">
            <p className="text-2xl font-black text-error">
              {metrics?.financialMetrics.insuranceClaims.rejectedClaims || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'المرفوضة' : 'Rejected'}
            </p>
          </div>
          <div className="text-center p-4 bg-warning/10 rounded-lg">
            <p className="text-2xl font-black text-warning">
              ${metrics?.financialMetrics.insuranceClaims.totalApproved.toLocaleString() || 0}
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'المعتمدة $' : 'Approved $'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderClinicalTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          title={isRtl ? 'إجمالي الوصفات' : 'Total Prescriptions'}
          value={metrics?.clinicalMetrics.totalPrescriptions || 0}
          icon="medication"
          color="primary"
        />
        <MetricCard
          title={isRtl ? 'معدل ملء الوصفات' : 'Fill Rate'}
          value={`${((metrics?.clinicalMetrics.prescriptionFillRate || 0) * 100).toFixed(0)}%`}
          icon="check_circle"
          color="success"
        />
        <MetricCard
          title={isRtl ? 'التحاليل المطلوبة' : 'Lab Tests'}
          value={metrics?.clinicalMetrics.labTestsOrdered || 0}
          icon="lab_profile"
          color="secondary"
        />
        <MetricCard
          title={isRtl ? 'معدل نجاح العلاج' : 'Treatment Success'}
          value={`${((metrics?.clinicalMetrics.treatmentSuccessRate || 0) * 100).toFixed(0)}%`}
          icon="health_and_safety"
          color="tertiary"
        />
      </div>

      {/* Clinical Quality Metrics */}
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <h3 className="font-bold text-on-surface mb-4">
          {isRtl ? 'مؤشرات الجودة السريرية' : 'Clinical Quality Metrics'}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-surface-container-high rounded-lg">
            <p className="text-2xl font-black text-primary">
              {metrics?.clinicalMetrics.averageDiagnosisTime || 0} min
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'متوسط وقت التشخيص' : 'Avg Diagnosis Time'}
            </p>
          </div>
          <div className="text-center p-4 bg-surface-container-high rounded-lg">
            <p className="text-2xl font-black text-error">
              {((metrics?.clinicalMetrics.readmissionRate || 0) * 100).toFixed(1)}%
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'معدل إعادة الدخول' : 'Readmission Rate'}
            </p>
          </div>
          <div className="text-center p-4 bg-surface-container-high rounded-lg">
            <p className="text-2xl font-black text-success">
              {((metrics?.clinicalMetrics.medicationAdherence || 0) * 100).toFixed(0)}%
            </p>
            <p className="text-sm text-on-surface-variant">
              {isRtl ? 'الالتزام بالأدوية' : 'Medication Adherence'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" height={80} />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={100} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-on-surface">
            {isRtl ? 'لوحة تحكم الأعمال' : 'Business Dashboard'}
          </h1>
          <p className="text-on-surface-variant mt-1">
            {isRtl ? 'تحليل شامل لأداء العيادة' : 'Comprehensive clinic performance analysis'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value as any)}
            className="px-4 py-2 bg-surface-container-high rounded-xl text-sm font-medium text-on-surface border border-outline-variant/10"
          >
            <option value="week">{isRtl ? 'أسبوع' : 'Week'}</option>
            <option value="month">{isRtl ? 'شهر' : 'Month'}</option>
            <option value="quarter">{isRtl ? 'ربع سنة' : 'Quarter'}</option>
            <option value="year">{isRtl ? 'سنة' : 'Year'}</option>
          </select>

          <Button
            variant="ghost"
            size="sm"
            onClick={loadDashboardData}
          >
            <span className="material-symbols-outlined">refresh</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-surface-container-high rounded-xl p-1 overflow-x-auto">
        {[
          { id: 'overview', label: isRtl ? 'نظرة عامة' : 'Overview', icon: 'dashboard' },
          { id: 'patients', label: isRtl ? 'المرضى' : 'Patients', icon: 'people' },
          { id: 'appointments', label: isRtl ? 'المواعيد' : 'Appointments', icon: 'calendar_month' },
          { id: 'financial', label: isRtl ? 'مالي' : 'Financial', icon: 'payments' },
          { id: 'clinical', label: isRtl ? 'سريري' : 'Clinical', icon: 'medical_services' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-sm">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="animate-fade-in">
        {activeTab === 'overview' && renderOverviewTab()}
        {activeTab === 'patients' && renderPatientTab()}
        {activeTab === 'appointments' && renderAppointmentTab()}
        {activeTab === 'financial' && renderFinancialTab()}
        {activeTab === 'clinical' && renderClinicalTab()}
      </div>
    </div>
  );
}
