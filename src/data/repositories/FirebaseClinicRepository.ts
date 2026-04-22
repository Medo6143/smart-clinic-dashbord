import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  arrayRemove,
  documentId,
} from "firebase/firestore";
import { app } from "@/lib/firebase/config";
import type { Clinic, CreateClinicInput, UpdateClinicInput } from "@/domain/entities/Clinic";
import type { ClinicRepository } from "@/domain/repositories/ClinicRepository";
import type { User } from "@/domain/entities/User";
import { Collections } from "@/constants/collections";

export class FirebaseClinicRepository implements ClinicRepository {
  private db = getFirestore(app);

  async getAll(): Promise<Clinic[]> {
    const colRef = collection(this.db, Collections.CLINICS);
    const snapshot = await getDocs(colRef);
    return snapshot.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    } as Clinic));
  }

  async getById(id: string): Promise<Clinic | null> {
    const docRef = doc(this.db, Collections.CLINICS, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Clinic;
  }

  async create(data: CreateClinicInput): Promise<string> {
    const docRef = doc(collection(this.db, Collections.CLINICS));
    const clinic: Clinic = {
      ...data,
      id: docRef.id,
      isActive: true,
      createdAt: new Date(),
    };
    await setDoc(docRef, clinic);
    return docRef.id;
  }

  async update(id: string, data: UpdateClinicInput): Promise<void> {
    const docRef = doc(this.db, Collections.CLINICS, id);
    await updateDoc(docRef, data);
  }

  async delete(id: string): Promise<void> {
    const docRef = doc(this.db, Collections.CLINICS, id);
    await deleteDoc(docRef);
  }

  async getDoctors(clinicId: string): Promise<User[]> {
    const clinicRef = doc(this.db, Collections.CLINICS, clinicId);
    const clinicSnap = await getDoc(clinicRef);
    if (!clinicSnap.exists()) return [];

    const data = clinicSnap.data();
    const drIds = (data.doctorIds || []) as string[];
    if (drIds.length === 0) return [];

    // Fetch batch of doctors
    const usersRef = collection(this.db, Collections.USERS);
    const q = query(
      usersRef,
      where(documentId(), "in", drIds)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => ({ 
        uid: d.id, 
        ...(d.data() as any) 
      } as unknown as User))
      .filter((u) => u.role === "doctor");
  }

  async addDoctor(clinicId: string, doctorId: string): Promise<void> {
    const docRef = doc(this.db, Collections.CLINICS, clinicId);
    await updateDoc(docRef, {
      doctorIds: arrayUnion(doctorId)
    });
  }

  async removeDoctor(clinicId: string, doctorId: string): Promise<void> {
    const docRef = doc(this.db, Collections.CLINICS, clinicId);
    await updateDoc(docRef, {
      doctorIds: arrayRemove(doctorId)
    });
  }

  async getAvailableSlots(_clinicId: string, _doctorId: string, _date: Date): Promise<string[]> {
    // Placeholder logic for ERP preview
    return ["09:00", "10:00", "11:00"];
  }
}
