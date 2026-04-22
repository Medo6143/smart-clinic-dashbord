import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { MedicalHistory } from "@/domain/entities/MedicalHistory";
import { Collections } from "@/constants/collections";

export class FirebaseMedicalHistoryRepository {
  private collectionName = Collections.MEDICAL_HISTORY;

  async getByPatient(patientId: string): Promise<MedicalHistory[]> {
    const colRef = collection(db, this.collectionName);
    const q = query(
      colRef,
      where("patientId", "==", patientId),
      orderBy("diagnosisDate", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  async getByClinic(clinicId: string): Promise<MedicalHistory[]> {
    const colRef = collection(db, this.collectionName);
    const q = query(
      colRef,
      where("clinicId", "==", clinicId),
      orderBy("diagnosisDate", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  async getByPatientAndClinic(patientId: string, clinicId: string): Promise<MedicalHistory[]> {
    const colRef = collection(db, this.collectionName);
    const q = query(
      colRef,
      where("patientId", "==", patientId),
      where("clinicId", "==", clinicId),
      orderBy("diagnosisDate", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => this.mapDoc(d.id, d.data()));
  }

  async add(data: Omit<MedicalHistory, "id" | "createdAt">): Promise<string> {
    const colRef = collection(db, this.collectionName);
    const docRef = await addDoc(colRef, {
      ...data,
      diagnosisDate: Timestamp.fromDate(data.diagnosisDate),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  }

  async update(recordId: string, data: Partial<MedicalHistory>): Promise<void> {
    const docRef = doc(db, this.collectionName, recordId);
    const updateData: Record<string, unknown> = { ...data };
    if (data.diagnosisDate) {
      updateData.diagnosisDate = Timestamp.fromDate(data.diagnosisDate);
    }
    await updateDoc(docRef, updateData);
  }

  async delete(recordId: string): Promise<void> {
    const docRef = doc(db, this.collectionName, recordId);
    await deleteDoc(docRef);
  }

  private mapDoc(id: string, data: Record<string, unknown>): MedicalHistory {
    return {
      id,
      patientId: (data.patientId as string) ?? "",
      clinicId: (data.clinicId as string) ?? "",
      doctorId: (data.doctorId as string) ?? "",
      doctorName: (data.doctorName as string) ?? undefined,
      condition: (data.condition as string) ?? "",
      diagnosisCodes: Array.isArray(data.diagnosisCodes) ? data.diagnosisCodes as MedicalHistory["diagnosisCodes"] : undefined,
      symptoms: Array.isArray(data.symptoms) ? (data.symptoms as string[]) : undefined,
      symptomsText: (data.symptomsText as string) ?? null,
      medications: Array.isArray(data.medications) ? (data.medications as MedicalHistory["medications"]) : undefined,
      vitalSigns: (data.vitalSigns as MedicalHistory["vitalSigns"]) ?? null,
      allergies: Array.isArray(data.allergies) ? (data.allergies as string[]) : undefined,
      followUpIds: Array.isArray(data.followUpIds) ? (data.followUpIds as string[]) : undefined,
      treatment: (data.treatment as string) ?? null,
      patientInstructions: (data.patientInstructions as string) ?? undefined,
      notes: (data.notes as string) ?? null,
      diagnosisDate: data.diagnosisDate instanceof Timestamp ? data.diagnosisDate.toDate() : new Date(data.diagnosisDate as string),
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(data.createdAt as string),
    };
  }
}
