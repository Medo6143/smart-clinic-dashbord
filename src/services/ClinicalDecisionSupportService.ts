import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface Symptom {
  id: string;
  name: string;
  description: string;
  severity: 'mild' | 'moderate' | 'severe';
  duration: string;
  onset: 'sudden' | 'gradual';
  associatedSymptoms: string[];
}

export interface DiagnosisSuggestion {
  condition: string;
  icd10Code: string;
  probability: number;
  confidence: 'low' | 'medium' | 'high';
  supportingSymptoms: string[];
  missingSymptoms: string[];
  riskFactors: string[];
  recommendations: string[];
  urgent: boolean;
  differentialDiagnoses: DifferentialDiagnosis[];
}

export interface DifferentialDiagnosis {
  condition: string;
  probability: number;
  keyDistinguishingFeatures: string[];
  recommendedTests: string[];
}

export interface TreatmentProtocol {
  condition: string;
  firstLine: TreatmentOption[];
  secondLine: TreatmentOption[];
  alternative: TreatmentOption[];
  lifestyle: LifestyleRecommendation[];
  followUp: FollowUpPlan;
  redFlags: string[];
  references: string[];
}

export interface TreatmentOption {
  medication: string;
  dosage: string;
  duration: string;
  instructions: string;
  contraindications: string[];
  sideEffects: string[];
  effectiveness: number;
}

export interface LifestyleRecommendation {
  category: 'diet' | 'exercise' | 'sleep' | 'stress' | 'other';
  recommendation: string;
  priority: 'essential' | 'recommended' | 'optional';
}

export interface FollowUpPlan {
  timeframe: string;
  whatToMonitor: string[];
  whenToReturn: string;
  whenToSeekUrgentCare: string[];
}

export interface ClinicalGuideline {
  id: string;
  title: string;
  condition: string;
  organization: string;
  year: number;
  summary: string;
  recommendations: GuidelineRecommendation[];
  evidenceLevel: 'A' | 'B' | 'C' | 'D';
  lastUpdated: any;
}

export interface GuidelineRecommendation {
  grade: 'strong' | 'moderate' | 'weak';
  recommendation: string;
  evidence: string;
  quality: 'high' | 'moderate' | 'low';
}

export interface LabResult {
  test: string;
  value: number | string;
  unit: string;
  referenceRange: string;
  status: 'normal' | 'high' | 'low' | 'critical';
  abnormal: boolean;
  clinicalSignificance: string;
}

export interface RiskAssessment {
  condition: string;
  riskScore: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'very_high';
  factors: RiskFactor[];
  recommendations: string[];
  screeningInterval: string;
}

export interface RiskFactor {
  factor: string;
  value: string | number;
  impact: 'positive' | 'negative' | 'neutral';
  weight: number;
}

class ClinicalDecisionSupportService {
  private static instance: ClinicalDecisionSupportService;
  private symptomDatabase: Map<string, Symptom[]> = new Map();
  private diagnosisDatabase: Map<string, DiagnosisSuggestion[]> = new Map();
  private treatmentProtocols: Map<string, TreatmentProtocol> = new Map();
  private clinicalGuidelines: ClinicalGuideline[] = [];

  static getInstance(): ClinicalDecisionSupportService {
    if (!ClinicalDecisionSupportService.instance) {
      ClinicalDecisionSupportService.instance = new ClinicalDecisionSupportService();
    }
    return ClinicalDecisionSupportService.instance;
  }

  // Symptom-based diagnosis assistance
  async analyzeSymptoms(symptoms: Symptom[], patientId: string): Promise<DiagnosisSuggestion[]> {
    await this.loadSymptomDatabase();
    
    const suggestions: DiagnosisSuggestion[] = [];
    const symptomNames = symptoms.map(s => s.name.toLowerCase());

    // Analyze symptom combinations
    for (const [condition, conditionSymptoms] of this.diagnosisDatabase) {
      const match = this.calculateSymptomMatch(symptomNames, conditionSymptoms);
      
      if (match.probability > 0.1) { // Threshold for consideration
        suggestions.push({
          condition,
          icd10Code: this.getICD10Code(condition),
          probability: match.probability,
          confidence: this.calculateConfidence(match, symptoms),
          supportingSymptoms: match.supporting,
          missingSymptoms: match.missing,
          riskFactors: await this.getRiskFactors(condition, patientId),
          recommendations: this.getInitialRecommendations(condition),
          urgent: this.isUrgentCondition(condition),
          differentialDiagnoses: await this.getDifferentialDiagnoses(condition, symptoms)
        });
      }
    }

    // Sort by probability and confidence
    return suggestions.sort((a, b) => {
      const scoreA = a.probability * (a.confidence === 'high' ? 3 : a.confidence === 'medium' ? 2 : 1);
      const scoreB = b.probability * (b.confidence === 'high' ? 3 : b.confidence === 'medium' ? 2 : 1);
      return scoreB - scoreA;
    }).slice(0, 10); // Top 10 suggestions
  }

