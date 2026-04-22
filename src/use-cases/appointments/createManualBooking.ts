import type { AppointmentRepository } from "@/domain/repositories/AppointmentRepository";
import type { CreateAppointmentInput, BookingSource } from "@/domain/entities/Appointment";
import type { AppointmentPriority } from "@/domain/value-objects/AppointmentStatus";

export interface ManualBookingDetails {
  clinicId: string;
  patientId?: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  doctorName?: string;
  date: Date;
  time?: string;
  slotTime?: string;
  priority?: AppointmentPriority;
  bookingSource?: BookingSource;
  symptoms?: string;
  notes?: string;
  createdBy?: string;
}

interface UserRepository {
  getByPhone(phone: string): Promise<{ uid: string } | null>;
  create(data: any): Promise<string>;
}

/**
 * Create a manual online booking by clinic staff on behalf of a patient.
 * This creates a pending appointment that requires payment.
 */
export function createManualBookingUseCase(
  appointmentRepo: AppointmentRepository,
  userRepo: UserRepository
) {
  return async (details: ManualBookingDetails): Promise<string> => {
    let patientId = details.patientId;

    // Try to find existing patient by phone
    if (!patientId && details.patientPhone) {
      const existingPatient = await userRepo.getByPhone(details.patientPhone);
      if (existingPatient) {
        patientId = existingPatient.uid;
      }
    }

    // Create new patient if not found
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

    // Create pending appointment (requires payment)
    const PAYMENT_DEADLINE_MINUTES = 30;
    const input: CreateAppointmentInput = {
      clinicId: details.clinicId,
      patientId,
      patientName: details.patientName,
      patientPhone: details.patientPhone,
      doctorId: details.doctorId,
      doctorName: details.doctorName,
      type: "online",
      status: "pending", // Pending payment
      priority: details.priority || "normal",
      bookingOrigin: "online",
      bookingSource: details.bookingSource || "web",
      meetLink: null,
      paymentId: null,
      paymentStatus: "unpaid",
      paymentMethod: "card", // Default to card payment
      amount: 0, // Will be set based on doctor's fee + service fee
      paymentDeadlineAt: new Date(Date.now() + PAYMENT_DEADLINE_MINUTES * 60 * 1000).toISOString(),
      date: details.date,
      time: details.time,
      slotTime: details.slotTime || details.time,
      symptoms: details.symptoms ?? null,
      notes: details.notes || null,
      createdBy: details.createdBy,
    };

    return appointmentRepo.create(input);
  };
}
