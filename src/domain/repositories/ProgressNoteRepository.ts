import type { ProgressNote, CreateProgressNoteInput } from "../entities/ProgressNote";

export interface ProgressNoteRepository {
  create(data: CreateProgressNoteInput): Promise<string>;
  getByPatient(patientId: string): Promise<ProgressNote[]>;
  getByClinic(clinicId: string): Promise<ProgressNote[]>;
  getByAppointment(appointmentId: string): Promise<ProgressNote[]>;
}