  // Treatment protocol recommendations
  async getTreatmentProtocol(condition: string, patientId: string): Promise<TreatmentProtocol | null> {
    await this.loadTreatmentProtocols();
    
    const protocol = this.treatmentProtocols.get(condition.toLowerCase());
    if (!protocol) return null;

    // Customize based on patient factors
    const patient = await this.getPatientData(patientId);
    const customizedProtocol = this.customizeProtocol(protocol, patient);

    return customizedProtocol;
  }

  // Lab result interpretation
  async interpretLabResults(results: LabResult[], patientId: string): Promise<{
    interpretations: string[];
    recommendations: string[];
    urgentFindings: string[];
    patterns: string[];
  }> {
    const interpretations: string[] = [];
    const recommendations: string[] = [];
    const urgentFindings: string[] = [];
    const patterns: string[] = [];

    // Analyze individual results
    for (const result of results) {
      if (result.abnormal) {
        const interpretation = this.interpretAbnormalResult(result);
        interpretations.push(interpretation.message);
        
        if (interpretation.urgent) {
          urgentFindings.push(`Urgent: ${result.test} - ${interpretation.message}`);
        }
        
        recommendations.push(...interpretation.recommendations);
      }
    }

    // Look for patterns
    const patternsFound = this.identifyLabPatterns(results);
    patterns.push(...patternsFound);

    // Generate pattern-specific recommendations
    for (const pattern of patternsFound) {
      recommendations.push(...this.getPatternRecommendations(pattern));
    }

    return { interpretations, recommendations, urgentFindings, patterns };
  }

  // Risk assessment
  async assessRisk(condition: string, patientId: string): Promise<RiskAssessment> {
    const patient = await this.getPatientData(patientId);
    const factors = this.calculateRiskFactors(condition, patient);
    
    const riskScore = this.calculateRiskScore(factors);
    const riskLevel = this.determineRiskLevel(riskScore);

    return {
      condition,
      riskScore,
      riskLevel,
      factors,
      recommendations: this.getRiskRecommendations(condition, riskLevel),
      screeningInterval: this.getScreeningInterval(condition, riskLevel)
    };
  }

  // Clinical guidelines lookup
  async getClinicalGuidelines(condition: string): Promise<ClinicalGuideline[]> {
    await this.loadClinicalGuidelines();
    
    return this.clinicalGuidelines.filter(guideline => 
      guideline.condition.toLowerCase().includes(condition.toLowerCase())
    );
  }

  // Drug interaction checking (integrated with prescription service)
  async checkMedicationInteractions(medications: string[]): Promise<{
    interactions: string[];
    severity: 'minor' | 'moderate' | 'major' | 'contraindicated';
    recommendations: string[];
  }> {
    // This would integrate with the PrescriptionService
    // For now, return mock data
    return {
      interactions: [],
      severity: 'minor',
      recommendations: []
    };
  }

  // Preventive care recommendations
  async getPreventiveCareRecommendations(patientId: string): Promise<{
    vaccinations: VaccineRecommendation[];
    screenings: ScreeningRecommendation[];
    lifestyle: LifestyleRecommendation[];
  }> {
    const patient = await this.getPatientData(patientId);
    const age = this.calculateAge(patient.dateOfBirth?.toDate());
    const gender = patient.gender;

    return {
      vaccinations: this.getVaccinationRecommendations(age, gender),
      screenings: this.getScreeningRecommendations(age, gender, patient.medicalConditions || []),
      lifestyle: this.getLifestyleRecommendations(age, patient.riskFactors || [])
    };
  }

