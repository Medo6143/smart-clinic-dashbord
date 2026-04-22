import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, Timestamp, orderBy } from 'firebase/firestore';

export type AppointmentHookStatus =
  | 'pending'
  | 'pending_payment'
  | 'pending_approval'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  date: string; // ISO string
  time: string; // HH:mm
  slotTime?: string;
  status: AppointmentHookStatus;
  type: 'online' | 'offline';
  consultationMode?: 'online' | 'offline';
  priority: 'normal' | 'urgent' | 'emergency';
  meetLink?: string | null;
  paymentStatus?: string;
  amount?: number;
  paymentDeadlineAt?: string | null;
  symptoms?: string | null;
  rejectionReason?: string | null;
  notes?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createdAt: any;
}

export function useAppointments(clinicId: string | null) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clinicId) {
      setAppointments([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'appointments'),
      where('clinicId', '==', clinicId),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const results: Appointment[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data();
        // Convert Firestore Timestamp to ISO string for date
        let dateStr = "";
        if (raw.date && typeof raw.date.toDate === "function") {
          dateStr = raw.date.toDate().toISOString();
        } else if (typeof raw.date === "string") {
          dateStr = raw.date;
        }
        // Use slotTime as time fallback
        const time = raw.slotTime || raw.time || "";
        results.push({
          id: docSnap.id,
          ...raw,
          date: dateStr,
          time,
          slotTime: raw.slotTime || "",
        } as Appointment);
      });
      setAppointments(results);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError('فشل في جلب المواعيد');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [clinicId]);

  const addAppointment = async (data: Omit<Appointment, 'id' | 'createdAt'>) => {
    try {
      await addDoc(collection(db, 'appointments'), {
        ...data,
        createdAt: Timestamp.now(),
      });
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const updateStatus = async (id: string, status: AppointmentHookStatus) => {
    try {
      const docRef = doc(db, 'appointments', id);
      await updateDoc(docRef, { status });
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  return { appointments, loading, error, addAppointment, updateStatus };
}
