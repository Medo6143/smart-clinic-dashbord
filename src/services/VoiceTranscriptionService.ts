export interface TranscriptionResult {
  text: string;
  confidence: number;
  duration: number;
  words: WordTiming[];
  speaker?: string;
  timestamp: Date;
  language: string;
}

export interface WordTiming {
  word: string;
  start: number;
  end: number;
  confidence: number;
}

export interface ClinicalNote {
  id: string;
  patientId: string;
  doctorId: string;
  type: 'consultation' | 'progress' | 'discharge' | 'referral' | 'procedure';
  transcription: TranscriptionResult;
  structuredContent: StructuredClinicalContent;
  template: ClinicalTemplate;
  status: 'draft' | 'review' | 'finalized' | 'signed';
  createdAt: Date;
  updatedAt: Date;
  reviewedAt?: Date;
  signedAt?: Date;
}

export interface StructuredClinicalContent {
  chiefComplaint: string;
  historyOfPresentIllness: string;
  assessment: string;
  plan: AssessmentPlan[];
  medications: MedicationChange[];
  vitals: VitalSigns;
  examinations: Examination[];
  allergies: string[];
  diagnoses: Diagnosis[];
  procedures: Procedure[];
  followUp: FollowUpInstructions;
}

export interface AssessmentPlan {
  problem: string;
  assessment: string;
  plan: string;
  priority: 'high' | 'medium' | 'low';
}

export interface MedicationChange {
  name: string;
  action: 'start' | 'stop' | 'modify' | 'continue';
  dosage?: string;
  frequency?: string;
  duration?: string;
  reason: string;
}

export interface VitalSigns {
  bloodPressure?: string;
  heartRate?: number;
  temperature?: number;
  respiratoryRate?: number;
  oxygenSaturation?: number;
  weight?: number;
  height?: number;
  bmi?: number;
}

export interface Examination {
  system: string;
  findings: string;
  normal: boolean;
}

export interface Diagnosis {
  condition: string;
  icd10Code: string;
  status: 'confirmed' | 'suspected' | 'ruled_out';
  acute: boolean;
  chronic: boolean;
}

export interface Procedure {
  name: string;
  indication: string;
  status: 'planned' | 'completed' | 'cancelled';
  complications?: string;
}

export interface FollowUpInstructions {
  timeframe: string;
  instructions: string[];
  redFlags: string[];
  contactInfo: string;
}

export interface ClinicalTemplate {
  id: string;
  name: string;
  specialty: string;
  sections: TemplateSection[];
  prompts: string[];
  autoFillFields: string[];
}

export interface TemplateSection {
  name: string;
  required: boolean;
  prompt: string;
  options?: string[];
  fieldType: 'text' | 'textarea' | 'select' | 'checkbox' | 'number';
}

class VoiceTranscriptionService {
  private static instance: VoiceTranscriptionService;
  private recognition: SpeechRecognition | null = null;
  private isRecording = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  static getInstance(): VoiceTranscriptionService {
    if (!VoiceTranscriptionService.instance) {
      VoiceTranscriptionService.instance = new VoiceTranscriptionService();
    }
    return VoiceTranscriptionService.instance;
  }

  // Initialize speech recognition
  initializeSpeechRecognition(): boolean {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.error('Speech recognition not supported');
      return false;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();
    
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';

    return true;
  }

