import type { Medication, VitalSigns, DiagnosisCode } from "./Prescription";
import type { MedicalHistory } from "./MedicalHistory";

export type FollowUpStatus = "pending" | "responded" | "analyzing" | "analyzed" | "reviewed" | "closed";
export type FollowUpUrgency = "routine" | "soon" | "urgent" | "emergency";
export type FollowUpAssessment = "improved" | "stable" | "worsening" | "critical";
export type MedicationAdherence = "full" | "partial" | "stopped";

export interface PatientFollowUpResponse {
  improvementPercent: number;
  symptomsBetter: boolean;
  symptomsWorse: boolean;
  newSymptoms: string[];
  sideEffects: string[];
  medicationAdherence: MedicationAdherence;
  freeText: string;
  respondedAt: Date;
}

export interface AIFollowUpReport {
  overallAssessment: FollowUpAssessment;
  improvementScore: number;
  treatmentEffectiveness: "effective" | "partially_effective" | "ineffective";
  keyFindings: string[];
  redFlagsDetected: string[];
  recommendations: string[];
  /** Suggested treatment plan steps in Arabic for the doctor */
  treatmentPlanAr?: string[];
  urgencyLevel: FollowUpUrgency;
  suggestedNextFollowUp: string;
  summaryAr: string;
  summaryEn: string;
  analyzedAt: Date;
  model: string;
  promptTokens?: number;
}

export interface FollowUp {
  id: string;
  appointmentId: string;
  prescriptionId?: string | null;
  patientId: string;
  patientName: string;
  patientAge: number;
  doctorId: string;
  doctorName: string;
  clinicId: string;
  specialty: string;

  // Original diagnosis data (from prescription)
  diagnosis: string;
  diagnosisCodes?: DiagnosisCode[];
  medications?: Medication[];
  vitalSigns?: VitalSigns;
  symptoms?: string | null;
  allergies?: string[];

  // Status
  status: FollowUpStatus;

  // Patient response
  patientResponse?: PatientFollowUpResponse | null;

  // AI Report
  aiReport?: AIFollowUpReport | null;

  // Doctor review
  doctorReviewed: boolean;
  doctorReviewedAt?: Date | null;
  doctorNotes?: string | null;
  newPrescriptionId?: string | null;

  // Rich medical context snapshot at time of follow-up creation
  medicalHistorySnapshot?: MedicalHistory[];

  // IDs of previous follow-ups for this patient (chronological chain)
  previousFollowUpIds?: string[];

  // Tracking
  notifiedDoctor: boolean;
  notifiedClinic: boolean;

  sentAt: Date;
  scheduledSendAt?: Date | null;
  autoSendAfterDays?: number | null;

  createdAt: Date;
  updatedAt: Date;
}

export type CreateFollowUpInput = Omit<FollowUp, "id" | "createdAt" | "updatedAt" | "patientResponse" | "aiReport">;
