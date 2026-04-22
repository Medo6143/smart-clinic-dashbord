import type { AppointmentRepository } from "../../domain/repositories/AppointmentRepository";
import type { PaymentRepository } from "../../domain/repositories/PaymentRepository";
import type { AppointmentPriority, AppointmentType, ConsultationMode } from "../../domain/value-objects/AppointmentStatus";

export interface BookAppointmentInput {
  clinicId: string;
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  doctorId: string;
  doctorName?: string;
  type: AppointmentType;
  consultationMode?: ConsultationMode;
  date: Date;
  slotTime?: string;
  priority: AppointmentPriority;
  amount?: number;
  notes?: string;
  bookingOrigin?: "online" | "offline";
  bookingSource?: import("../../domain/entities/Appointment").BookingSource;
}

export interface BookAppointmentResult {
  appointmentId: string;
  paymentUrl: string | null;
}

export function createBookAppointmentUseCase(
  appointmentRepo: AppointmentRepository,
  paymentRepo: PaymentRepository
) {
  return async (input: BookAppointmentInput): Promise<BookAppointmentResult> => {
    const amount = input.amount ?? 150;
    const bookingOrigin = input.bookingOrigin ?? (input.type === "online" ? "online" : "offline");
    const isOnlineBooking = bookingOrigin === "online";
    const paymentDeadlineAt = isOnlineBooking
      ? new Date(Date.now() + 30 * 60 * 1000).toISOString()
      : null;

    const appointmentId = await appointmentRepo.create({
      ...input,
      patientName:      input.patientName ?? "",
      patientPhone:     input.patientPhone ?? "",
      doctorName:       input.doctorName ?? "",
      consultationMode: input.consultationMode ?? (input.type === "online" ? "online" : "offline"),
      status:           isOnlineBooking ? "pending" : "confirmed",
      bookingOrigin,
      bookingSource:    input.bookingSource ?? (isOnlineBooking ? "web" : "walk_in"),
      meetLink:         null,
      paymentId:        null,
      paymentStatus:    "unpaid",
      paymentMethod:    "card",
      amount,
      paymentDeadlineAt,
      notes:            input.notes ?? null,
    });

    let paymentUrl: string | null = null;
    if (isOnlineBooking) {
      const payment = await paymentRepo.initiatePayment(appointmentId, amount, "EGP");
      paymentUrl = payment.paymentUrl;
    }

    return { appointmentId, paymentUrl };
  };
}