  // Helper methods
  private async loadSymptomDatabase(): Promise<void> {
    if (this.symptomDatabase.size > 0) return;

    // Mock symptom database - in production, load from medical database
    const mockSymptoms: Symptom[] = [
      {
        id: 'chest_pain',
        name: 'Chest Pain',
        description: 'Pain or discomfort in the chest area',
        severity: 'severe',
        duration: 'acute',
        onset: 'sudden',
        associatedSymptoms: ['shortness of breath', 'sweating', 'nausea']
      },
      {
        id: 'headache',
        name: 'Headache',
        description: 'Pain in the head or neck region',
        severity: 'moderate',
        duration: 'chronic',
        onset: 'gradual',
        associatedSymptoms: ['nausea', 'sensitivity to light', 'dizziness']
      }
      // Add more symptoms...
    ];

    this.symptomDatabase.set('general', mockSymptoms);
  }

  private calculateSymptomMatch(symptoms: string[], conditionSymptoms: DiagnosisSuggestion[]): {
    probability: number;
    supporting: string[];
    missing: string[];
  } {
    // Simplified matching algorithm
    const supporting = symptoms.filter(s => 
      conditionSymptoms.some(cs => cs.supportingSymptoms.includes(s))
    );
    
    const totalRequired = conditionSymptoms.reduce((sum, cs) => sum + cs.supportingSymptoms.length, 0);
    const probability = supporting.length / totalRequired;
    
    return {
      probability,
      supporting,
      missing: [] // Calculate missing symptoms
    };
  }

  private calculateConfidence(match: any, symptoms: Symptom[]): 'low' | 'medium' | 'high' {
    if (match.probability > 0.8) return 'high';
    if (match.probability > 0.5) return 'medium';
    return 'low';
  }

  private getICD10Code(condition: string): string {
    // Mock ICD-10 codes
    const codes: { [key: string]: string } = {
      'hypertension': 'I10',
      'diabetes': 'E11',
      'asthma': 'J45',
      'migraine': 'G43'
    };
    return codes[condition.toLowerCase()] || 'Unknown';
  }

  private async getRiskFactors(condition: string, patientId: string): Promise<string[]> {
    // Mock implementation
    return ['age', 'family history', 'obesity'];
  }

  private getInitialRecommendations(condition: string): string[] {
    // Mock implementation
    return ['Order lab tests', 'Consider imaging', 'Refer to specialist'];
  }

  private isUrgentCondition(condition: string): boolean {
    const urgentConditions = ['heart attack', 'stroke', 'pulmonary embolism', 'meningitis'];
    return urgentConditions.includes(condition.toLowerCase());
  }

  private async getDifferentialDiagnoses(condition: string, symptoms: Symptom[]): Promise<DifferentialDiagnosis[]> {
    // Mock implementation
    return [
      {
        condition: 'Alternative 1',
        probability: 0.3,
        keyDistinguishingFeatures: ['Feature A', 'Feature B'],
        recommendedTests: ['Test 1', 'Test 2']
      }
    ];
  }

  private async loadTreatmentProtocols(): Promise<void> {
    if (this.treatmentProtocols.size > 0) return;

    // Mock treatment protocols
    const mockProtocol: TreatmentProtocol = {
      condition: 'hypertension',
      firstLine: [
        {
          medication: 'Lisinopril',
          dosage: '10mg daily',
          duration: 'ongoing',
          instructions: 'Take with or without food',
          contraindications: ['pregnancy', 'angioedema'],
          sideEffects: ['cough', 'dizziness'],
          effectiveness: 0.85
        }
      ],
      secondLine: [],
      alternative: [],
      lifestyle: [
        {
          category: 'diet',
          recommendation: 'Reduce sodium intake',
          priority: 'essential'
        }
      ],
      followUp: {
        timeframe: '1 month',
        whatToMonitor: ['blood pressure', 'kidney function'],
        whenToReturn: '1 month',
        whenToSeekUrgentCare: ['severe headache', 'chest pain']
      },
      redFlags: ['severe headache', 'vision changes', 'chest pain'],
      references: ['ACC/AHA Guidelines 2023']
    };

    this.treatmentProtocols.set('hypertension', mockProtocol);
  }

  private async getPatientData(patientId: string): Promise<any> {
    const patientDoc = await getDoc(doc(db, 'users', patientId));
    return patientDoc.data() || {};
  }

  private customizeProtocol(protocol: TreatmentProtocol, patient: any): TreatmentProtocol {
    // Customize based on age, gender, comorbidities, allergies
    // This is a simplified implementation
    return protocol;
  }

