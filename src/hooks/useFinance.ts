import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase/config';
import { collection, query, where, onSnapshot, addDoc, Timestamp, orderBy } from 'firebase/firestore';

export interface FinanceTransaction {
  id: string;
  clinicId: string;
  patientId?: string;
  patientName: string;
  amount: number;
  type: 'cash' | 'card' | 'transfer';
  category: 'consultation' | 'medication' | 'procedure' | 'other';
  /** Whether this is income (revenue) or expense (cost) */
  nature: 'income' | 'expense';
  description: string;
  createdAt: any;
  date: string;
}

export function useFinance(clinicId: string | null) {
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clinicId) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'finance'),
      where('clinicId', '==', clinicId),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const results: FinanceTransaction[] = [];
      snapshot.forEach((docSnap) => {
        results.push({ id: docSnap.id, ...docSnap.data() } as FinanceTransaction);
      });
      setTransactions(results);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setError('فشل في جلب السجلات المالية');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [clinicId]);

  const addTransaction = async (data: Omit<FinanceTransaction, 'id' | 'createdAt'>) => {
    try {
      const docRef = await addDoc(collection(db, 'finance'), {
        ...data,
        createdAt: Timestamp.now(),
      });
      return docRef.id;
    } catch (err: any) {
      throw new Error(err.message);
    }
  };

  // Monthly summary calculations
  const monthlySummary = (() => {
    const summary = new Map<string, { income: number; expense: number; net: number; patientCount: number }>();
    transactions.forEach((t) => {
      const month = t.date?.slice(0, 7) || 'unknown'; // YYYY-MM format
      const current = summary.get(month) || { income: 0, expense: 0, net: 0, patientCount: 0 };
      if (t.nature === 'income') {
        current.income += t.amount;
        current.net += t.amount;
        if (t.category === 'consultation') {
           current.patientCount += 1;
        }
      } else {
        current.expense += t.amount;
        current.net -= t.amount;
      }
      summary.set(month, current);
    });
    return Array.from(summary.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, data]) => ({ month, ...data }));
  })();

  // Totals by nature
  const incomeTotal = transactions.filter(t => t.nature === 'income').reduce((sum, t) => sum + t.amount, 0);
  const expenseTotal = transactions.filter(t => t.nature === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const netTotal = incomeTotal - expenseTotal;
  const patientsTotal = transactions.filter(t => t.nature === 'income' && t.category === 'consultation').length;

  return { transactions, loading, error, addTransaction, monthlySummary, incomeTotal, expenseTotal, netTotal, patientsTotal };
}
