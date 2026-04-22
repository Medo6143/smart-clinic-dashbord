import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { ProgressNote, CreateProgressNoteInput } from "@/domain/entities/ProgressNote";
import type { ProgressNoteRepository } from "@/domain/repositories/ProgressNoteRepository";

const COLLECTION = "progress_notes";

export class FirebaseProgressNoteRepository implements ProgressNoteRepository {
  async create(data: CreateProgressNoteInput): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION), {
      ...data,
      createdAt: Timestamp.now(),
    });
    return docRef.id;
  }

  async getByPatient(patientId: string): Promise<ProgressNote[]> {
    const q = query(
      collection(db, COLLECTION),
      where("patientId", "==", patientId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  async getByClinic(clinicId: string): Promise<ProgressNote[]> {
    const q = query(
      collection(db, COLLECTION),
      where("clinicId", "==", clinicId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  async getByAppointment(appointmentId: string): Promise<ProgressNote[]> {
    const q = query(
      collection(db, COLLECTION),
      where("appointmentId", "==", appointmentId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  private mapDoc(id: string, data: any): ProgressNote {
    return {
      ...data,
      id,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
    } as ProgressNote;
  }
}
