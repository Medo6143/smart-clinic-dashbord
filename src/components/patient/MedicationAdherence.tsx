import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { collection, query, orderBy, getDocs, Timestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  instructions: string;
  startDate: Timestamp;
  endDate?: Timestamp;
  prescribedBy: string;
  active: boolean;
  reminders: MedicationReminder[];
  adherence: {
    taken: number;
    missed: number;
    scheduled: number;
    rate: number;
  };
}

interface MedicationReminder {
  id: string;
  time: string;
  taken: boolean;
  takenAt?: Timestamp;
  notes?: string;
}

interface AdherenceStats {
  overallRate: number;
  todayTaken: number;
  todayMissed: number;
  todayTotal: number;
  weekRate: number;
  monthRate: number;
  streak: number;
}

export function MedicationAdherence() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [adherenceStats, setAdherenceStats] = useState<AdherenceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMedication, setSelectedMedication] = useState<Medication | null>(null);

  useEffect(() => {
    loadMedicationData();
  }, [user?.uid]);

  const loadMedicationData = async () => {
    if (!user?.uid) return;

    setLoading(true);
    try {
      // Load medications
      const medicationsQuery = query(
        collection(db, 'users', user.uid, 'medications'),
        orderBy('startDate', 'desc')
      );

      const querySnapshot = await getDocs(medicationsQuery);
      const meds = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Medication[];

      setMedications(meds);

      // Calculate adherence stats
      const stats = calculateAdherenceStats(meds);
      setAdherenceStats(stats);
    } catch (error) {
      console.error('Error loading medication data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateAdherenceStats = (meds: Medication[]): AdherenceStats => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let todayTaken = 0;
    let todayMissed = 0;
    let todayTotal = 0;
    let totalTaken = 0;
    let totalScheduled = 0;
    let weekTaken = 0;
    let weekScheduled = 0;
    let monthTaken = 0;
    let monthScheduled = 0;

    const oneWeekAgo = new Date(today);
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const oneMonthAgo = new Date(today);
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    meds.forEach(med => {
      if (!med.active) return;

      med.reminders.forEach(reminder => {
        const reminderDate = reminder.takenAt?.toDate();
        if (!reminderDate) return;

        totalScheduled++;
        if (reminder.taken) {
          totalTaken++;
        }

        // Today's stats
        if (reminderDate >= today) {
          todayTotal++;
          if (reminder.taken) {
            todayTaken++;
          } else {
            todayMissed++;
          }
        }

        // Week stats
        if (reminderDate >= oneWeekAgo) {
          weekScheduled++;
          if (reminder.taken) {
            weekTaken++;
          }
        }

        // Month stats
        if (reminderDate >= oneMonthAgo) {
          monthScheduled++;
          if (reminder.taken) {
            monthTaken++;
          }
        }
      });
    });

    const overallRate = totalScheduled > 0 ? (totalTaken / totalScheduled) * 100 : 0;
    const weekRate = weekScheduled > 0 ? (weekTaken / weekScheduled) * 100 : 0;
    const monthRate = monthScheduled > 0 ? (monthTaken / monthScheduled) * 100 : 0;

    // Calculate streak (consecutive days with 100% adherence)
    const streak = calculateStreak(meds);

    return {
      overallRate,
      todayTaken,
      todayMissed,
      todayTotal,
      weekRate,
      monthRate,
      streak
    };
  };

  const calculateStreak = (meds: Medication[]): number => {
    // Simplified streak calculation
    // In production, implement proper streak logic
    return 7;
  };

  const markMedicationTaken = async (medicationId: string, reminderId: string) => {
    if (!user?.uid) return;

    try {
      const medicationRef = doc(db, 'users', user.uid, 'medications', medicationId);
      
      // Update medication reminders
      const updatedMedications = medications.map(med => {
        if (med.id === medicationId) {
          const updatedReminders = med.reminders.map(reminder => {
            if (reminder.id === reminderId) {
              return {
                ...reminder,
                taken: true,
                takenAt: Timestamp.now()
              };
            }
            return reminder;
          });

          // Recalculate adherence
          const taken = updatedReminders.filter(r => r.taken).length;
          const scheduled = updatedReminders.length;
          const rate = scheduled > 0 ? (taken / scheduled) * 100 : 0;

          return {
            ...med,
            reminders: updatedReminders,
            adherence: {
              taken,
              missed: scheduled - taken,
              scheduled,
              rate
            }
          };
        }
        return med;
      });

      setMedications(updatedMedications);

      // Update Firestore
      const updatedMed = updatedMedications.find(m => m.id === medicationId);
      if (updatedMed) {
        await updateDoc(medicationRef, {
          reminders: updatedMed.reminders,
          adherence: updatedMed.adherence
        });
      }

      // Recalculate stats
      const stats = calculateAdherenceStats(updatedMedications);
      setAdherenceStats(stats);
    } catch (error) {
      console.error('Error marking medication as taken:', error);
    }
  };

  const getAdherenceColor = (rate: number) => {
    if (rate >= 90) return 'text-success';
    if (rate >= 75) return 'text-warning';
    return 'text-error';
  };

  const getAdherenceIcon = (rate: number) => {
    if (rate >= 90) return 'check_circle';
    if (rate >= 75) return 'warning';
    return 'error';
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const MedicationCard = ({ medication }: { medication: Medication }) => {
    const todayReminders = medication.reminders.filter(reminder => {
      const reminderDate = reminder.takenAt?.toDate();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return reminderDate && reminderDate >= today;
    });

    return (
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h4 className="font-bold text-on-surface">{medication.name}</h4>
            <p className="text-sm text-on-surface-variant">{medication.dosage} - {medication.frequency}</p>
            <p className="text-xs text-on-surface/40 mt-1">
              {isRtl ? 'وصفة طبية من' : 'Prescribed by'} Dr. {medication.prescribedBy}
            </p>
          </div>
          
          <div className="text-right">
            <div className="flex items-center gap-1">
              <span className={`material-symbols-outlined text-sm ${getAdherenceColor(medication.adherence.rate)}`}>
                {getAdherenceIcon(medication.adherence.rate)}
              </span>
              <span className={`text-sm font-bold ${getAdherenceColor(medication.adherence.rate)}`}>
                {medication.adherence.rate.toFixed(1)}%
              </span>
            </div>
            <p className="text-xs text-on-surface-40 mt-1">
              {medication.adherence.taken}/{medication.adherence.scheduled} {isRtl ? 'مؤخوذ' : 'taken'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-on-surface-variant uppercase tracking-widest">
            {isRtl ? 'جرعات اليوم' : "Today's Doses"}
          </p>
          
          {todayReminders.length === 0 ? (
            <p className="text-sm text-on-surface-40 italic">
              {isRtl ? 'لا توجد جرعات مجدولة اليوم' : 'No doses scheduled for today'}
            </p>
          ) : (
            <div className="space-y-2">
              {todayReminders.map((reminder) => (
                <div key={reminder.id} className="flex items-center justify-between p-2 bg-surface-container-high rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-on-surface">
                      {formatTime(reminder.time)}
                    </span>
                    {reminder.taken && reminder.takenAt && (
                      <span className="text-xs text-success font-medium">
                        ✓ {reminder.takenAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  
                  {!reminder.taken && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markMedicationTaken(medication.id, reminder.id)}
                      className="text-success hover:bg-success/10"
                    >
                      <span className="material-symbols-outlined text-sm">check</span>
                      {isRtl ? 'تناول' : 'Take'}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {medication.instructions && (
          <div className="mt-3 pt-3 border-t border-outline-variant/10">
            <p className="text-xs text-on-surface-40">
              <span className="font-medium">{isRtl ? 'تعليمات:' : 'Instructions:'}</span> {medication.instructions}
            </p>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" height={120} />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={100} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Adherence Stats */}
      {adherenceStats && (
        <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10">
          <h3 className="font-black text-lg text-on-surface mb-4">
            {isRtl ? 'نظرة عامة على الالتزام' : 'Adherence Overview'}
          </h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-black text-on-surface mb-1">
                {adherenceStats.overallRate.toFixed(1)}%
              </div>
              <p className="text-xs text-on-surface-variant font-medium">
                {isRtl ? 'الإجمالي' : 'Overall'}
              </p>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-black text-success mb-1">
                {adherenceStats.todayTaken}/{adherenceStats.todayTotal}
              </div>
              <p className="text-xs text-on-surface-variant font-medium">
                {isRtl ? 'اليوم' : 'Today'}
              </p>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-black text-on-surface mb-1">
                {adherenceStats.weekRate.toFixed(1)}%
              </div>
              <p className="text-xs text-on-surface-variant font-medium">
                {isRtl ? 'هذا الأسبوع' : 'This Week'}
              </p>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-black text-primary mb-1">
                {adherenceStats.streak}
              </div>
              <p className="text-xs text-on-surface-variant font-medium">
                {isRtl ? 'يوم متتالي' : 'Day Streak'}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-on-surface-variant font-medium">
                {isRtl ? 'معدل الالتزام اليومي' : "Today's Adherence"}
              </span>
              <span className={`font-bold ${getAdherenceColor(adherenceStats.overallRate)}`}>
                {adherenceStats.todayTotal > 0 
                  ? ((adherenceStats.todayTaken / adherenceStats.todayTotal) * 100).toFixed(1)
                  : 0}%
              </span>
            </div>
            <div className="w-full bg-surface-container-high rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all duration-300 ${
                  adherenceStats.overallRate >= 90 ? 'bg-success' :
                  adherenceStats.overallRate >= 75 ? 'bg-warning' :
                  'bg-error'
                }`}
                style={{
                  width: `${adherenceStats.todayTotal > 0 
                    ? (adherenceStats.todayTaken / adherenceStats.todayTotal) * 100 
                    : 0}%`
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Medications List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-on-surface">
            {isRtl ? 'الأدوية النشطة' : 'Active Medications'}
          </h3>
          <Button variant="ghost" size="sm">
            <span className="material-symbols-outlined">add</span>
            {isRtl ? 'إضافة دواء' : 'Add Medication'}
          </Button>
        </div>

        {medications.filter(med => med.active).length === 0 ? (
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-4xl text-on-surface/20 mb-2">medication</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? 'لا توجد أدوية نشطة' : 'No active medications'}
            </p>
            <p className="text-xs text-on-surface/40 mt-2">
              {isRtl ? 'ستظهر الأدوية الموصوفة هنا' : 'Your prescribed medications will appear here'}
            </p>
          </div>
        ) : (
          medications.filter(med => med.active).map((medication) => (
            <MedicationCard key={medication.id} medication={medication} />
          ))
        )}
      </div>

      {/* Medication History */}
      <div className="space-y-4">
        <h3 className="font-black text-lg text-on-surface">
          {isRtl ? 'سجل الأدوية' : 'Medication History'}
        </h3>

        {medications.filter(med => !med.active).length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-on-surface-40">
              {isRtl ? 'لا يوجد سجل أدوية سابق' : 'No previous medication history'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {medications.filter(med => !med.active).map((medication) => (
              <div key={medication.id} className="p-3 bg-surface-container-high rounded-lg opacity-60">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-on-surface">{medication.name}</h4>
                    <p className="text-xs text-on-surface-variant">
                      {medication.dosage} • {isRtl ? 'انتهى' : 'Completed'} {medication.endDate?.toDate().toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium text-success">
                      {medication.adherence.rate.toFixed(1)}% {isRtl ? 'التزام' : 'adherence'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
