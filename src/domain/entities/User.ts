import type { UserRole } from "../value-objects/UserRole";
import type { Language } from "../value-objects/Language";

export interface User {
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  photoURL: string | null;
  role: UserRole;
  clinicId: string | null;
  languagePrefs: Language;
  createdAt: Date;
  updatedAt: Date;
  /** Doctor's consultation fee for online appointments (in EGP) */
  onlineConsultationFee?: number | null;
  /** Doctor's consultation fee for offline/clinic appointments (in EGP) */
  offlineConsultationFee?: number | null;
  /** Last time the user was online (ISO timestamp) */
  lastOnlineAt?: string | null;
  /** Primary age of the user (Patient) */
  age?: number | null;
  /** Doctor's specialization/title (e.g., Dermatologist) */
  specialization?: string | null;
  /** Doctor's working hours/shifts for the week */
  shifts?: {
    day: string;
    start: string;
    end: string;
    isOpen: boolean;
  }[];
}

export type CreateUserInput = Omit<User, "createdAt" | "updatedAt">;
