import type { PaymentStatus } from "../value-objects/PaymentStatus";

export type PaymentMethod = "card" | "wallet" | "fawry" | "cash";
export type ConsultationType = "online" | "in_person";

export interface Payment {
  id: string;
  appointmentId: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: "paymob" | "cash";
  paymentMethod: PaymentMethod;
  consultationType: ConsultationType;
  paymobOrderId: string | null;
  paymobTransactionId: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export interface DateRange {
  from: Date;
  to: Date;
}