  private interpretAbnormalResult(result: LabResult): {
    message: string;
    urgent: boolean;
    recommendations: string[];
  } {
    // Mock interpretation logic
    return {
      message: `${result.test} is ${result.status}`,
      urgent: result.status === 'critical',
      recommendations: ['Repeat test', 'Consider clinical context']
    };
  }

  private identifyLabPatterns(results: LabResult[]): string[] {
    const patterns: string[] = [];
    
    // Look for common patterns
    const elevatedLiverEnzymes = results.filter(r => 
      r.test.includes('AST') || r.test.includes('ALT')
    ).every(r => r.status === 'high');
    
    if (elevatedLiverEnzymes) {
      patterns.push('Elevated liver enzymes pattern');
    }

    return patterns;
  }

  private getPatternRecommendations(pattern: string): string[] {
    const recommendations: { [key: string]: string[] } = {
      'Elevated liver enzymes pattern': ['Check medication list', 'Order hepatitis panel', 'Avoid hepatotoxic drugs']
    };
    
    return recommendations[pattern] || [];
  }

  private calculateRiskFactors(condition: string, patient: any): RiskFactor[] {
    // Mock implementation
    return [
      {
        factor: 'Age',
        value: patient.age || 50,
        impact: 'negative',
        weight: 0.3
      }
    ];
  }

  private calculateRiskScore(factors: RiskFactor[]): number {
    return factors.reduce((score, factor) => {
      const factorScore = factor.impact === 'positive' ? -1 : factor.impact === 'negative' ? 1 : 0;
      return score + (factorScore * factor.weight);
    }, 0) * 100;
  }

  private determineRiskLevel(score: number): 'low' | 'moderate' | 'high' | 'very_high' {
    if (score < 20) return 'low';
    if (score < 40) return 'moderate';
    if (score < 60) return 'high';
    return 'very_high';
  }

  private getRiskRecommendations(condition: string, riskLevel: string): string[] {
    return [
      'Increase monitoring frequency',
      'Consider preventive measures',
      'Educate on warning signs'
    ];
  }

  private getScreeningInterval(condition: string, riskLevel: string): string {
    const intervals: { [key: string]: { [key: string]: string } } = {
      'hypertension': {
        'low': 'Annually',
        'moderate': 'Every 6 months',
        'high': 'Every 3 months',
        'very_high': 'Monthly'
      }
    };
    
    return intervals[condition]?.[riskLevel] || 'Annually';
  }

  private async loadClinicalGuidelines(): Promise<void> {
    if (this.clinicalGuidelines.length > 0) return;

    // Mock guidelines
    this.clinicalGuidelines = [
      {
        id: 'acc_aha_hypertension_2023',
        title: 'ACC/AHA Guidelines for Hypertension',
        condition: 'Hypertension',
        organization: 'ACC/AHA',
        year: 2023,
        summary: 'Comprehensive guidelines for hypertension management',
        recommendations: [
          {
            grade: 'strong',
            recommendation: 'Treat hypertension to reduce cardiovascular risk',
            evidence: 'Multiple RCTs',
            quality: 'high'
          }
        ],
        evidenceLevel: 'A',
        lastUpdated: new Date('2023-01-01')
      }
    ];
  }

  private calculateAge(dateOfBirth?: Date): number {
    if (!dateOfBirth) return 50;
    
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }

  private getVaccinationRecommendations(age: number, gender: string): VaccineRecommendation[] {
    // Mock implementation
    return [
      {
        vaccine: 'Influenza',
        recommended: true,
        schedule: 'Annually',
        urgency: 'routine'
      }
    ];
  }

  private getScreeningRecommendations(age: number, gender: string, conditions: string[]): ScreeningRecommendation[] {
    // Mock implementation
    return [
      {
        test: 'Blood pressure',
        frequency: 'Annually',
        startingAge: 18
      }
    ];
  }

  private getLifestyleRecommendations(age: number, riskFactors: string[]): LifestyleRecommendation[] {
    // Mock implementation
    return [
      {
        category: 'exercise',
        recommendation: '150 minutes moderate exercise per week',
        priority: 'essential'
      }
    ];
  }
}

interface VaccineRecommendation {
  vaccine: string;
  recommended: boolean;
  schedule: string;
  urgency: 'routine' | 'urgent' | 'optional';
}

interface ScreeningRecommendation {
  test: string;
  frequency: string;
  startingAge: number;
}

export const clinicalDecisionSupportService = ClinicalDecisionSupportService.getInstance();
