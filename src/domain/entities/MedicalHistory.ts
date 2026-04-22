import type { Medication, VitalSigns, DiagnosisCode } from "./Prescription";

export interface MedicalHistory {
  id: string;
  patientId: string;
  clinicId: string;
  doctorId: string;
  doctorName?: string;

  /** Primary diagnosis text */
  condition: string;
  /** Structured ICD-10 codes */
  diagnosisCodes?: DiagnosisCode[];

  /** Patient-reported symptoms at time of visit */
  symptoms?: string[];
  /** Original free-text symptoms from appointment */
  symptomsText?: string | null;

  /** Prescribed medications */
  medications?: Medication[];

  /** Vital signs recorded */
  vitalSigns?: VitalSigns | null;

  /** Known allergies noted */
  allergies?: string[];

  /** Linked follow-up IDs to trace history */
  followUpIds?: string[];

  /** Treatment summary / plan */
  treatment?: string | null;

  /** Patient instructions given */
  patientInstructions?: string | null;

  /** Additional clinical notes */
  notes: string | null;

  diagnosisDate: Date;
  createdAt: Date;
}

export type CreateMedicalHistoryInput = Omit<MedicalHistory, "id" | "createdAt">;
