import { z } from 'zod';

// ── Appointment Schema ──────────────────────────
export const appointmentSchema = z.object({
  patientId: z.string().min(1, 'يرجى اختيار المريض'),
  patientName: z.string().min(2, 'اسم المريض مطلوب'),
  patientPhone: z.string().min(8, 'رقم الهاتف مطلوب'),
  doctorId: z.string().min(1, 'يرجى اختيار الطبيب'),
  doctorName: z.string().optional(),
  date: z.string().min(1, 'التاريخ مطلوب'),
  time: z.string().min(1, 'الوقت مطلوب'),
  type: z.enum(['clinic_visit', 'follow_up', 'emergency'], { message: 'نوع الموعد مطلوب' }),
  bookingSource: z.enum(['whatsapp', 'phone', 'walk_in', 'web', 'mobile']).default('phone'),
  priority: z.enum(['normal', 'urgent', 'emergency']).default('normal'),
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']).default('pending'),
  notes: z.string().optional(),
  paymentStatus: z.enum(['pending', 'paid_cash', 'paid_bank']).default('pending'),
  paymentAmount: z.coerce.number().min(0).optional(),
});

export type AppointmentFormData = z.infer<typeof appointmentSchema>;

// ── Patient Schema ──────────────────────────────
export const patientSchema = z.object({
  name: z.string().min(2, 'اسم المريض مطلوب'),
  email: z.string().email('بريد إلكتروني غير صحيح').or(z.literal('')).optional(),
  phone: z.string().min(8, 'رقم الهاتف مطلوب'),
  whatsapp: z.string().optional(),
  dateOfBirth: z.string().optional(),
  address: z.string().optional(),
  emergencyContact: z.string().optional(),
  notes: z.string().optional(),
});

export type PatientFormData = z.infer<typeof patientSchema>;

// ── Clinic Schema ───────────────────────────────
export const clinicSchema = z.object({
  name: z.string().min(2, 'اسم العيادة مطلوب'),
  nameEn: z.string().optional(),
  address: z.string().min(3, 'العنوان مطلوب'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب'),
  whatsapp: z.string().min(8, 'رقم الواتساب مطلوب'),
  email: z.string().email('بريد إلكتروني غير صحيح').or(z.literal('')).optional(),
  logoUrl: z.string().optional(),
  workingHours: z.object({
    saturday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    sunday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    monday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    tuesday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    wednesday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    thursday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
    friday: z.object({ open: z.string(), close: z.string(), isOpen: z.boolean() }),
  }).optional(),
});

export type ClinicFormData = z.infer<typeof clinicSchema>;

// ── Prescription Schema ─────────────────────────
export const medicationSchema = z.object({
  name: z.string().min(1, 'اسم الدواء مطلوب'),
  dosage: z.string().min(1, 'الجرعة مطلوبة'),
  frequency: z.string().min(1, 'التكرار مطلوب'),
  duration: z.string().min(1, 'المدة مطلوبة'),
  instructions: z.string().optional(),
});

export const prescriptionSchema = z.object({
  appointmentId: z.string().min(1, 'يرجى اختيار الموعد'),
  patientId: z.string().min(1, 'يرجى اختيار المريض'),
  doctorId: z.string().min(1, 'الطبيب مطلوب'),
  diagnosis: z.string().min(2, 'التشخيص مطلوب'),
  medications: z.array(medicationSchema).min(1, 'أضف دواء واحد على الأقل'),
  followUpInstructions: z.string().optional(),
  nextAppointmentRecommendation: z.string().optional(),
  notes: z.string().optional(),
});

export type PrescriptionFormData = z.infer<typeof prescriptionSchema>;

// ── Finance Schema ──────────────────────────────
export const financeSchema = z.object({
  type: z.enum(['income', 'expense'], { message: 'نوع المعاملة مطلوب' }),
  category: z.string().min(1, 'الفئة مطلوبة'),
  amount: z.coerce.number().min(0.01, 'المبلغ مطلوب'),
  paymentMethod: z.enum(['cash', 'bank_transfer']).default('cash'),
  description: z.string().min(1, 'الوصف مطلوب'),
  appointmentId: z.string().optional(),
  date: z.string().min(1, 'التاريخ مطلوب'),
});

export type FinanceFormData = z.infer<typeof financeSchema>;

// ── Staff/User Schema ───────────────────────────
export const staffSchema = z.object({
  name: z.string().min(2, 'الاسم مطلوب'),
  email: z.string().email('بريد إلكتروني غير صحيح'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب'),
  role: z.enum(['doctor', 'admin', 'staff'], { message: 'الدور مطلوب' }),
  position: z.string().optional(),
  clinicId: z.string().min(1, 'العيادة مطلوبة'),
});

export type StaffFormData = z.infer<typeof staffSchema>;