  // Start real-time transcription
  async startRealTimeTranscription(
    onResult: (result: string, isFinal: boolean) => void,
    onError: (error: string) => void
  ): Promise<void> {
    if (!this.recognition && !this.initializeSpeechRecognition()) {
      onError('Speech recognition not available');
      return;
    }

    if (this.isRecording) {
      onError('Already recording');
      return;
    }

    this.recognition!.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;

        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        onResult(finalTranscript, true);
      }
      if (interimTranscript) {
        onResult(interimTranscript, false);
      }
    };

    this.recognition!.onerror = (event) => {
      onError(`Speech recognition error: ${event.error}`);
    };

    this.recognition!.onend = () => {
      this.isRecording = false;
    };

    try {
      this.recognition!.start();
      this.isRecording = true;
    } catch (error) {
      onError(`Failed to start speech recognition: ${error}`);
    }
  }

  // Stop real-time transcription
  stopRealTimeTranscription(): void {
    if (this.recognition && this.isRecording) {
      this.recognition.stop();
      this.isRecording = false;
    }
  }

  // Record and transcribe audio file
  async recordAndTranscribe(
    onProgress?: (progress: number) => void
  ): Promise<TranscriptionResult> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        this.audioChunks.push(event.data);
      };

      this.mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
        const transcription = await this.transcribeAudioFile(audioBlob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
        
        return transcription;
      };

      this.mediaRecorder.start();
      
      // Return a promise that resolves when recording stops
      return new Promise((resolve, reject) => {
        this.mediaRecorder!.onstop = async () => {
          try {
            const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
            const transcription = await this.transcribeAudioFile(audioBlob);
            resolve(transcription);
          } catch (error) {
            reject(error);
          }
        };

        this.mediaRecorder!.onerror = (event) => {
          reject(new Error('Recording failed'));
        };
      });

    } catch (error) {
      throw new Error(`Failed to start recording: ${error}`);
    }
  }

  // Stop recording
  stopRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
  }

  // Transcribe audio file (mock implementation)
  private async transcribeAudioFile(audioBlob: Blob): Promise<TranscriptionResult> {
    // In production, send to speech-to-text API (Google Cloud, Azure, etc.)
    // For demo purposes, return mock transcription
    
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          text: "Patient presents with headache and nausea for the past two days. Reports mild to moderate pain, 6/10 severity. No fever, no recent trauma. Takes ibuprofen with partial relief. Past medical history significant for migraines. On examination, vital signs stable, neurological exam normal.",
          confidence: 0.92,
          duration: 15.5,
          words: this.generateWordTiming(),
          timestamp: new Date(),
          language: 'en-US'
        });
      }, 2000);
    });
  }

  // Process clinical transcription
  async processClinicalTranscription(
    transcription: TranscriptionResult,
    template: ClinicalTemplate
  ): Promise<StructuredClinicalContent> {
    const text = transcription.text.toLowerCase();
    
    // Extract structured information using NLP techniques
    const structuredContent: StructuredClinicalContent = {
      chiefComplaint: this.extractChiefComplaint(text),
      historyOfPresentIllness: this.extractHistory(text),
      assessment: this.extractAssessment(text),
      plan: this.extractPlan(text),
      medications: this.extractMedications(text),
      vitals: this.extractVitals(text),
      examinations: this.extractExaminations(text),
      allergies: this.extractAllergies(text),
      diagnoses: this.extractDiagnoses(text),
      procedures: this.extractProcedures(text),
      followUp: this.extractFollowUp(text)
    };

    return structuredContent;
  }

  // Generate clinical note from template
  generateClinicalNote(
    structuredContent: StructuredClinicalContent,
    template: ClinicalTemplate
  ): string {
    let note = '';

    for (const section of template.sections) {
      note += `## ${section.name}\n\n`;
      
      switch (section.name.toLowerCase()) {
        case 'chief complaint':
          note += structuredContent.chiefComplaint || 'Not documented';
          break;
        case 'history of present illness':
          note += structuredContent.historyOfPresentIllness || 'Not documented';
          break;
        case 'assessment':
          note += structuredContent.assessment || 'Not documented';
          break;
        case 'plan':
          structuredContent.plan.forEach(plan => {
            note += `**Problem:** ${plan.problem}\n`;
            note += `**Assessment:** ${plan.assessment}\n`;
            note += `**Plan:** ${plan.plan}\n\n`;
          });
          break;
        case 'vitals':
          const vitals = structuredContent.vitals;
          note += `BP: ${vitals.bloodPressure || 'Not recorded'}\n`;
          note += `HR: ${vitals.heartRate || 'Not recorded'}\n`;
          note += `Temp: ${vitals.temperature || 'Not recorded'}\n`;
          note += `RR: ${vitals.respiratoryRate || 'Not recorded'}\n`;
          note += `O2 Sat: ${vitals.oxygenSaturation || 'Not recorded'}\n`;
          break;
        case 'medications':
          structuredContent.medications.forEach(med => {
            note += `${med.action}: ${med.name}`;
            if (med.dosage) note += ` ${med.dosage}`;
            if (med.frequency) note += ` ${med.frequency}`;
            note += ` - ${med.reason}\n`;
          });
          break;
        default:
          note += 'Not documented';
      }
      
      note += '\n\n';
    }

    return note;
  }

  // Auto-complete suggestions
  async getAutoCompleteSuggestions(
    partialText: string,
    context: 'medication' | 'diagnosis' | 'symptom' | 'procedure'
  ): Promise<string[]> {
    // Mock implementation - in production, use medical terminology database
    const suggestions: { [key: string]: string[] } = {
      medication: ['acetaminophen', 'ibuprofen', 'lisinopril', 'metformin', 'amoxicillin'],
      diagnosis: ['hypertension', 'diabetes mellitus', 'asthma', 'migraine', 'pneumonia'],
      symptom: ['headache', 'chest pain', 'shortness of breath', 'nausea', 'dizziness'],
      procedure: ['echocardiogram', 'chest x-ray', 'CBC', 'MRI', 'CT scan']
    };

    return suggestions[context] || [];
  }

  // Medical terminology validation
  validateMedicalTerminology(text: string): {
    valid: boolean;
    suggestions: string[];
    corrections: { original: string; correction: string }[];
  } {
    // Mock implementation - in production, use medical dictionary
    const medicalTerms = ['hypertension', 'diabetes', 'pneumonia', 'migraine', 'asthma'];
    const words = text.toLowerCase().split(/\s+/);
    
    const corrections: { original: string; correction: string }[] = [];
    const suggestions: string[] = [];

    words.forEach(word => {
      // Check for common misspellings
      if (word.includes('hypertension') && word !== 'hypertension') {
        corrections.push({ original: word, correction: 'hypertension' });
      }
      if (word.includes('diabetes') && word !== 'diabetes') {
        corrections.push({ original: word, correction: 'diabetes' });
      }
    });

    return {
      valid: corrections.length === 0,
      suggestions,
      corrections
    };
  }

  // Helper methods for extracting information
  private extractChiefComplaint(text: string): string {
    const patterns = [
      /patient presents with (.+?)\./i,
      /chief complaint: (.+?)\./i,
      /complains of (.+?)\./i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return 'Not clearly stated';
  }

  private extractHistory(text: string): string {
    // Extract sentences that contain temporal information
    const sentences = text.split('.').filter(s => s.trim());
    const historySentences = sentences.filter(s => 
      s.includes('for the past') ||
      s.includes('since') ||
      s.includes('history of') ||
      s.includes('reports')
    );

    return historySentences.join('. ') || 'Not documented';
  }

  private extractAssessment(text: string): string {
    const patterns = [
      /assessment: (.+?)\./i,
      /my assessment is (.+?)\./i,
      /i believe (.+?)\./i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return 'Not documented';
  }

  private extractPlan(text: string): AssessmentPlan[] {
    const plans: AssessmentPlan[] = [];
    
    // Look for plan-related sentences
    const planPatterns = [
      /plan: (.+?)\./gi,
      /i will (.+?)\./gi,
      /recommend (.+?)\./gi
    ];

    for (const pattern of planPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          plans.push({
            problem: 'General',
            assessment: 'Clinical assessment',
            plan: match.replace(/plan: |i will |recommend /gi, '').trim(),
            priority: 'medium'
          });
        });
      }
    }

    return plans;
  }

  private extractMedications(text: string): MedicationChange[] {
    const medications: MedicationChange[] = [];
    const medicationNames = ['tylenol', 'acetaminophen', 'ibuprofen', 'advil', 'motrin', 'aspirin'];
    
    medicationNames.forEach(med => {
      if (text.includes(med)) {
        medications.push({
          name: med,
          action: 'continue',
          reason: 'Patient reports taking this medication'
        });
      }
    });

    return medications;
  }

  private extractVitals(text: string): VitalSigns {
    const vitals: VitalSigns = {};
    
    // Extract blood pressure
    const bpMatch = text.match(/bp[:\s]*(\d{2,3})\/(\d{2,3})/i);
    if (bpMatch) {
      vitals.bloodPressure = `${bpMatch[1]}/${bpMatch[2]}`;
    }
    
    // Extract heart rate
    const hrMatch = text.match(/hr[:\s]*(\d{2,3})/i);
    if (hrMatch) {
      vitals.heartRate = parseInt(hrMatch[1]);
    }
    
    // Extract temperature
    const tempMatch = text.match(/temp[:\s]*(\d{2,3}\.\d)/i);
    if (tempMatch) {
      vitals.temperature = parseFloat(tempMatch[1]);
    }

    return vitals;
  }

  private extractExaminations(text: string): Examination[] {
    const examinations: Examination[] = [];
    
    // Look for examination findings
    const examPatterns = [
      /head: (.+?)\./gi,
      /heart: (.+?)\./gi,
      /lungs: (.+?)\./gi,
      /abdomen: (.+?)\./gi
    ];

    for (const pattern of examPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const [system, findings] = match.split(':');
          examinations.push({
            system: system.trim(),
            findings: findings.trim(),
            normal: findings.includes('normal') || findings.includes('unremarkable')
          });
        });
      }
    }

    return examinations;
  }

  private extractAllergies(text: string): string[] {
    const allergies: string[] = [];
    
    if (text.includes('no known allergies') || text.includes('nka')) {
      return ['No known allergies'];
    }
    
    const allergyMatch = text.match(/allergic to (.+?)\./i);
    if (allergyMatch) {
      const allergyList = allergyMatch[1].split(',').map(a => a.trim());
      allergies.push(...allergyList);
    }

    return allergies;
  }

  private extractDiagnoses(text: string): Diagnosis[] {
    const diagnoses: Diagnosis[] = [];
    
    // Look for diagnosis statements
    const diagnosisPatterns = [
      /diagnosis: (.+?)\./gi,
      /diagnosed with (.+?)\./gi
    ];

    for (const pattern of diagnosisPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const diagnosis = match.replace(/diagnosis: |diagnosed with /gi, '').trim();
          diagnoses.push({
            condition: diagnosis,
            icd10Code: 'Unknown', // Would lookup in real system
            status: 'confirmed',
            acute: false,
            chronic: diagnosis.includes('chronic')
          });
        });
      }
    }

    return diagnoses;
  }

  private extractProcedures(text: string): Procedure[] {
    const procedures: Procedure[] = [];
    
    // Look for procedure mentions
    const procedureMatch = text.match(/(.+?) (?:test|scan|x-ray|ultrasound)/gi);
    if (procedureMatch) {
      procedureMatch.forEach(proc => {
        procedures.push({
          name: proc.trim(),
          indication: 'Diagnostic evaluation',
          status: 'planned'
        });
      });
    }

    return procedures;
  }

  private extractFollowUp(text: string): FollowUpInstructions {
    const followUp: FollowUpInstructions = {
      timeframe: '1 week',
      instructions: [],
      redFlags: [],
      contactInfo: 'Call office for concerns'
    };
    
    // Look for follow-up instructions
    const followUpMatch = text.match(/follow up (.+?)\./i);
    if (followUpMatch) {
      followUp.timeframe = followUpMatch[1];
    }
    
    // Look for red flags
    if (text.includes('worsening') || text.includes('severe')) {
      followUp.redFlags.push('Worsening symptoms');
    }

    return followUp;
  }

  private generateWordTiming(): WordTiming[] {
    const words = "Patient presents with headache and nausea for the past two days".split(' ');
    let currentTime = 0;
    
    return words.map(word => {
      const duration = Math.random() * 0.5 + 0.2;
      const timing: WordTiming = {
        word,
        start: currentTime,
        end: currentTime + duration,
        confidence: 0.9 + Math.random() * 0.1
      };
      currentTime += duration;
      return timing;
    });
  }
}

// Extend SpeechRecognition interface for TypeScript
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

export const voiceTranscriptionService = VoiceTranscriptionService.getInstance();
