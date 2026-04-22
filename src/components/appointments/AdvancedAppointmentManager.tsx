import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { collection, query, where, orderBy, getDocs, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: Timestamp;
  time: string;
  duration: number;
  type: 'in-person' | 'video' | 'phone';
  status: 'scheduled' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
  reason: string;
  notes?: string;
  paymentStatus: 'pending' | 'paid' | 'refunded';
  waitlistPosition?: number;
  rescheduleCount: number;
  reminders: AppointmentReminder[];
  createdAt: Timestamp;
}

interface AppointmentReminder {
  id: string;
  type: 'email' | 'sms' | 'push';
  scheduled: Timestamp;
  sent: boolean;
  sentAt?: Timestamp;
}

interface WaitlistEntry {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  requestedDate: Timestamp;
  preferredTime: string;
  duration: number;
  type: 'in-person' | 'video' | 'phone';
  reason: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'active' | 'offered' | 'accepted' | 'declined' | 'cancelled';
  offeredAt?: Timestamp;
  expiresAt?: Timestamp;
  createdAt: Timestamp;
}

interface TimeSlot {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  available: boolean;
  appointmentId?: string;
}

export function AdvancedAppointmentManager() {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntry[]>([]);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'timeline'>('list');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const isDoctor = user?.role === 'doctor';
  const isPatient = user?.role === 'patient';

  useEffect(() => {
    loadAppointmentData();
  }, [user?.uid, selectedDate, filterStatus]);

  const loadAppointmentData = async () => {
    if (!user?.uid) return;

    setLoading(true);
    try {
      // Load appointments
      let appointmentsQuery = query(
        collection(db, 'appointments'),
        orderBy('date', 'desc')
      );

      if (isDoctor) {
        appointmentsQuery = query(
          collection(db, 'appointments'),
          where('doctorId', '==', user.uid),
          orderBy('date', 'desc')
        );
      } else if (isPatient) {
        appointmentsQuery = query(
          collection(db, 'appointments'),
          where('patientId', '==', user.uid),
          orderBy('date', 'desc')
        );
      }

      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      const appointmentsList = appointmentsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Appointment[];

      // Filter appointments
      const filteredAppointments = filterStatus === 'all' 
        ? appointmentsList 
        : appointmentsList.filter(apt => apt.status === filterStatus);

      setAppointments(filteredAppointments);

      // Load waitlist entries
      const waitlistQuery = query(
        collection(db, 'waitlist'),
        where('status', '==', 'active'),
        orderBy('priority', 'desc'),
        orderBy('createdAt', 'asc')
      );

      const waitlistSnapshot = await getDocs(waitlistQuery);
      const waitlistList = waitlistSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as WaitlistEntry[];

      setWaitlistEntries(waitlistList);

      // Load available time slots
      await loadAvailableSlots();
    } catch (error) {
      console.error('Error loading appointment data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableSlots = async () => {
    try {
      // Generate available slots for the selected date
      const slots: TimeSlot[] = [];
      const dateStr = selectedDate.toISOString().split('T')[0];
      
      // Generate slots from 9 AM to 5 PM, every 30 minutes
      for (let hour = 9; hour < 17; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
          const startTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
          const endTime = `${(hour + Math.floor((minute + 30) / 60)).toString().padStart(2, '0')}:${((minute + 30) % 60).toString().padStart(2, '0')}`;
          
          slots.push({
            id: `slot_${dateStr}_${startTime}`,
            doctorId: user?.uid || '',
            date: dateStr,
            startTime,
            endTime,
            duration: 30,
            available: Math.random() > 0.3 // Simulate availability
          });
        }
      }
      
      setAvailableSlots(slots);
    } catch (error) {
      console.error('Error loading available slots:', error);
    }
  };

  const confirmAppointment = async (appointmentId: string) => {
    try {
      const appointmentRef = doc(db, 'appointments', appointmentId);
      await updateDoc(appointmentRef, {
        status: 'confirmed',
        updatedAt: Timestamp.now()
      });

      // Update local state
      setAppointments(prev => prev.map(apt => 
        apt.id === appointmentId 
          ? { ...apt, status: 'confirmed' as const }
          : apt
      ));

      // Send confirmation notification
      await sendAppointmentNotification(appointmentId, 'confirmed');
    } catch (error) {
      console.error('Error confirming appointment:', error);
    }
  };

  const cancelAppointment = async (appointmentId: string, reason?: string) => {
    try {
      const appointmentRef = doc(db, 'appointments', appointmentId);
      await updateDoc(appointmentRef, {
        status: 'cancelled',
        cancellationReason: reason,
        cancelledAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      });

      // Update local state
      setAppointments(prev => prev.map(apt => 
        apt.id === appointmentId 
          ? { ...apt, status: 'cancelled' as const }
          : apt
      ));

      // Offer slot to waitlist
      await offerSlotToWaitlist(appointmentId);

      // Send cancellation notification
      await sendAppointmentNotification(appointmentId, 'cancelled');
    } catch (error) {
      console.error('Error cancelling appointment:', error);
    }
  };

  const rescheduleAppointment = async (appointmentId: string, newDate: Date, newTime: string) => {
    try {
      const appointmentRef = doc(db, 'appointments', appointmentId);
      await updateDoc(appointmentRef, {
        date: Timestamp.fromDate(newDate),
        time: newTime,
        status: 'scheduled',
        rescheduleCount: appointments.find(apt => apt.id === appointmentId)?.rescheduleCount + 1,
        lastRescheduleAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      });

      // Update local state
      setAppointments(prev => prev.map(apt => 
        apt.id === appointmentId 
          ? { 
              ...apt, 
              date: Timestamp.fromDate(newDate), 
              time: newTime,
              status: 'scheduled' as const,
              rescheduleCount: apt.rescheduleCount + 1
            }
          : apt
      ));

      setShowRescheduleModal(false);
      setSelectedAppointment(null);

      // Send reschedule notification
      await sendAppointmentNotification(appointmentId, 'rescheduled');
    } catch (error) {
      console.error('Error rescheduling appointment:', error);
    }
  };

  const offerSlotToWaitlist = async (appointmentId: string) => {
    try {
      const appointment = appointments.find(apt => apt.id === appointmentId);
      if (!appointment) return;

      // Find first eligible waitlist entry
      const eligibleEntry = waitlistEntries.find(entry => 
        entry.doctorId === appointment.doctorId && 
        entry.status === 'active'
      );

      if (eligibleEntry) {
        const waitlistRef = doc(db, 'waitlist', eligibleEntry.id);
        await updateDoc(waitlistRef, {
          status: 'offered',
          offeredAt: Timestamp.now(),
          expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)), // 24 hours
          offeredAppointmentId: appointmentId,
          updatedAt: Timestamp.now()
        });

        // Send offer notification
        await sendWaitlistNotification(eligibleEntry.id, 'offered');
      }
    } catch (error) {
      console.error('Error offering slot to waitlist:', error);
    }
  };

  const sendAppointmentNotification = async (appointmentId: string, action: string) => {
    // In production, implement notification sending
    console.log(`Sending ${action} notification for appointment ${appointmentId}`);
  };

  const sendWaitlistNotification = async (waitlistId: string, action: string) => {
    // In production, implement notification sending
    console.log(`Sending ${action} notification for waitlist entry ${waitlistId}`);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'text-success bg-success/10';
      case 'scheduled': return 'text-primary bg-primary/10';
      case 'in-progress': return 'text-warning bg-warning/10';
      case 'completed': return 'text-tertiary bg-tertiary/10';
      case 'cancelled': return 'text-error bg-error/10';
      case 'no-show': return 'text-error bg-error/10';
      default: return 'text-on-surface-variant bg-surface-container-high';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'video': return 'videocam';
      case 'phone': return 'phone';
      case 'in-person': return 'person';
      default: return 'event';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'text-error';
      case 'high': return 'text-warning';
      case 'medium': return 'text-primary';
      case 'low': return 'text-tertiary';
      default: return 'text-on-surface-variant';
    }
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes} ${isRtl ? 'دقيقة' : 'min'}`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours} ${isRtl ? 'ساعة' : 'hr'} ${mins > 0 ? `${mins} ${isRtl ? 'دقيقة' : 'min'}` : ''}`;
  };

  const AppointmentCard = ({ appointment }: { appointment: Appointment }) => {
    const appointmentDate = appointment.date.toDate();
    const isToday = appointmentDate.toDateString() === new Date().toDateString();
    const isPast = appointmentDate < new Date();
    const canReschedule = appointment.status === 'scheduled' || appointment.status === 'confirmed';

    return (
      <div className={`bg-surface-container-low rounded-xl p-4 border border-outline-variant/10 ${
        isPast && appointment.status !== 'completed' ? 'opacity-60' : ''
      }`}>
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-outlined text-sm">
                {getTypeIcon(appointment.type)}
              </span>
              <h4 className="font-bold text-on-surface">
                {isDoctor ? appointment.patientName : appointment.doctorName}
              </h4>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                {appointment.status}
              </span>
            </div>
            
            <div className="flex items-center gap-4 text-sm text-on-surface-variant">
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">calendar_today</span>
                <span>
                  {isToday ? (isRtl ? 'اليوم' : 'Today') : appointmentDate.toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">schedule</span>
                <span>{appointment.time}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">timer</span>
                <span>{formatDuration(appointment.duration)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {appointment.paymentStatus === 'pending' && (
              <span className="text-xs text-warning font-medium">
                {isRtl ? 'دفع معلق' : 'Payment pending'}
              </span>
            )}
            {appointment.rescheduleCount > 0 && (
              <span className="text-xs text-on-surface-40">
                {isRtl ? 'إعادة جدولة' : 'Rescheduled'} {appointment.rescheduleCount}x
              </span>
            )}
          </div>
        </div>

        <p className="text-sm text-on-surface mb-3 line-clamp-2">
          {appointment.reason}
        </p>

        {appointment.waitlistPosition && (
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-xs text-warning">people</span>
            <span className="text-xs text-warning font-medium">
              {isRtl ? 'مركز #' : 'Waitlist #'}{appointment.waitlistPosition}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {appointment.reminders.filter(r => r.sent).length > 0 && (
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs text-success">notifications_active</span>
                <span className="text-xs text-success">
                  {appointment.reminders.filter(r => r.sent).length} {isRtl ? 'تذكير' : 'reminders'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isDoctor && appointment.status === 'scheduled' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => confirmAppointment(appointment.id)}
              >
                {isRtl ? 'تأكيد' : 'Confirm'}
              </Button>
            )}
            
            {canReschedule && !isPast && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelectedAppointment(appointment);
                  setShowRescheduleModal(true);
                }}
              >
                {isRtl ? 'إعادة جدولة' : 'Reschedule'}
              </Button>
            )}
            
            {(appointment.status === 'scheduled' || appointment.status === 'confirmed') && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  const reason = prompt(isRtl ? 'سبب الإلغاء:' : 'Cancellation reason:');
                  if (reason !== null) {
                    cancelAppointment(appointment.id, reason);
                  }
                }}
              >
                {isRtl ? 'إلغاء' : 'Cancel'}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const WaitlistCard = ({ entry }: { entry: WaitlistEntry }) => {
    const expiresAt = entry.expiresAt?.toDate();
    const isExpiringSoon = expiresAt && (expiresAt.getTime() - Date.now()) < 4 * 60 * 60 * 1000; // 4 hours

    return (
      <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="font-bold text-on-surface">{entry.patientName}</h4>
              <span className={`text-sm font-medium ${getPriorityColor(entry.priority)}`}>
                {entry.priority}
              </span>
              {isExpiringSoon && (
                <span className="text-xs text-warning font-medium">
                  {isRtl ? 'ينتهي قريباً' : 'Expiring soon'}
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-4 text-sm text-on-surface-variant">
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">calendar_today</span>
                <span>{entry.requestedDate.toDate().toLocaleDateString()}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">schedule</span>
                <span>{entry.preferredTime}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">timer</span>
                <span>{formatDuration(entry.duration)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                // Offer appointment slot
                console.log('Offering slot to waitlist entry:', entry.id);
              }}
            >
              {isRtl ? 'عرض موعد' : 'Offer Slot'}
            </Button>
          </div>
        </div>

        <p className="text-sm text-on-surface mb-2 line-clamp-2">
          {entry.reason}
        </p>

        {entry.offeredAt && (
          <div className="text-xs text-on-surface-40">
            {isRtl ? 'عرض في' : 'Offered at'} {entry.offeredAt.toDate().toLocaleString()}
            {expiresAt && ` • ${isRtl ? 'ينتهي' : 'Expires'} ${expiresAt.toLocaleString()}`}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" height={80} />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <LoadingSkeleton key={i} variant="card" height={120} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-on-surface">
            {isRtl ? 'إدارة المواعيد المتقدمة' : 'Advanced Appointment Management'}
          </h1>
          <p className="text-on-surface-variant mt-1">
            {isRtl ? 'إدارة المواعيد، القائمة الانتظارية، وإعادة الجدولة' : 'Manage appointments, waitlist, and rescheduling'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-surface-container-high rounded-lg text-sm font-medium text-on-surface border border-outline-variant/10"
          >
            <option value="all">{isRtl ? 'الكل' : 'All'}</option>
            <option value="scheduled">{isRtl ? 'مجدول' : 'Scheduled'}</option>
            <option value="confirmed">{isRtl ? 'مؤكد' : 'Confirmed'}</option>
            <option value="completed">{isRtl ? 'مكتمل' : 'Completed'}</option>
            <option value="cancelled">{isRtl ? 'ملغي' : 'Cancelled'}</option>
          </select>

          <div className="flex items-center bg-surface-container-high rounded-lg border border-outline-variant/10">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('list')}
              className={viewMode === 'list' ? 'bg-primary/10 text-primary' : ''}
            >
              <span className="material-symbols-outlined">list</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('calendar')}
              className={viewMode === 'calendar' ? 'bg-primary/10 text-primary' : ''}
            >
              <span className="material-symbols-outlined">calendar_month</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setViewMode('timeline')}
              className={viewMode === 'timeline' ? 'bg-primary/10 text-primary' : ''}
            >
              <span className="material-symbols-outlined">timeline</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-on-surface-variant font-medium">
              {isRtl ? 'المواعيد اليوم' : "Today's Appointments"}
            </span>
            <span className="material-symbols-outlined text-primary">today</span>
          </div>
          <div className="text-2xl font-black text-on-surface">
            {appointments.filter(apt => 
              apt.date.toDate().toDateString() === new Date().toDateString()
            ).length}
          </div>
        </div>

        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-on-surface-variant font-medium">
              {isRtl ? 'في الانتظار' : 'On Waitlist'}
            </span>
            <span className="material-symbols-outlined text-warning">people</span>
          </div>
          <div className="text-2xl font-black text-on-surface">
            {waitlistEntries.length}
          </div>
        </div>

        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-on-surface-variant font-medium">
              {isRtl ? 'مؤكدة' : 'Confirmed'}
            </span>
            <span className="material-symbols-outlined text-success">check_circle</span>
          </div>
          <div className="text-2xl font-black text-on-surface">
            {appointments.filter(apt => apt.status === 'confirmed').length}
          </div>
        </div>

        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-on-surface-variant font-medium">
              {isRtl ? 'إعادة الجدولة' : 'Reschedules'}
            </span>
            <span className="material-symbols-outlined text-tertiary">event_repeat</span>
          </div>
          <div className="text-2xl font-black text-on-surface">
            {appointments.reduce((sum, apt) => sum + apt.rescheduleCount, 0)}
          </div>
        </div>
      </div>

      {/* Appointments List */}
      <div className="space-y-4">
        <h3 className="font-black text-lg text-on-surface">
          {isRtl ? 'المواعيد' : 'Appointments'}
        </h3>

        {appointments.length === 0 ? (
          <div className="text-center py-12">
            <span className="material-symbols-outlined text-4xl text-on-surface/20 mb-2">event</span>
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              {isRtl ? 'لا توجد مواعيد' : 'No appointments'}
            </p>
          </div>
        ) : (
          appointments.map((appointment) => (
            <AppointmentCard key={appointment.id} appointment={appointment} />
          ))
        )}
      </div>

      {/* Waitlist */}
      {isDoctor && waitlistEntries.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-black text-lg text-on-surface">
            {isRtl ? 'قائمة الانتظار' : 'Waitlist'}
          </h3>

          <div className="space-y-3">
            {waitlistEntries.map((entry) => (
              <WaitlistCard key={entry.id} entry={entry} />
            ))}
          </div>
        </div>
      )}

      {/* Available Time Slots */}
      {isDoctor && (
        <div className="space-y-4">
          <h3 className="font-black text-lg text-on-surface">
            {isRtl ? 'الأوقات المتاحة' : 'Available Time Slots'}
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {availableSlots.map((slot) => (
              <div
                key={slot.id}
                className={`p-3 rounded-lg text-center cursor-pointer transition-colors ${
                  slot.available
                    ? 'bg-success/10 text-success hover:bg-success/20'
                    : 'bg-surface-container-high text-on-surface-40 cursor-not-allowed'
                }`}
                onClick={() => {
                  if (slot.available) {
                    console.log('Booking slot:', slot);
                  }
                }}
              >
                <div className="text-sm font-medium">{slot.startTime}</div>
                <div className="text-xs opacity-70">{formatDuration(slot.duration)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
