import { doc, updateDoc, arrayUnion, getDoc, collection, query, where, getDocs, setDoc, addDoc, Timestamp, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Collections } from '@/constants/collections';

export interface Prescription {
  id: string;
  patientId: string;
  doctorId: string;
  clinicId?: string;
  medications: Medication[];
  diagnosis: string;
  instructions: string;
  prescribedAt: any;
  status: 'active' | 'completed' | 'cancelled' | 'expired';
  refillsRemaining: number;
  pharmacyId?: string;
  notes?: string;
  interactions: DrugInteraction[];
  warnings: PrescriptionWarning[];
}

export interface Medication {
  id: string;
  name: string;
  genericName?: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: 'oral' | 'topical' | 'injection' | 'inhalation' | 'other';
  instructions?: string;
  quantity: number;
  refills: number;
  activeIngredient: string;
  strength: string;
  ndc?: string; // National Drug Code
}

export interface DrugInteraction {
  id: string;
  severity: 'minor' | 'moderate' | 'major' | 'contraindicated';
  description: string;
  medications: string[];
  recommendation: string;
  sources: string[];
}

export interface PrescriptionWarning {
  type: 'allergy' | 'condition' | 'age' | 'pregnancy' | 'dosage' | 'interaction';
  severity: 'info' | 'warning' | 'error';
  message: string;
  recommendation?: string;
}

export interface DrugDatabase {
  medications: DrugInfo[];
  interactions: DrugInteraction[];
  contraindications: DrugContraindication[];
}

export interface DrugInfo {
  ndc: string;
  name: string;
  genericName: string;
  activeIngredient: string;
  strength: string;
  dosageForm: string;
  route: string;
  category: string;
  controlledSubstance: boolean;
  pregnancyCategory: 'A' | 'B' | 'C' | 'D' | 'X' | 'N';
  ageRestrictions?: {
    min?: number;
    max?: number;
  };
  commonSideEffects: string[];
  seriousSideEffects: string[];
  contraindications: string[];
  interactions: string[];
}

export interface DrugContraindication {
  medication: string;
  condition: string;
  severity: 'minor' | 'moderate' | 'major' | 'contraindicated';
  description: string;
}

export interface DosageCalculator {
  weight: number; // kg
  age: number;
  dosage: number; // mg/kg or mg/m²
  frequency: string;
  maxDose?: number; // maximum daily dose
  concentration: number; // mg/ml or mg/tablet
  result: {
    amount: number;
    unit: string;
    frequency: string;
    totalDaily: number;
    withinLimits: boolean;
  };
}

class PrescriptionService {
  private static instance: PrescriptionService;
  private drugDatabase: DrugDatabase | null = null;

  static getInstance(): PrescriptionService {
    if (!PrescriptionService.instance) {
      PrescriptionService.instance = new PrescriptionService();
    }
    return PrescriptionService.instance;
  }

