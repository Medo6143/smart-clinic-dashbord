import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  addDoc,
  query, 
  where, 
  serverTimestamp,
  orderBy,
  onSnapshot,
  Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { Appointment, CreateAppointmentInput, AppointmentFilters } from "@/domain/entities/Appointment";
import type { AppointmentRepository, ApprovalPayload, RejectionPayload } from "@/domain/repositories/AppointmentRepository";
import type { AppointmentStatus } from "@/domain/value-objects/AppointmentStatus";
import { Collections } from "@/constants/collections";

const PAYMENT_DEADLINE_MS = 30 * 60 * 1000;

export class FirebaseAppointmentRepository implements AppointmentRepository {
  async create(data: CreateAppointmentInput): Promise<string> {
    const docRef = doc(collection(db, Collections.APPOINTMENTS));
    const paymentDeadlineAt = new Date(Date.now() + PAYMENT_DEADLINE_MS).toISOString();

    await setDoc(docRef, {
      ...data,
      id: docRef.id,
      status: "pending", // All bookings start as pending for payment
      paymentDeadlineAt,
      paymentStatus: data.paymentStatus ?? "unpaid",
      meetLink: null,
      approvedAt: null,
      rejectedAt: null,
      date: data.date instanceof Timestamp ? data.date : Timestamp.fromDate(new Date(data.date)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  }

  async getById(id: string): Promise<Appointment | null> {
    const docRef = doc(db, Collections.APPOINTMENTS, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return this.mapDocToAppointment(snap.id, snap.data());
  }

  async getAll(): Promise<Appointment[]> {
    const q = query(collection(db, Collections.APPOINTMENTS), orderBy("date", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => this.mapDocToAppointment(d.id, d.data()));
  }

  async getByPatient(patientId: string): Promise<Appointment[]> {
    const q = query(
      collection(db, Collections.APPOINTMENTS),
      where("patientId", "==", patientId)
    );
    const snap = await getDocs(q);
    const results = snap.docs.map(d => this.mapDocToAppointment(d.id, d.data()));
    return results.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  async getByDoctor(doctorId: string, date?: Date): Promise<Appointment[]> {
    const q = query(
      collection(db, Collections.APPOINTMENTS),
      where("doctorId", "==", doctorId)
    );
    const snap = await getDocs(q);
    let results = snap.docs.map(d => this.mapDocToAppointment(d.id, d.data()));
    if (date) {
      const targetDate = new Date(date).toDateString();
      results = results.filter(a => new Date(a.date).toDateString() === targetDate);
    }
    return results.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getByClinic(clinicId: string, filters?: AppointmentFilters): Promise<Appointment[]> {
    const q = query(
      collection(db, Collections.APPOINTMENTS),
      where("clinicId", "==", clinicId)
    );
    const snap = await getDocs(q);
    let results = snap.docs.map(d => this.mapDocToAppointment(d.id, d.data()));
    if (filters) {
      if (filters.status) results = results.filter(a => a.status === filters.status);
      if (filters.type) results = results.filter(a => a.type === filters.type);
      if (filters.doctorId) results = results.filter(a => a.doctorId === filters.doctorId);
      if (filters.dateFrom) results = results.filter(a => a.date >= filters.dateFrom!);
      if (filters.dateTo) results = results.filter(a => a.date <= filters.dateTo!);
    }
    return results.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  async updateStatus(id: string, status: AppointmentStatus): Promise<void> {
    const docRef = doc(db, Collections.APPOINTMENTS, id);
    if (status === "completed") {
      const apt = await this.getById(id);
      if (apt && !(apt as any).financeTracked && (apt.amount || 0) >= 0) {
        try {
          await addDoc(collection(db, "finance"), {
            clinicId: apt.clinicId,
            patientName: apt.patientName || "مريض",
            patientId: apt.patientId,
            amount: apt.amount || 0,
            type: apt.paymentMethod || "cash",
            category: "consultation",
            nature: "income",
            description: `استشارة أونلاين`,
            createdAt: serverTimestamp(),
            date: new Date().toISOString().split("T")[0],
          });
          // Update the appointment status and mark as financeTracked
          await updateDoc(docRef, { status, financeTracked: true, updatedAt: serverTimestamp() });
          return;
        } catch (err) {
          console.error("Failed to auto-add finance record:", err);
        }
      }
    }
    await updateDoc(docRef, { status, updatedAt: serverTimestamp() });
  }

  async approve(id: string, payload: ApprovalPayload): Promise<void> {
    const docRef = doc(db, Collections.APPOINTMENTS, id);
    await updateDoc(docRef, {
      status: "confirmed",
      approvedBy: payload.approvedBy,
      approvedAt: Timestamp.fromDate(payload.approvedAt),
      meetLink: payload.meetLink ?? null,
      updatedAt: serverTimestamp(),
    });
  }

  async reject(id: string, payload: RejectionPayload): Promise<void> {
    const docRef = doc(db, Collections.APPOINTMENTS, id);
    await updateDoc(docRef, {
      status: "rejected",
      rejectedBy: payload.rejectedBy,
      rejectedAt: Timestamp.fromDate(payload.rejectedAt),
      rejectionReason: payload.rejectionReason,
      updatedAt: serverTimestamp(),
    });
  }

  async reschedule(id: string, newDate: Date, slotTime: string, _rescheduledBy: string): Promise<string> {
    const original = await this.getById(id);
    if (!original) throw new Error("Appointment not found");
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = original;
    const newId = await this.create({
      ...rest,
      date: newDate,
      slotTime,
      status: "confirmed",
      rescheduledFromId: id,
    } as CreateAppointmentInput);
    await updateDoc(doc(db, Collections.APPOINTMENTS, id), {
      status: "cancelled",
      rescheduledToId: newId,
      updatedAt: serverTimestamp(),
    });
    return newId;
  }

  async update(id: string, data: Partial<Appointment>): Promise<void> {
    const docRef = doc(db, Collections.APPOINTMENTS, id);
    const updateData: Record<string, unknown> = { ...data, updatedAt: serverTimestamp() };
    if (data.date) {
      updateData.date = data.date instanceof Timestamp ? data.date : Timestamp.fromDate(new Date(data.date));
    }
    await updateDoc(docRef, updateData);
  }

  async delete(id: string): Promise<void> {
    await this.updateStatus(id, "cancelled");
  }

  subscribeToClinicAppointments(
    clinicId: string,
    filters: AppointmentFilters,
    callback: (appointments: Appointment[]) => void
  ): () => void {
    const constraints: Parameters<typeof query>[1][] = [
      where("clinicId", "==", clinicId)
    ];
    if (filters.status) constraints.push(where("status", "==", filters.status));
    const q = query(collection(db, Collections.APPOINTMENTS), ...constraints);
    return onSnapshot(q, (snap) => {
      const results = snap.docs.map(d => this.mapDocToAppointment(d.id, d.data()));
      callback(results.sort((a, b) => a.date.getTime() - b.date.getTime()));
    });
  }

  async getPatientVisitCount(patientId: string, doctorId: string): Promise<number> {
    const q = query(
      collection(this.db, this.collectionName),
      where("patientId", "==", patientId),
      where("doctorId", "==", doctorId),
      where("status", "==", "completed")
    );
    const snap = await getDocs(q);
    return snap.size;
  }

  async getEstimatedWait(doctorId: string, date: Date): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const q = query(
      collection(this.db, this.collectionName),
      where("doctorId", "==", doctorId),
      where("date", ">=", Timestamp.fromDate(startOfDay)),
      where("date", "<=", Timestamp.fromDate(endOfDay)),
      where("status", "in", ["confirmed", "pending", "in_progress"]),
      orderBy("date", "asc")
    );
    const snap = await getDocs(q);
    // Rough estimation: 20 mins per patient before current
    return snap.size * 20; 
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapDocToAppointment(id: string, data: Record<string, any>): Appointment {
    return {
      ...data,
      id,
      date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
      approvedAt: data.approvedAt?.toDate ? data.approvedAt.toDate() : data.approvedAt ?? null,
      rejectedAt: data.rejectedAt?.toDate ? data.rejectedAt.toDate() : data.rejectedAt ?? null,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt ?? Date.now()),
      updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt ?? Date.now()),
    } as Appointment;
  }
}
