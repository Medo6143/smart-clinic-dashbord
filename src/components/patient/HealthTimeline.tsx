import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { collection, query, orderBy, limit, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface HealthEvent {
  id: string;
  type: 'appointment' | 'prescription' | 'lab_result' | 'vital_signs' | 'symptom' | 'medication';
  title: string;
  description: string;
  date: Timestamp;
  doctor?: string;
  status?: 'completed' | 'pending' | 'critical' | 'normal';
  attachments?: string[];
  metadata?: {
    bloodPressure?: string;
    weight?: number;
    temperature?: number;
    notes?: string;
  };
}

interface HealthMetrics {
  bloodPressure: {
    systolic: number;
    diastolic: number;
    trend: 'up' | 'down' | 'stable';
  };
  weight: {
    value: number;
    trend: 'up' | 'down' | 'stable';
  };
  temperature: {
    value: number;
    trend: 'up' | 'down' | 'stable';
  };
  heartRate: {
    value: number;
    trend: 'up' | 'down' | 'stable';
  };
}

export function HealthTimeline() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [healthEvents, setHealthEvents] = useState<HealthEvent[]>([]);
  const [healthMetrics, setHealthMetrics] = useState<HealthMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');

  useEffect(() => {
    loadHealthData();
  }, [user?.uid, selectedFilter]);

  const loadHealthData = async () => {
    if (!user?.uid) return;

    setLoading(true);
    try {
      // Load health events
      const eventsQuery = query(
        collection(db, 'users', user.uid, 'healthEvents'),
        orderBy('date', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(eventsQuery);
      const events = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as HealthEvent[];

      // Filter events based on selected filter
      const filteredEvents = selectedFilter === 'all' 
        ? events 
        : events.filter(event => event.type === selectedFilter);

      setHealthEvents(filteredEvents);

      // Load latest health metrics
      const metricsQuery = query(
        collection(db, 'users', user.uid, 'healthMetrics'),
        orderBy('date', 'desc'),
        limit(1)
      );

      const metricsSnapshot = await getDocs(metricsQuery);
      if (!metricsSnapshot.empty) {
        setHealthMetrics(metricsSnapshot.docs[0].data() as HealthMetrics);
      }
    } catch (error) {
      console.error('Error loading health data:', error);
    } finally {
      setLoading(false);
    }
  };

  const addHealthEvent = async (event: Omit<HealthEvent, 'id' | 'date'>) => {
    if (!user?.uid) return;

    const newEvent: HealthEvent = {
      ...event,
      id: `event_${Date.now()}`,
      date: Timestamp.now()
    };

    // Add to Firestore
    // In production, implement proper Firestore write
    console.log('Adding health event:', newEvent);
    
    // Update local state
    setHealthEvents(prev => [newEvent, ...prev]);
  };

  const getEventIcon = (type: HealthEvent['type']) => {
    switch (type) {
      case 'appointment': return 'calendar_month';
      case 'prescription': return 'medication';
      case 'lab_result': return 'lab_profile';
      case 'vital_signs': return 'monitor_heart';
      case 'symptom': return 'sick';
      case 'medication': return 'pill';
      default: return 'medical_information';
    }
  };

  const getEventColor = (type: HealthEvent['type'], status?: string) => {
    if (status === 'critical') return 'border-l-error bg-error/5';
    if (status === 'pending') return 'border-l-amber-500 bg-amber-50';
    
    switch (type) {
      case 'appointment': return 'border-l-primary bg-primary/5';
      case 'prescription': return 'border-l-secondary bg-secondary/5';
      case 'lab_result': return 'border-l-tertiary bg-tertiary/5';
      case 'vital_signs': return 'border-l-success bg-success/5';
      case 'symptom': return 'border-l-warning bg-warning/5';
      case 'medication': return 'border-l-info bg-info/5';
      default: return 'border-l-surface-variant bg-surface-container-low';
    }
  };

  const formatDate = (timestamp: Timestamp) => {
    const date = timestamp.toDate();
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return isRtl ? 'اليوم' : 'Today';
    if (diffDays === 1) return isRtl ? 'أمس' : 'Yesterday';
    if (diffDays < 7) return `${diffDays} ${isRtl ? 'أيام' : 'days'} ago`;
    
    return date.toLocaleDateString();
  };

  const MetricCard = ({ 
    title, 
    value, 
    unit, 
    trend, 
    icon, 
    color = 'primary' 
  }: {
    title: string;
    value: string | number;
    unit?: string;
    trend?: 'up' | 'down' | 'stable';
    icon: string;
    color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  }) => {
    const colorClasses = {
      primary: 'bg-primary/10 text-primary',
      secondary: 'bg-secondary/10 text-secondary',
      success: 'bg-success/10 text-success',
      warning: 'bg-warning/10 text-warning',
      error: 'bg-error/10 text-error'
    };

    const trendIcons = {
      up: 'trending_up',
      down: 'trending_down',
      stable: 'trending_flat'
    };

    return (
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <div className="flex items-center justify-between mb-2">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colorClasses[color]}`}>
            <span className="material-symbols-outlined text-sm">{icon}</span>
          </div>
          {trend && (
            <span className="material-symbols-outlined text-xs text-on-surface-variant">
              {trendIcons[trend]}
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-black text-on-surface">{value}</span>
          {unit && <span className="text-xs text-on-surface-variant">{unit}</span>}
        </div>
        <p className="text-xs text-on-surface-variant font-medium mt-1">{title}</p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" height={120} />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={80} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Health Metrics */}
      {healthMetrics && (
        <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
          <h3 className="font-black text-lg text-on-surface mb-4">
            {isRtl ? 'المؤشرات الحالية' : 'Current Metrics'}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              title={isRtl ? 'ضغط الدم' : 'Blood Pressure'}
              value={`${healthMetrics.bloodPressure.systolic}/${healthMetrics.bloodPressure.diastolic}`}
              unit="mmHg"
              trend={healthMetrics.bloodPressure.trend}
              icon="favorite"
              color="error"
            />
            <MetricCard
              title={isRtl ? 'الوزن' : 'Weight'}
              value={healthMetrics.weight.value}
              unit="kg"
              trend={healthMetrics.weight.trend}
              icon="monitor_weight"
              color="primary"
            />
            <MetricCard
              title={isRtl ? 'درجة الحرارة' : 'Temperature'}
              value={healthMetrics.temperature.value}
              unit="°C"
              trend={healthMetrics.temperature.trend}
              icon="thermostat"
              color="warning"
            />
            <MetricCard
              title={isRtl ? 'معدل ضربات القلب' : 'Heart Rate'}
              value={healthMetrics.heartRate.value}
              unit="bpm"
              trend={healthMetrics.heartRate.trend}
              icon="monitor_heart"
              color="error"
            />
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {[
          { value: 'all', label: isRtl ? 'الكل' : 'All' },
          { value: 'appointment', label: isRtl ? 'المواعيد' : 'Appointments' },
          { value: 'prescription', label: isRtl ? 'الوصفات' : 'Prescriptions' },
          { value: 'lab_result', label: isRtl ? 'النتائج' : 'Lab Results' },
          { value: 'vital_signs', label: isRtl ? 'العلامات الحيوية' : 'Vital Signs' },
          { value: 'symptom', label: isRtl ? 'الأعراض' : 'Symptoms' },
          { value: 'medication', label: isRtl ? 'الأدوية' : 'Medications' }
        ].map((filter) => (
          <Button
            key={filter.value}
            variant={selectedFilter === filter.value ? 'solid' : 'ghost'}
            size="sm"
            onClick={() => setSelectedFilter(filter.value)}
            className="whitespace-nowrap"
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {/* Health Timeline */}
      <div className="space-y-4">
        {healthEvents.length === 0 ? (
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-4xl text-on-surface/20 mb-2">medical_information</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? 'لا توجد سجلات صحية' : 'No health records'}
            </p>
            <p className="text-xs text-on-surface/40 mt-2">
              {isRtl ? 'ستظهر سجلاتك الصحية هنا' : 'Your health records will appear here'}
            </p>
          </div>
        ) : (
          healthEvents.map((event) => (
            <div
              key={event.id}
              className={`p-4 rounded-xl border-l-4 ${getEventColor(event.type, event.status)} bg-surface-container-low`}
            >
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  event.status === 'critical' ? 'bg-error text-on-error' :
                  event.type === 'appointment' ? 'bg-primary/10 text-primary' :
                  event.type === 'prescription' ? 'bg-secondary/10 text-secondary' :
                  'bg-tertiary/10 text-tertiary'
                }`}>
                  <span className="material-symbols-outlined text-lg">
                    {getEventIcon(event.type)}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <h4 className="font-bold text-sm text-on-surface">
                        {event.title}
                      </h4>
                      {event.doctor && (
                        <p className="text-xs text-on-surface-40 font-medium">
                          Dr. {event.doctor}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {event.status && (
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          event.status === 'critical' ? 'bg-error text-on-error' :
                          event.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                          event.status === 'completed' ? 'bg-success/10 text-success' :
                          'bg-surface-container-high text-on-surface-variant'
                        }`}>
                          {event.status}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-on-surface-variant mb-2">
                    {event.description}
                  </p>

                  {event.metadata && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {event.metadata.bloodPressure && (
                        <span className="px-2 py-1 bg-surface-container-high rounded-lg text-xs font-medium">
                          BP: {event.metadata.bloodPressure}
                        </span>
                      )}
                      {event.metadata.weight && (
                        <span className="px-2 py-1 bg-surface-container-high rounded-lg text-xs font-medium">
                          Weight: {event.metadata.weight}kg
                        </span>
                      )}
                      {event.metadata.temperature && (
                        <span className="px-2 py-1 bg-surface-container-high rounded-lg text-xs font-medium">
                          Temp: {event.metadata.temperature}°C
                        </span>
                      )}
                    </div>
                  )}

                  {event.attachments && event.attachments.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-xs text-on-surface-variant">attach_file</span>
                      <span className="text-xs text-on-surface-variant">
                        {event.attachments.length} {isRtl ? 'مرفقات' : 'attachments'}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-on-surface/30 font-medium">
                      {formatDate(event.date)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Health Event Button */}
      <div className="fixed bottom-6 right-6">
        <Button
          className="w-14 h-14 rounded-full bg-primary text-on-primary shadow-lg"
          onClick={() => {
            // Open add health event modal
            console.log('Add health event');
          }}
        >
          <span className="material-symbols-outlined">add</span>
        </Button>
      </div>
    </div>
  );
}
