import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { analyticsService } from '@/services/AnalyticsService';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface ReportBuilderProps {
  clinicId?: string;
}

interface ReportConfiguration {
  name: string;
  description: string;
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';
  startDate: Date;
  endDate: Date;
  metrics: string[];
  filters: { [key: string]: any };
  groupBy: string;
  sortBy: string;
  format: 'table' | 'chart' | 'summary' | 'export';
  schedule?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly';
    recipients: string[];
    format: 'pdf' | 'excel' | 'csv';
  };
}

const AVAILABLE_METRICS = [
  { id: 'totalRevenue', name: 'Total Revenue', category: 'financial' },
  { id: 'appointmentCount', name: 'Appointment Count', category: 'appointments' },
  { id: 'newPatients', name: 'New Patients', category: 'patients' },
  { id: 'patientSatisfaction', name: 'Patient Satisfaction', category: 'patients' },
  { id: 'showRate', name: 'Show Rate', category: 'appointments' },
  { id: 'noShowRate', name: 'No-Show Rate', category: 'appointments' },
  { id: 'averageWaitTime', name: 'Average Wait Time', category: 'appointments' },
  { id: 'prescriptionCount', name: 'Prescription Count', category: 'clinical' },
  { id: 'medicationAdherence', name: 'Medication Adherence', category: 'clinical' },
  { id: 'treatmentSuccess', name: 'Treatment Success Rate', category: 'clinical' },
  { id: 'doctorUtilization', name: 'Doctor Utilization', category: 'operational' },
  { id: 'revenuePerDoctor', name: 'Revenue Per Doctor', category: 'financial' }
];

export function ReportBuilder({ clinicId }: ReportBuilderProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();

  const [configuration, setConfiguration] = useState<ReportConfiguration>({
    name: '',
    description: '',
    period: 'monthly',
    startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)),
    endDate: new Date(),
    metrics: [],
    filters: {},
    groupBy: 'date',
    sortBy: 'date_desc',
    format: 'table'
  });

  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const generateReport = async () => {
    if (configuration.metrics.length === 0) {
      alert(isRtl ? 'يرجى اختيار مقياس واحد على الأقل' : 'Please select at least one metric');
      return;
    }

    setLoading(true);
    try {
      const report = await analyticsService.buildCustomReport(
        configuration.metrics,
        configuration.filters,
        configuration.groupBy,
        configuration.sortBy,
        configuration.format
      );

      setReportData(report);
      setShowPreview(true);
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleMetric = (metricId: string) => {
    setConfiguration(prev => ({
      ...prev,
      metrics: prev.metrics.includes(metricId)
        ? prev.metrics.filter(m => m !== metricId)
        : [...prev.metrics, metricId]
    }));
  };

  if (loading) {
    return <LoadingSkeleton variant="card" height={400} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-on-surface">
            {isRtl ? 'منشئ التقارير' : 'Report Builder'}
          </h1>
          <p className="text-on-surface-variant mt-1">
            {isRtl ? 'إنشاء تقارير مخصصة ومجدولة' : 'Create custom and scheduled reports'}
          </p>
        </div>
      </div>

      {/* Report Name */}
      <div>
        <label className="block text-sm font-medium text-on-surface mb-2">
          {isRtl ? 'اسم التقرير' : 'Report Name'}
        </label>
        <input
          type="text"
          value={configuration.name}
          onChange={(e) => setConfiguration(prev => ({ ...prev, name: e.target.value }))}
          placeholder={isRtl ? 'أدخل اسم التقرير...' : 'Enter report name...'}
          className="w-full px-4 py-2 bg-surface-container-high rounded-xl text-on-surface border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {/* Date Range */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-on-surface mb-2">
            {isRtl ? 'تاريخ البدء' : 'Start Date'}
          </label>
          <input
            type="date"
            value={configuration.startDate.toISOString().split('T')[0]}
            onChange={(e) => setConfiguration(prev => ({ ...prev, startDate: new Date(e.target.value) }))}
            className="w-full px-4 py-2 bg-surface-container-high rounded-xl text-on-surface border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-on-surface mb-2">
            {isRtl ? 'تاريخ الانتهاء' : 'End Date'}
          </label>
          <input
            type="date"
            value={configuration.endDate.toISOString().split('T')[0]}
            onChange={(e) => setConfiguration(prev => ({ ...prev, endDate: new Date(e.target.value) }))}
            className="w-full px-4 py-2 bg-surface-container-high rounded-xl text-on-surface border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      {/* Metrics Selection */}
      <div>
        <label className="block text-sm font-medium text-on-surface mb-2">
          {isRtl ? 'المقاييس' : 'Metrics'}
        </label>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {AVAILABLE_METRICS.map((metric) => (
            <div
              key={metric.id}
              onClick={() => toggleMetric(metric.id)}
              className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                configuration.metrics.includes(metric.id)
                  ? 'bg-primary/10 border-primary text-primary'
                  : 'bg-surface-container-low border-outline-variant/10 hover:bg-surface-container-high'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                  configuration.metrics.includes(metric.id)
                    ? 'bg-primary border-primary'
                    : 'border-on-surface-variant'
                }`}>
                  {configuration.metrics.includes(metric.id) && (
                    <span className="material-symbols-outlined text-xs text-on-primary">check</span>
                  )}
                </span>
                <span className="text-sm font-medium">{metric.name}</span>
              </div>
              <span className="text-xs opacity-60 ml-6 capitalize">{metric.category}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Generate Button */}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setConfiguration({
              name: '',
              description: '',
              period: 'monthly',
              startDate: new Date(new Date().setMonth(new Date().getMonth() - 1)),
              endDate: new Date(),
              metrics: [],
              filters: {},
              groupBy: 'date',
              sortBy: 'date_desc',
              format: 'table'
            });
            setReportData(null);
            setShowPreview(false);
          }}
        >
          {isRtl ? 'إعادة تعيين' : 'Reset'}
        </Button>
        <Button
          onClick={generateReport}
          disabled={configuration.metrics.length === 0}
          className="bg-primary text-on-primary"
        >
          <span className="material-symbols-outlined">assessment</span>
          {isRtl ? 'إنشاء التقرير' : 'Generate Report'}
        </Button>
      </div>

      {/* Report Preview */}
      {showPreview && reportData && (
        <div className="bg-surface-container-low rounded-xl p-6 border border-outline-variant/10">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-lg text-on-surface">
              {isRtl ? 'معاينة التقرير' : 'Report Preview'}
            </h3>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => {}}>
                <span className="material-symbols-outlined">download</span>
                PDF
              </Button>
              <Button variant="ghost" size="sm" onClick={() => {}}>
                <span className="material-symbols-outlined">table</span>
                Excel
              </Button>
            </div>
          </div>
          
          <div className="bg-surface-container-high rounded-lg p-4">
            <pre className="text-sm text-on-surface overflow-x-auto">
              {JSON.stringify(reportData, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
