export type ProgressNoteType = "doctor_report" | "patient_symptom";
export type SeverityLevel = "improved" | "stable" | "worsened";

export interface ProgressNote {
  id: string;
  clinicId: string;
  patientId: string;
  doctorId: string;
  appointmentId?: string;
  type: ProgressNoteType;
  title: string;
  content: string;
  severity: SeverityLevel;
  attachments: string[];
  createdAt: Date;
}

export type CreateProgressNoteInput = Omit<ProgressNote, "id" | "createdAt">;
