export interface Medication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route?: "oral" | "topical" | "injection" | "inhaled" | "other" | "عضل" | "فم" | "تحت اللسان" | "استنشاق" | "قطرة";
  instructions?: string;
}

export interface VitalSigns {
  bloodPressure?: string;   // e.g. "120/80"
  heartRate?: number;       // bpm
  temperature?: number;     // Celsius
  oxygenSaturation?: number;// %
  weight?: number;          // kg
  height?: number;          // cm
  bmi?: number;
  bloodGlucose?: number;    // mg/dL
}

export interface DiagnosisCode {
  code: string;   // ICD-10 code e.g. "J06.9"
  label: string;  // Human readable
}

export interface LabRequest {
  testName: string;
  notes?: string;
}

export interface Prescription {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName?: string;
  doctorId: string;
  doctorName?: string;
  clinicId: string;
  /** Free-text primary diagnosis */
  diagnosis: string;
  /** Structured ICD-10 codes */
  diagnosisCodes?: DiagnosisCode[];
  medications: Medication[];
  /** Vital signs recorded at visit */
  vitalSigns?: VitalSigns | null;
  /** Known allergies noted during visit */
  allergies?: string | null;
  /** Lab tests requested */
  labRequests?: LabRequest[];
  /** Date for next follow-up */
  followUpDate?: string | null;
  /** Additional instructions for patient */
  patientInstructions?: string | null;
  patientAge?: number;
  notes: string | null;
  createdAt: Date;
  updatedAt?: Date;
}

export interface CreatePrescriptionInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientAge?: number;
  doctorId: string;
  doctorName: string;
  clinicId: string;
  diagnosis: string;
  diagnosisCodes?: DiagnosisCode[];
  medications: Medication[];
  vitalSigns?: VitalSigns | null;
  allergies?: string;
  labRequests?: LabRequest[];
  followUpDate?: string;
  patientInstructions?: string;
  notes?: string;
}
