import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, getDoc, getDocs, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Collections } from '@/constants/collections';

export interface Patient {
  uid: string;
  clinicId?: string;
  name: string;
  displayName?: string;
  phone: string;
  gender: 'male' | 'female';
  birthDate?: string;
  bloodType?: string;
  medicalHistory?: string;
  role: 'patient';
  createdAt: any;
}

export function usePatients(clinicId: string | null) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clinicId) {
      setPatients([]);
      setLoading(false);
      return;
    }

    // 1. Listen for patients directly linked to the clinic
    const directQuery = query(
      collection(db, Collections.USERS),
      where('role', '==', 'patient'),
      where('clinicId', '==', clinicId)
    );

    // 2. Query for appointments to catch patients linked via history
    const apptsQuery = query(
      collection(db, Collections.APPOINTMENTS),
      where('clinicId', '==', clinicId)
    );

    const unsubDirect = onSnapshot(directQuery, async (directDocs) => {
      const patientMap = new Map<string, Patient>();
      
      // First, add all direct patients
      directDocs.forEach(d => {
        const data = d.data();
        patientMap.set(d.id, {
          uid: d.id,
          ...data,
          name: data.displayName || data.name || 'Unknown Patient'
        } as Patient);
      });

      try {
        // Now fetch appointments to see if there are more
        const apptsSnap = await getDocs(apptsQuery);
        const extraIds = new Set<string>();
        apptsSnap.forEach(d => {
          const pId = d.data().patientId;
          if (pId && !patientMap.has(pId)) extraIds.add(pId);
        });

        if (extraIds.size > 0) {
          const extraPromises = Array.from(extraIds).map(async (id) => {
            const userDoc = await getDoc(doc(db, Collections.USERS, id));
            if (userDoc.exists()) {
              const data = userDoc.data();
              patientMap.set(id, {
                uid: id,
                ...data,
                name: data.displayName || data.name || 'Unknown Patient'
              } as Patient);
            }
          });
          await Promise.all(extraPromises);
        }

        setPatients(Array.from(patientMap.values()));
        setLoading(false);
      } catch (err: any) {
        console.error("Patient sync error:", err);
        // Still set loading false so UI isn't stuck
        setLoading(false);
      }
    }, (err) => {
      console.error("Direct query error:", err);
      setError(err.message);
      setLoading(false);
    });

    return () => {
      unsubDirect();
    };
  }, [clinicId]);

  const addPatient = async (data: Omit<Patient, 'uid' | 'createdAt' | 'role'>) => {
    try {
      const uid = doc(collection(db, Collections.USERS)).id;
      await setDoc(doc(db, Collections.USERS, uid), {
        ...data,
        uid,
        role: 'patient',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return uid;
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  return { patients, loading, error, addPatient };
}
