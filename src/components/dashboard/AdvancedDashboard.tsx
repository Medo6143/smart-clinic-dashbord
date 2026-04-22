import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { performanceService } from '@/services/PerformanceService';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface DashboardMetrics {
  totalPatients: number;
  totalAppointments: number;
  totalRevenue: number;
  averageWaitTime: number;
  patientSatisfaction: number;
  doctorProductivity: number;
  upcomingAppointments: number;
  pendingPrescriptions: number;
}

interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor?: string[];
    borderColor?: string[];
    borderWidth?: number;
  }[];
}

interface TimeSeriesData {
  date: string;
  appointments: number;
  patients: number;
  revenue: number;
}

export function AdvancedDashboard() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [appointmentTrend, setAppointmentTrend] = useState<ChartData | null>(null);
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');

  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod, user?.uid]);

  const loadDashboardData = async () => {
    if (!user?.uid) return;

    setLoading(true);
    try {
      // Load metrics with caching
      const cacheKey = `dashboard_metrics_${user.uid}_${selectedPeriod}`;
      const cachedMetrics = performanceService.get<DashboardMetrics>(cacheKey);
      
      if (cachedMetrics) {
        setMetrics(cachedMetrics);
      }

      // Fetch fresh data
      const [freshMetrics, appointmentsData, timeData] = await Promise.all([
        fetchMetrics(),
        fetchAppointmentTrends(),
        fetchTimeSeriesData()
      ]);

      setMetrics(freshMetrics);
      setAppointmentTrend(appointmentsData);
      setTimeSeriesData(timeData);

      // Cache results
      performanceService.set(cacheKey, freshMetrics, 300000); // 5 minutes cache
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMetrics = async (): Promise<DashboardMetrics> => {
    // Simulate API call - in production, fetch from your backend
    return {
      totalPatients: 1247,
      totalAppointments: 342,
      totalRevenue: 45678,
      averageWaitTime: 18,
      patientSatisfaction: 4.6,
      doctorProductivity: 87,
      upcomingAppointments: 12,
      pendingPrescriptions: 8
    };
  };

  const fetchAppointmentTrends = async (): Promise<ChartData> => {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const data = [12, 19, 15, 25, 22, 30, 28];

    return {
      labels,
      datasets: [{
        label: 'Appointments',
        data,
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        borderColor: 'rgb(37, 99, 235)',
        borderWidth: 2
      }]
    };
  };

  const fetchTimeSeriesData = async (): Promise<TimeSeriesData[]> => {
    // Generate sample time series data
    const data: TimeSeriesData[] = [];
    const now = new Date();
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      
      data.push({
        date: date.toLocaleDateString(),
        appointments: Math.floor(Math.random() * 30) + 10,
        patients: Math.floor(Math.random() * 20) + 5,
        revenue: Math.floor(Math.random() * 2000) + 500
      });
    }
    
    return data;
  };

  const MetricCard = ({ title, value, icon, trend, color = 'primary' }: {
    title: string;
    value: string | number;
    icon: string;
    trend?: number;
    color?: 'primary' | 'secondary' | 'tertiary' | 'error' | 'success';
  }) => {
    const colorClasses = {
      primary: 'bg-primary/10 text-primary',
      secondary: 'bg-secondary/10 text-secondary',
      tertiary: 'bg-tertiary/10 text-tertiary',
      error: 'bg-error/10 text-error',
      success: 'bg-success/10 text-success'
    };

    return (
      <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
        <div className="flex items-center justify-between mb-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorClasses[color]}`}>
            <span className="material-symbols-outlined text-xl">{icon}</span>
          </div>
          {trend !== undefined && (
            <div className={`flex items-center gap-1 text-sm font-medium ${
              trend > 0 ? 'text-success' : 'text-error'
            }`}>
              <span className="material-symbols-outlined text-sm">
                {trend > 0 ? 'trending_up' : 'trending_down'}
              </span>
              {Math.abs(trend)}%
            </div>
          )}
        </div>
        
        <h3 className="text-2xl font-black text-on-surface mb-1">{value}</h3>
        <p className="text-sm text-on-surface-variant font-medium">{title}</p>
      </div>
    );
  };

  const SimpleChart = ({ data, height = 200 }: { data: ChartData | null; height?: number }) => {
    if (!data) return <LoadingSkeleton variant="card" height={height} />;

    const maxValue = Math.max(...data.datasets[0].data);
    const points = data.datasets[0].data.map((value, index) => {
      const x = (index / (data.labels.length - 1)) * 100;
      const y = 100 - (value / maxValue) * 80; // 80% max height, 20% padding
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="relative w-full" style={{ height }}>
        <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map((y) => (
            <line
              key={y}
              x1="0" y1={y}
              x2="100" y2={y}
              stroke="currentColor"
              strokeWidth="0.5"
              className="text-outline-variant/20"
            />
          ))}
          
          {/* Area fill */}
          <polygon
            points={`0,100 ${points} 100,100`}
            fill="rgba(37, 99, 235, 0.1)"
          />
          
          {/* Line */}
          <polyline
            points={points}
            fill="none"
            stroke="rgb(37, 99, 235)"
            strokeWidth="2"
          />
          
          {/* Data points */}
          {data.datasets[0].data.map((value, index) => {
            const x = (index / (data.labels.length - 1)) * 100;
            const y = 100 - (value / maxValue) * 80;
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="2"
                fill="rgb(37, 99, 235)"
              />
            );
          })}
        </svg>
        
        {/* Labels */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-between px-2 text-xs text-on-surface-variant">
          {data.labels.map((label, index) => (
            <span key={index} className="text-center flex-1">{label}</span>
          ))}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={120} />
          ))}
        </div>
        <LoadingSkeleton variant="card" height={300} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-on-surface">
            {isRtl ? 'لوحة التحكم المتقدمة' : 'Advanced Dashboard'}
          </h1>
          <p className="text-on-surface-variant font-medium mt-1">
            {isRtl ? 'نظرة شاملة على أداء العيادة' : 'Comprehensive clinic performance overview'}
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

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title={isRtl ? 'إجمالي المرضى' : 'Total Patients'}
          value={metrics?.totalPatients || 0}
          icon="people"
          trend={12}
          color="primary"
        />
        
        <MetricCard
          title={isRtl ? 'إجمالي المواعيد' : 'Total Appointments'}
          value={metrics?.totalAppointments || 0}
          icon="calendar_month"
          trend={8}
          color="secondary"
        />
        
        <MetricCard
          title={isRtl ? 'الإيرادات' : 'Revenue'}
          value={`$${metrics?.totalRevenue || 0}`}
          icon="payments"
          trend={15}
          color="success"
        />
        
        <MetricCard
          title={isRtl ? 'رضا المرضى' : 'Patient Satisfaction'}
          value={`${metrics?.patientSatisfaction || 0}/5`}
          icon="sentiment_satisfied"
          trend={-2}
          color="tertiary"
        />
      </div>

      {/* Additional Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <MetricCard
          title={isRtl ? 'متوسط وقت الانتظار' : 'Avg Wait Time'}
          value={`${metrics?.averageWaitTime || 0} ${isRtl ? 'دقيقة' : 'min'}`}
          icon="schedule"
          trend={-5}
          color="success"
        />
        
        <MetricCard
          title={isRtl ? 'إنتاجية الأطباء' : 'Doctor Productivity'}
          value={`${metrics?.doctorProductivity || 0}%`}
          icon="trending_up"
          trend={3}
          color="primary"
        />
        
        <MetricCard
          title={isRtl ? 'المواعيد القادمة' : 'Upcoming'}
          value={metrics?.upcomingAppointments || 0}
          icon="event_upcoming"
          color="secondary"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appointment Trends */}
        <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
          <h3 className="font-black text-lg text-on-surface mb-4">
            {isRtl ? 'اتجاهات المواعيد' : 'Appointment Trends'}
          </h3>
          <SimpleChart data={appointmentTrend} height={200} />
        </div>

        {/* Recent Activity */}
        <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
          <h3 className="font-black text-lg text-on-surface mb-4">
            {isRtl ? 'النشاط الأخير' : 'Recent Activity'}
          </h3>
          <div className="space-y-3">
            {timeSeriesData.slice(-5).reverse().map((item, index) => (
              <div key={index} className="flex items-center justify-between py-2 border-b border-outline-variant/5 last:border-0">
                <div>
                  <p className="text-sm font-medium text-on-surface">{item.date}</p>
                  <p className="text-xs text-on-surface-variant">
                    {item.appointments} {isRtl ? 'مواعيد' : 'appointments'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-primary">${item.revenue}</p>
                  <p className="text-xs text-on-surface-variant">
                    {item.patients} {isRtl ? 'مرضى' : 'patients'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Performance Indicators */}
      <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
        <h3 className="font-black text-lg text-on-surface mb-4">
          {isRtl ? 'مؤشرات الأداء' : 'Performance Indicators'}
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: isRtl ? 'معدل الحضور' : 'Show Rate', value: 92, color: 'success' },
            { label: isRtl ? 'وقت الاستجابة' : 'Response Time', value: 85, color: 'primary' },
            { label: isRtl ? 'كفاءة التشخيص' : 'Diagnosis Efficiency', value: 78, color: 'secondary' },
            { label: isRtl ? 'رضا الموظفين' : 'Staff Satisfaction', value: 88, color: 'tertiary' }
          ].map((indicator, index) => (
            <div key={index} className="text-center">
              <div className="relative w-24 h-24 mx-auto mb-3">
                <svg className="w-24 h-24 transform -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="36"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-surface-container-high"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="36"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 36}`}
                    strokeDashoffset={`${2 * Math.PI * 36 * (1 - indicator.value / 100)}`}
                    className={`text-${indicator.color} transition-all duration-500`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xl font-black text-on-surface">{indicator.value}%</span>
                </div>
              </div>
              <p className="text-sm font-medium text-on-surface-variant">{indicator.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
