import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { Prescription, CreatePrescriptionInput } from "@/domain/entities/Prescription";
import { Collections } from "@/constants/collections";

export class FirebasePrescriptionRepository {

  async getById(id: string): Promise<Prescription | null> {
    const snap = await getDoc(doc(db, Collections.PRESCRIPTIONS, id));
    if (!snap.exists()) return null;
    return this.mapDocToPrescription(snap.id, snap.data());
  }

  async getClinicPrescriptions(clinicId: string): Promise<Prescription[]> {
    const q = query(
      collection(db, Collections.PRESCRIPTIONS),
      where("clinicId", "==", clinicId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.mapDocToPrescription(d.id, d.data()));
  }

  async getPatientPrescriptions(patientId: string): Promise<Prescription[]> {
    const q = query(
      collection(db, Collections.PRESCRIPTIONS),
      where("patientId", "==", patientId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.mapDocToPrescription(d.id, d.data()));
  }

  async getByAppointment(appointmentId: string): Promise<Prescription | null> {
    const q = query(
      collection(db, Collections.PRESCRIPTIONS),
      where("appointmentId", "==", appointmentId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return this.mapDocToPrescription(snap.docs[0].id, snap.docs[0].data());
  }

  async getByDoctor(doctorId: string): Promise<Prescription[]> {
    const q = query(
      collection(db, Collections.PRESCRIPTIONS),
      where("doctorId", "==", doctorId),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => this.mapDocToPrescription(d.id, d.data()));
  }

  async createPrescription(data: CreatePrescriptionInput): Promise<string> {
    const docRef = await addDoc(collection(db, Collections.PRESCRIPTIONS), {
      ...data,
      vitalSigns:          data.vitalSigns          ?? null,
      diagnosisCodes:      data.diagnosisCodes       ?? [],
      labRequests:         data.labRequests          ?? [],
      allergies:           data.allergies            ?? null,
      followUpDate:        data.followUpDate         ?? null,
      patientInstructions: data.patientInstructions  ?? null,
      notes:               data.notes               ?? null,
      createdAt:           serverTimestamp(),
      updatedAt:           serverTimestamp(),
    });
    return docRef.id;
  }

  async updatePrescription(id: string, data: Partial<Omit<Prescription, "id" | "createdAt">>): Promise<void> {
    await updateDoc(doc(db, Collections.PRESCRIPTIONS, id), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapDocToPrescription(id: string, data: Record<string, any>): Prescription {
    return {
      ...data,
      id,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(data.createdAt ?? Date.now()),
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : undefined,
    } as Prescription;
  }
}
