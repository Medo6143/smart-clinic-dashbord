import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { app } from "@/lib/firebase/config";
import type { FollowUp, CreateFollowUpInput, PatientFollowUpResponse, AIFollowUpReport } from "@/domain/entities/FollowUp";

const db = getFirestore(app);
const COL = "followUps";

/** Remove keys with undefined values so Firestore doesn't reject the write */
function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
}

function mapDoc(id: string, data: Record<string, unknown>): FollowUp {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = data as Record<string, any>;
  return {
    ...d,
    id,
    sentAt: d.sentAt instanceof Timestamp ? d.sentAt.toDate() : new Date(d.sentAt ?? Date.now()),
    createdAt: d.createdAt instanceof Timestamp ? d.createdAt.toDate() : new Date(d.createdAt ?? Date.now()),
    updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate() : new Date(d.updatedAt ?? Date.now()),
    doctorReviewedAt: d.doctorReviewedAt instanceof Timestamp ? d.doctorReviewedAt.toDate() : d.doctorReviewedAt ? new Date(d.doctorReviewedAt) : null,
    scheduledSendAt: d.scheduledSendAt instanceof Timestamp ? d.scheduledSendAt.toDate() : null,
    patientResponse: d.patientResponse
      ? {
          ...d.patientResponse,
          respondedAt: d.patientResponse.respondedAt instanceof Timestamp
            ? d.patientResponse.respondedAt.toDate()
            : new Date(d.patientResponse.respondedAt ?? Date.now()),
        }
      : null,
    aiReport: d.aiReport
      ? {
          ...d.aiReport,
          analyzedAt: d.aiReport.analyzedAt instanceof Timestamp
            ? d.aiReport.analyzedAt.toDate()
            : new Date(d.aiReport.analyzedAt ?? Date.now()),
        }
      : null,
  } as FollowUp;
}

export class FirebaseFollowUpRepository {
  async create(input: CreateFollowUpInput): Promise<string> {
    const ref = await addDoc(collection(db, COL), stripUndefined({
      ...input,
      patientResponse: null,
      aiReport: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    return ref.id;
  }

  async getById(id: string): Promise<FollowUp | null> {
    const snap = await getDoc(doc(db, COL, id));
    if (!snap.exists()) return null;
    return mapDoc(snap.id, snap.data());
  }

  async getByPatient(patientId: string): Promise<FollowUp[]> {
    const q = query(collection(db, COL), where("patientId", "==", patientId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getByDoctor(doctorId: string): Promise<FollowUp[]> {
    const q = query(collection(db, COL), where("doctorId", "==", doctorId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getByClinic(clinicId: string): Promise<FollowUp[]> {
    const q = query(collection(db, COL), where("clinicId", "==", clinicId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getPendingForPatient(patientId: string): Promise<FollowUp[]> {
    const q = query(
      collection(db, COL),
      where("patientId", "==", patientId),
      where("status", "==", "pending")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data()));
  }

  async getUnreviewedForDoctor(doctorId: string): Promise<FollowUp[]> {
    const q = query(
      collection(db, COL),
      where("doctorId", "==", doctorId),
      where("doctorReviewed", "==", false),
      where("status", "==", "analyzed")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDoc(d.id, d.data()));
  }

  async updatePatientResponse(id: string, response: PatientFollowUpResponse): Promise<void> {
    await updateDoc(doc(db, COL, id), {
      patientResponse: {
        ...response,
        respondedAt: Timestamp.fromDate(response.respondedAt),
      },
      status: "responded",
      updatedAt: serverTimestamp(),
    });
  }

  async updateAIReport(id: string, report: AIFollowUpReport): Promise<void> {
    await updateDoc(doc(db, COL, id), {
      aiReport: {
        ...report,
        analyzedAt: Timestamp.fromDate(report.analyzedAt),
      },
      status: "analyzed",
      notifiedDoctor: true,
      updatedAt: serverTimestamp(),
    });
  }

  async markDoctorReviewed(id: string, notes?: string): Promise<void> {
    await updateDoc(doc(db, COL, id), {
      doctorReviewed: true,
      doctorReviewedAt: serverTimestamp(),
      doctorNotes: notes ?? null,
      status: "reviewed",
      updatedAt: serverTimestamp(),
    });
  }

  async updateStatus(id: string, status: FollowUp["status"]): Promise<void> {
    await updateDoc(doc(db, COL, id), {
      status,
      updatedAt: serverTimestamp(),
    });
  }

  subscribeByDoctor(doctorId: string, callback: (followUps: FollowUp[]) => void): () => void {
    const q = query(collection(db, COL), where("doctorId", "==", doctorId));
    return onSnapshot(q, (snap) => {
      const sorted = snap.docs
        .map((d) => mapDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      callback(sorted);
    });
  }
}