  // Enhanced prescription creation with interaction checking
  async createPrescription(data: Omit<Prescription, 'id' | 'interactions' | 'warnings' | 'prescribedAt'>): Promise<{
    prescription: Prescription;
    interactions: DrugInteraction[];
    warnings: PrescriptionWarning[];
  }> {
    const prescriptionId = `presc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Check for interactions and warnings
    const interactions = await this.checkDrugInteractions(data.medications, data.patientId);
    const warnings = await this.generatePrescriptionWarnings(data.medications, data.patientId);

    const prescription: Prescription = {
      ...data,
      id: prescriptionId,
      prescribedAt: new Date(),
      interactions,
      warnings
    };

    // Save to Firestore
    const prescriptionRef = doc(db, 'prescriptions', prescriptionId);
    await setDoc(prescriptionRef, prescription, { merge: true });

    // Update patient's prescription list
    const patientRef = doc(db, 'users', data.patientId);
    await updateDoc(patientRef, {
      prescriptions: arrayUnion(prescriptionId)
    });

    // Also create a medical history entry for this visit/diagnosis
    try {
      await addDoc(collection(db, Collections.MEDICAL_HISTORY), {
        patientId: data.patientId,
        clinicId: data.clinicId ?? '',
        doctorId: data.doctorId,
        condition: data.diagnosis,
        treatment: data.medications?.map((m: Medication) => `${m.name} ${m.dosage ?? ''} ${m.frequency ?? ''}`).join(', ') ?? '',
        notes: data.notes ?? null,
        diagnosisDate: Timestamp.fromDate(new Date()),
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn('Failed to create medical history entry:', e);
    }

    return { prescription, interactions, warnings };
  }

  // Drug interaction checking
  async checkDrugInteractions(medications: Medication[], patientId: string): Promise<DrugInteraction[]> {
    if (!this.drugDatabase) {
      await this.loadDrugDatabase();
    }

    const interactions: DrugInteraction[] = [];
    const medicationNames = medications.map(med => med.activeIngredient.toLowerCase());

    // Check pairwise interactions
    for (let i = 0; i < medications.length; i++) {
      for (let j = i + 1; j < medications.length; j++) {
        const interaction = await this.findInteraction(
          medications[i].activeIngredient,
          medications[j].activeIngredient
        );
        
        if (interaction) {
          interactions.push(interaction);
        }
      }
    }

    // Check against patient's current medications
    const currentMedications = await this.getCurrentMedications(patientId);
    for (const newMed of medications) {
      for (const currentMed of currentMedications) {
        const interaction = await this.findInteraction(
          newMed.activeIngredient,
          currentMed.activeIngredient
        );
        
        if (interaction) {
          interactions.push(interaction);
        }
      }
    }

    return interactions;
  }

  private async findInteraction(drug1: string, drug2: string): Promise<DrugInteraction | null> {
    if (!this.drugDatabase) return null;

    const interaction = this.drugDatabase.interactions.find(inter => 
      (inter.medications.includes(drug1.toLowerCase()) && inter.medications.includes(drug2.toLowerCase())) ||
      (inter.medications.includes(drug1.toUpperCase()) && inter.medications.includes(drug2.toUpperCase()))
    );

    return interaction || null;
  }

  // Generate prescription warnings
  async generatePrescriptionWarnings(medications: Medication[], patientId: string): Promise<PrescriptionWarning[]> {
    const warnings: PrescriptionWarning[] = [];
    
    // Get patient data
    const patientDoc = await getDoc(doc(db, 'users', patientId));
    const patient = patientDoc.data();

    if (!patient) return warnings;

    // Check each medication
    for (const medication of medications) {
      const drugInfo = await this.getDrugInfo(medication.activeIngredient);
      
      if (!drugInfo) continue;

      // Age warnings
      if (drugInfo.ageRestrictions) {
        const patientAge = this.calculateAge(patient.dateOfBirth?.toDate());
        if (drugInfo.ageRestrictions.min && patientAge < drugInfo.ageRestrictions.min) {
          warnings.push({
            type: 'age',
            severity: 'warning',
            message: `${medication.name} is not recommended for patients under ${drugInfo.ageRestrictions.min} years old`,
            recommendation: 'Consider alternative medication or consult specialist'
          });
        }
        if (drugInfo.ageRestrictions.max && patientAge > drugInfo.ageRestrictions.max) {
          warnings.push({
            type: 'age',
            severity: 'warning',
            message: `${medication.name} may require dosage adjustment for patients over ${drugInfo.ageRestrictions.max} years old`,
            recommendation: 'Consider dose reduction or monitoring'
          });
        }
      }

      // Pregnancy warnings
      if (patient.gender === 'female' && patient.pregnancyStatus === 'pregnant') {
        if (drugInfo.pregnancyCategory === 'D' || drugInfo.pregnancyCategory === 'X') {
          warnings.push({
            type: 'pregnancy',
            severity: 'error',
            message: `${medication.name} is contraindicated in pregnancy (Category ${drugInfo.pregnancyCategory})`,
            recommendation: 'Use alternative medication'
          });
        } else if (drugInfo.pregnancyCategory === 'C') {
          warnings.push({
            type: 'pregnancy',
            severity: 'warning',
            message: `${medication.name} should be used with caution in pregnancy (Category ${drugInfo.pregnancyCategory})`,
            recommendation: 'Weigh benefits against risks'
          });
        }
      }

      // Allergy warnings
      if (patient.allergies && patient.allergies.length > 0) {
        for (const allergy of patient.allergies) {
          if (medication.name.toLowerCase().includes(allergy.toLowerCase()) ||
              medication.genericName?.toLowerCase().includes(allergy.toLowerCase()) ||
              medication.activeIngredient.toLowerCase().includes(allergy.toLowerCase())) {
            warnings.push({
              type: 'allergy',
              severity: 'error',
              message: `Patient has documented allergy to ${allergy}`,
              recommendation: 'Do not prescribe - use alternative'
            });
          }
        }
      }

      // Condition warnings
      if (patient.medicalConditions && patient.medicalConditions.length > 0) {
        for (const condition of patient.medicalConditions) {
          const contraindication = await this.findContraindication(medication.activeIngredient, condition);
          if (contraindication) {
            warnings.push({
              type: 'condition',
              severity: contraindication.severity === 'contraindicated' ? 'error' : 'warning',
              message: `${medication.name} is contraindicated in ${condition}: ${contraindication.description}`,
              recommendation: contraindication.severity === 'contraindicated' ? 'Do not prescribe' : 'Use with caution'
            });
          }
        }
      }

      // Dosage warnings
      const dosageWarning = this.checkDosage(medication, patient);
      if (dosageWarning) {
        warnings.push(dosageWarning);
      }
    }

    return warnings;
  }

  // Dosage checking
  private checkDosage(medication: Medication, patient: any): PrescriptionWarning | null {
    // Parse dosage from string (simplified)
    const dosageMatch = medication.dosage.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)?/i);
    if (!dosageMatch) return null;

    const dosage = parseFloat(dosageMatch[1]);
    const unit = dosageMatch[2] || 'mg';

    // Check against standard dosage ranges (simplified)
    const standardDosages: { [key: string]: { min: number; max: number; unit: string } } = {
      'acetaminophen': { min: 325, max: 1000, unit: 'mg' },
      'ibuprofen': { min: 200, max: 800, unit: 'mg' },
      'amoxicillin': { min: 250, max: 875, unit: 'mg' },
      'lisinopril': { min: 2.5, max: 40, unit: 'mg' },
      'metformin': { min: 500, max: 2000, unit: 'mg' }
    };

    const standard = standardDosages[medication.activeIngredient.toLowerCase()];
    if (standard && unit === standard.unit) {
      if (dosage > standard.max) {
        return {
          type: 'dosage',
          severity: 'warning',
          message: `Dosage of ${dosage}${unit} exceeds recommended maximum of ${standard.max}${standard.unit}`,
          recommendation: 'Consider reducing dosage or consult specialist'
        };
      }
      if (dosage < standard.min) {
        return {
          type: 'dosage',
          severity: 'info',
          message: `Dosage of ${dosage}${unit} is below recommended minimum of ${standard.min}${standard.unit}`,
          recommendation: 'Verify dosage is appropriate for condition'
        };
      }
    }

    return null;
  }

  // Pediatric dosage calculator
  calculatePediatricDosage(weight: number, age: number, medicationName: string, dosagePerKg: number): DosageCalculator {
    const totalDose = weight * dosagePerKg;
    
    // Standard concentrations (simplified)
    const concentrations: { [key: string]: number } = {
      'acetaminophen': 160, // mg/5ml
      'ibuprofen': 100, // mg/5ml
      'amoxicillin': 125, // mg/5ml
      'azithromycin': 200, // mg/5ml
    };

    const concentration = concentrations[medicationName.toLowerCase()] || 100;
    const amount = totalDose / concentration;

    return {
      weight,
      age,
      dosage: dosagePerKg,
      frequency: 'every 6 hours',
      concentration,
      result: {
        amount: Math.round(amount * 10) / 10,
        unit: 'ml',
        frequency: 'every 6 hours',
        totalDaily: totalDose * 4, // Assuming 4 doses per day
        withinLimits: totalDose <= this.getMaxPediatricDose(medicationName, age, weight)
      }
    };
  }

  private getMaxPediatricDose(medication: string, age: number, weight: number): number {
    // Simplified maximum dose calculations
    const maxDoses: { [key: string]: (age: number, weight: number) => number } = {
      'acetaminophen': (age, weight) => Math.min(80 * weight, 4000), // 80mg/kg max, 4000mg daily max
      'ibuprofen': (age, weight) => Math.min(40 * weight, 2400), // 40mg/kg max, 2400mg daily max
      'amoxicillin': (age, weight) => Math.min(90 * weight, 4000), // 90mg/kg max, 4000mg daily max
    };

    const calculator = maxDoses[medication.toLowerCase()];
    return calculator ? calculator(age, weight) : 1000; // Default 1000mg
  }

  // Electronic prescription sending
  async sendPrescriptionToPharmacy(prescriptionId: string, pharmacyId: string): Promise<void> {
    try {
      const prescriptionRef = doc(db, 'prescriptions', prescriptionId);
      await updateDoc(prescriptionRef, {
        pharmacyId,
        sentToPharmacyAt: new Date(),
        status: 'sent_to_pharmacy'
      });

      // In production, integrate with pharmacy systems
      console.log(`Prescription ${prescriptionId} sent to pharmacy ${pharmacyId}`);
    } catch (error) {
      console.error('Error sending prescription to pharmacy:', error);
      throw error;
    }
  }

  // Get alternative medications
  async getAlternativeMedications(medicationName: string, patientId: string): Promise<Medication[]> {
    if (!this.drugDatabase) {
      await this.loadDrugDatabase();
    }

    const originalDrug = await this.getDrugInfo(medicationName);
    if (!originalDrug) return [];

    // Find medications in same category
    const alternatives = this.drugDatabase!.medications.filter(drug => 
      drug.category === originalDrug.category && 
      drug.name !== originalDrug.name &&
      drug.genericName !== originalDrug.genericName
    );

    // Convert to Medication format
    return alternatives.map(drug => ({
      id: `alt_${drug.ndc}`,
      name: drug.name,
      genericName: drug.genericName,
      dosage: `${drug.strength} ${drug.dosageForm}`,
      frequency: 'as directed',
      duration: 'as prescribed',
      route: drug.route as any,
      quantity: 30,
      refills: 3,
      activeIngredient: drug.activeIngredient,
      strength: drug.strength,
      ndc: drug.ndc
    }));
  }

  // Helper methods
  private async loadDrugDatabase(): Promise<void> {
    // In production, load from actual drug database API
    // For demo purposes, using mock data
    this.drugDatabase = {
      medications: [
        {
          ndc: '123456789',
          name: 'Tylenol',
          genericName: 'Acetaminophen',
          activeIngredient: 'acetaminophen',
          strength: '500mg',
          dosageForm: 'tablet',
          route: 'oral',
          category: 'analgesic',
          controlledSubstance: false,
          pregnancyCategory: 'B',
          commonSideEffects: ['nausea', 'headache'],
          seriousSideEffects: ['liver damage'],
          contraindications: ['severe liver impairment'],
          interactions: ['warfarin', 'alcohol']
        },
        // Add more medications...
      ],
      interactions: [
        {
          id: 'warfarin_acetaminophen',
          severity: 'moderate',
          description: 'Acetaminophen may enhance the anticoagulant effect of warfarin',
          medications: ['warfarin', 'acetaminophen'],
          recommendation: 'Monitor INR closely',
          sources: ['FDA Drug Interactions']
        }
      ],
      contraindications: [
        {
          medication: 'acetaminophen',
          condition: 'severe liver impairment',
          severity: 'major',
          description: 'Acetaminophen is contraindicated in severe liver disease',
        }
      ]
    };
  }

  private async getDrugInfo(activeIngredient: string): Promise<DrugInfo | null> {
    if (!this.drugDatabase) {
      await this.loadDrugDatabase();
    }

    return this.drugDatabase!.medications.find(drug => 
      drug.activeIngredient.toLowerCase() === activeIngredient.toLowerCase()
    ) || null;
  }

  private async getCurrentMedications(patientId: string): Promise<Medication[]> {
    const prescriptionsQuery = query(
      collection(db, 'prescriptions'),
      where('patientId', '==', patientId),
      where('status', '==', 'active')
    );

    const snapshot = await getDocs(prescriptionsQuery);
    const medications: Medication[] = [];
    
    snapshot.forEach(doc => {
      const prescription = doc.data() as Prescription;
      medications.push(...prescription.medications);
    });

    return medications;
  }

  private async findContraindication(medication: string, condition: string): Promise<DrugContraindication | null> {
    if (!this.drugDatabase) return null;

    return this.drugDatabase.contraindications.find(contra => 
      contra.medication.toLowerCase() === medication.toLowerCase() &&
      contra.condition.toLowerCase() === condition.toLowerCase()
    ) || null;
  }

  private calculateAge(dateOfBirth?: Date): number {
    if (!dateOfBirth) return 30; // Default age
    
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }

  // Get generic alternatives
  async getGenericAlternatives(medicationName: string): Promise<Medication[]> {
    if (!this.drugDatabase) {
      await this.loadDrugDatabase();
    }

    const originalDrug = await this.getDrugInfo(medicationName);
    if (!originalDrug || !originalDrug.genericName) return [];

    // Find other brand names with same generic
    const alternatives = this.drugDatabase!.medications.filter(drug => 
      drug.genericName === originalDrug.genericName && 
      drug.name !== originalDrug.name
    );

    return alternatives.map(drug => ({
      id: `gen_${drug.ndc}`,
      name: drug.name,
      genericName: drug.genericName,
      dosage: `${drug.strength} ${drug.dosageForm}`,
      frequency: 'as directed',
      duration: 'as prescribed',
      route: drug.route as any,
      quantity: 30,
      refills: 3,
      activeIngredient: drug.activeIngredient,
      strength: drug.strength,
      ndc: drug.ndc
    }));
  }

  // Check for therapeutic duplication
  async checkTherapeuticDuplication(medications: Medication[]): Promise<string[]> {
    const duplicates: string[] = [];
    const categories: { [key: string]: string[] } = {};

    // Group by therapeutic category
    for (const med of medications) {
      const drugInfo = await this.getDrugInfo(med.activeIngredient);
      if (drugInfo) {
        if (!categories[drugInfo.category]) {
          categories[drugInfo.category] = [];
        }
        categories[drugInfo.category].push(med.name);
      }
    }

    // Check for duplicates in same category
    for (const [category, meds] of Object.entries(categories)) {
      if (meds.length > 1) {
        duplicates.push(`Therapeutic duplication detected in ${category}: ${meds.join(', ')}`);
      }
    }

    return duplicates;
  }
}

export const prescriptionService = PrescriptionService.getInstance();
