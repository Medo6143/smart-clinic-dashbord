import type { AppointmentRepository } from "@/domain/repositories/AppointmentRepository";
import type { CreateAppointmentInput, BookingSource } from "@/domain/entities/Appointment";
import type { AppointmentType, AppointmentPriority, ConsultationMode } from "@/domain/value-objects/AppointmentStatus";

export interface WalkInDetails {
  clinicId: string;
  patientId?: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  doctorName?: string;
  date: Date;
  time?: string;
  slotTime?: string;
  type: AppointmentType;
  consultationMode?: ConsultationMode;
  priority?: AppointmentPriority;
  bookingSource?: BookingSource;
  symptoms?: string;
  notes?: string;
  createdBy?: string;
  paymentMethod?: "card" | "wallet" | "cash";
  amount?: number;
}

interface UserRepository {
  getByPhone(phone: string): Promise<{ uid: string } | null>;
  create(data: any): Promise<string>;
}

export function createRegisterWalkInUseCase(
  appointmentRepo: AppointmentRepository,
  userRepo: UserRepository
) {
  return async (details: WalkInDetails): Promise<string> => {
    let patientId = details.patientId;

    if (!patientId && details.patientPhone) {
      const existingPatient = await userRepo.getByPhone(details.patientPhone);
      if (existingPatient) {
        patientId = existingPatient.uid;
      }
    }

    if (!patientId) {
      patientId = await userRepo.create({
        uid: crypto.randomUUID ? crypto.randomUUID() : `patient_${Date.now()}`,
        email: "",
        displayName: details.patientName,
        phone: details.patientPhone,
        photoURL: null,
        role: "patient",
        clinicId: details.clinicId,
        languagePrefs: "ar",
      });
    }

    const input: CreateAppointmentInput = {
      clinicId: details.clinicId,
      patientId,
      patientName: details.patientName,
      patientPhone: details.patientPhone,
      doctorId: details.doctorId,
      doctorName: details.doctorName,
      type: details.type,
      consultationMode: details.consultationMode ?? "offline",
      status: "confirmed",
      priority: details.priority || "normal",
      bookingOrigin: "offline",
      bookingSource: details.bookingSource || "walk_in",
      meetLink: null,
      paymentId: null,
      paymentStatus: "unpaid",
      paymentMethod: details.paymentMethod ?? "cash",
      amount: details.amount ?? 0,
      paymentDeadlineAt: null,
      date: details.date,
      time: details.time,
      slotTime: details.slotTime,
      symptoms: details.symptoms ?? null,
      notes: details.notes || null,
      createdBy: details.createdBy,
    };

    return appointmentRepo.create(input);
  };
}
