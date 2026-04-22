import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, orderBy, limit, Timestamp, getDocs } from 'firebase/firestore';
import type { QuerySnapshot, DocumentData } from 'firebase/firestore';
import { Collections } from '@/constants/collections';
import type { Appointment } from '@/domain/entities/Appointment';

export function useDashboardStats(clinicId: string | null) {
  const [stats, setStats] = useState({
    todayPatients: 0,
    totalBookings: 0,
    monthlyRevenue: 0,
    satisfaction: 4.9,
    weeklyRevenue: [0, 0, 0, 0] as number[],
    demographics: { male: 0, female: 0, other: 0 }
  });
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clinicId) {
      setLoading(false);
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // 1. Unified Finance & Appointment listener
    const apptsQuery = query(
      collection(db, Collections.APPOINTMENTS),
      where('clinicId', '==', clinicId)
    );

    const financeQuery = query(
      collection(db, 'finance'),
      where('clinicId', '==', clinicId)
    );

    let unsubAppts: () => void;
    let unsubFinance: () => void;

    const processStats = (apptsSnap: QuerySnapshot<DocumentData>, financeSnap: QuerySnapshot<DocumentData>) => {
      let todayCount = 0;
      let totalCount = 0;
      let revenue = 0;
      let males = 0;
      let females = 0;
      const weekly = [0, 0, 0, 0];

      // Process Appointments for counts and demographics
      apptsSnap.forEach((docSnap: any) => {
        const data = docSnap.data();
        const date = data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date);
        
        totalCount++;
        if (date >= today) todayCount++;

        if (data.patientGender === 'male') males++;
        else if (data.patientGender === 'female') females++;
      });

      // Process Finance for real revenue and trends
      financeSnap.forEach((docSnap: any) => {
        const data = docSnap.data();
        const date = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(data.date);
        
        if (date >= startOfMonth) {
          revenue += data.amount;
        }

        const diffDays = Math.floor((today.getTime() - date.getTime()) / (1000 * 3600 * 24));
        const weekIndex = Math.floor(diffDays / 7);
        if (weekIndex >= 0 && weekIndex < 4) {
          weekly[3 - weekIndex] += data.amount;
        }
      });

      setStats({
        todayPatients: todayCount,
        totalBookings: totalCount,
        monthlyRevenue: revenue,
        satisfaction: 4.9,
        weeklyRevenue: weekly,
        demographics: { 
          male: males ? Math.round((males/(males+females))*100) : 45, 
          female: females ? Math.round((females/(males+females))*100) : 55, 
          other: 0 
        }
      });
      setLoading(false);
    };

    // Synchronized loading for first time
    const init = async () => {
      const [apptsInitial, financeInitial] = await Promise.all([
        getDocs(apptsQuery),
        getDocs(financeQuery)
      ]);
      processStats(apptsInitial, financeInitial);

      // Setup listeners
      unsubAppts = onSnapshot(apptsQuery, (aS) => {
        getDocs(financeQuery).then(fS => processStats(aS, fS));
      });
      unsubFinance = onSnapshot(financeQuery, (fS) => {
        getDocs(apptsQuery).then(aS => processStats(aS, fS));
      });
    };

    init();

    // 2. Separate query for upcoming queue
    const queueQ = query(
      collection(db, Collections.APPOINTMENTS),
      where('clinicId', '==', clinicId),
      where('date', '>=', today.toISOString().split('T')[0]),
      orderBy('date', 'asc'),
      limit(5)
    );

    const unsubscribeQueue = onSnapshot(queueQ, (snapshot) => {
      const appts: Appointment[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        appts.push({
          id: docSnap.id,
          ...data,
          date: data.date 
        } as Appointment);
      });
      setUpcomingAppointments(appts);
    });

    return () => {
      if (unsubAppts) unsubAppts();
      if (unsubFinance) unsubFinance();
      unsubscribeQueue();
    };
  }, [clinicId]);

  return { stats, upcomingAppointments, loading };
}
