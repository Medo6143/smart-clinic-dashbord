import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, onSnapshot, addDoc, Timestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';

export interface Clinic {
  id: string;
  name: string;
  address: string;
  phone: string;
  status: 'active' | 'inactive';
  createdAt: any;
}

export function useClinics() {
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'clinics')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const results: Clinic[] = [];
      snapshot.forEach((docSnap) => {
        results.push({ id: docSnap.id, ...docSnap.data() } as Clinic);
      });
      setClinics(results);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError('فشل في جلب قائمة العيادات');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const addClinic = async (data: Omit<Clinic, 'id' | 'createdAt'>) => {
    try {
      const docRef = await addDoc(collection(db, 'clinics'), {
        ...data,
        createdAt: Timestamp.now(),
      });
      return docRef.id;
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const updateClinic = async (id: string, data: Partial<Clinic>) => {
    try {
      const docRef = doc(db, 'clinics', id);
      await updateDoc(docRef, data);
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  const deleteClinic = async (id: string) => {
    try {
      const docRef = doc(db, 'clinics', id);
      await deleteDoc(docRef);
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  return { clinics, loading, error, addClinic, updateClinic, deleteClinic };
}
