import type { AppointmentStatus, AppointmentType, AppointmentPriority } from "../value-objects/AppointmentStatus";

export type BookingSource = "web" | "mobile";

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  patientAge?: number;
  patientPhone?: string;
  patientEmail?: string;
  doctorId: string;
  doctorName?: string;
  type: AppointmentType;
  status: AppointmentStatus;
  priority: AppointmentPriority;
  bookingOrigin: "online";
  bookingSource: BookingSource;
  // Payment
  meetLink: string | null;
  paymentId: string | null;
  paymobOrderId?: string | null;
  paymobTransactionId?: string | null;
  paymentStatus: "unpaid" | "paid" | "partially_paid" | "refunded" | "failed";
  paymentMethod: "card" | "wallet";
  amount: number;
  /** ISO deadline — auto-cancelled if payment not received */
  paymentDeadlineAt: string | null;
  // Approval
  approvedBy?: string | null;
  approvedAt?: Date | null;
  rejectedBy?: string | null;
  rejectedAt?: Date | null;
  rejectionReason?: string | null;
  // Clinical
  symptoms?: string | null;
  hasPreviousVisit?: boolean;
  date: Date;
  time?: string;
  slotTime?: string;
  notes: string | null;
  // Rescheduling
  rescheduledFromId?: string | null;
  rescheduledToId?: string | null;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateAppointmentInput = Omit<Appointment, "id" | "createdAt" | "updatedAt">;

export interface AppointmentFilters {
  status?: AppointmentStatus;
  priority?: AppointmentPriority;
  type?: AppointmentType;
  bookingSource?: BookingSource;
  dateFrom?: Date;
  dateTo?: Date;
  doctorId?: string;
}
