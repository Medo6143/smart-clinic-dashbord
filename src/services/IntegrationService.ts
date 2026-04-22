import { doc, updateDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface PaymentGateway {
  id: string;
  name: string;
  provider: 'stripe' | 'paypal' | 'square' | 'custom';
  status: 'active' | 'inactive' | 'test';
  configuration: {
    publicKey?: string;
    secretKey?: string; // Encrypted
    webhookSecret?: string;
    currency: string;
    supportedMethods: string[];
    testMode: boolean;
  };
  fees: {
    percentage: number;
    fixed: number;
  };
  limits: {
    minAmount: number;
    maxAmount: number;
  };
  webhooks: string[];
  lastTransaction?: Date;
  totalProcessed: number;
  successRate: number;
}

export interface InsuranceProvider {
  id: string;
  name: string;
  code: string;
  type: 'private' | 'public' | 'employer';
  status: 'active' | 'inactive';
  configuration: {
    apiEndpoint?: string;
    authType: 'basic' | 'oauth' | 'api_key';
    credentials?: { [key: string]: string };
    eligibilityCheck: boolean;
    claimsSubmission: boolean;
    priorAuth: boolean;
    realTimeAdjudication: boolean;
  };
  coverageRules: {
    copay: number;
    deductible: number;
    coinsurance: number;
    maxCoverage: number;
    excludedServices: string[];
    preAuthRequired: string[];
  };
  contactInfo: {
    phone: string;
    email: string;
    address?: string;
    claimsAddress?: string;
  };
  lastSync?: Date;
  pendingClaims: number;
  approvedClaims: number;
  rejectedClaims: number;
}

export interface LabIntegration {
  id: string;
  name: string;
  provider: string;
  status: 'active' | 'inactive';
  configuration: {
    apiEndpoint: string;
    authType: 'api_key' | 'oauth' | 'client_credentials';
    credentials?: { [key: string]: string };
    orderFormat: 'hl7' | 'fhir' | 'custom';
    resultFormat: 'hl7' | 'fhir' | 'pdf' | 'custom';
    autoImport: boolean;
    criticalAlertEnabled: boolean;
  };
  testCatalog: LabTest[];
  supportedTests: string[];
  turnaroundTimes: { [testId: string]: number };
  lastOrder?: Date;
  pendingOrders: number;
  completedOrders: number;
}

export interface LabTest {
  id: string;
  name: string;
  code: string;
  category: string;
  description: string;
  preparationInstructions?: string;
  turnaroundTime: number;
  cost: number;
  cptCode?: string;
  loincCode?: string;
}

export interface PharmacyIntegration {
  id: string;
  name: string;
  provider: string;
  status: 'active' | 'inactive';
  configuration: {
    apiEndpoint: string;
    authType: 'api_key' | 'oauth';
    credentials?: { [key: string]: string };
    ePrescribingEnabled: boolean;
    refillRequestEnabled: boolean;
    drugInteractionCheck: boolean;
    inventoryCheck: boolean;
    deliveryAvailable: boolean;
  };
  formulary: FormularyItem[];
  supportedNdcPrefixes: string[];
  lastPrescription?: Date;
  pendingPrescriptions: number;
  filledPrescriptions: number;
}

export interface FormularyItem {
  ndc: string;
  name: string;
  genericName: string;
  available: boolean;
  price: number;
  alternatives: string[];
  quantityOnHand: number;
  requiresPriorAuth: boolean;
}

export interface MessagingProvider {
  id: string;
  name: string;
  provider: 'twilio' | 'sendgrid' | 'firebase' | 'aws_sns';
  status: 'active' | 'inactive';
  configuration: {
    smsEnabled: boolean;
    emailEnabled: boolean;
    pushEnabled: boolean;
    whatsappEnabled: boolean;
    credentials?: { [key: string]: string };
    senderId?: string;
    fromEmail?: string;
    replyToEmail?: string;
  };
  templates: MessageTemplate[];
  usage: {
    smsSent: number;
    emailsSent: number;
    pushSent: number;
    failed: number;
  };
}

export interface MessageTemplate {
  id: string;
  name: string;
  type: 'sms' | 'email' | 'push';
  subject?: string;
  body: string;
  variables: string[];
  language: string;
  category: 'appointment' | 'reminder' | 'notification' | 'marketing';
}

export interface CalendarIntegration {
  id: string;
  name: string;
  provider: 'google' | 'outlook' | 'apple' | 'calendly';
  status: 'active' | 'inactive';
  configuration: {
    syncDirection: 'one_way' | 'two_way';
    syncFrequency: 'realtime' | 'hourly' | 'daily';
    calendarId?: string;
    credentials?: { [key: string]: string };
    availabilitySync: boolean;
    blockBusySlots: boolean;
  };
  lastSync?: Date;
  syncedEvents: number;
  conflicts: number;
}

export interface EHRIntegration {
  id: string;
  name: string;
  provider: string;
  standard: 'hl7' | 'fhir' | 'custom';
  version: string;
  status: 'active' | 'inactive';
  configuration: {
    apiEndpoint: string;
    authType: 'oauth' | 'saml' | 'api_key';
    credentials?: { [key: string]: string };
    supportedResources: string[];
    syncFrequency: 'realtime' | 'hourly' | 'daily';
    bidirectionalSync: boolean;
    conflictResolution: 'local_wins' | 'remote_wins' | 'manual';
  };
  mappedEntities: { [local: string]: string };
  lastSync?: Date;
  syncedRecords: number;
  syncErrors: number;
}

class IntegrationService {
  private static instance: IntegrationService;
  private paymentGateways: PaymentGateway[] = [];
  private insuranceProviders: InsuranceProvider[] = [];
  private labIntegrations: LabIntegration[] = [];
  private pharmacyIntegrations: PharmacyIntegration[] = [];
  private messagingProviders: MessagingProvider[] = [];
  private calendarIntegrations: CalendarIntegration[] = [];
  private ehrIntegrations: EHRIntegration[] = [];

  static getInstance(): IntegrationService {
    if (!IntegrationService.instance) {
      IntegrationService.instance = new IntegrationService();
    }
    return IntegrationService.instance;
  }

  // Payment Gateway Management
  async addPaymentGateway(gateway: Omit<PaymentGateway, 'id'>): Promise<PaymentGateway> {
    const gatewayId = `pg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newGateway: PaymentGateway = {
      ...gateway,
      id: gatewayId,
      totalProcessed: 0,
      successRate: 0
    };

    await setDoc(doc(db, 'payment_gateways', gatewayId), newGateway);
    this.paymentGateways.push(newGateway);

    return newGateway;
  }

  async processPayment(
    gatewayId: string,
    amount: number,
    currency: string,
    paymentMethod: {
      type: 'card' | 'bank_transfer' | 'wallet';
      token?: string;
      details?: { [key: string]: any };
    },
    metadata?: { [key: string]: any }
  ): Promise<{
    success: boolean;
    transactionId?: string;
    status: 'pending' | 'completed' | 'failed';
    error?: string;
    receipt?: string;
  }> {
    const gateway = this.paymentGateways.find(g => g.id === gatewayId);
    if (!gateway || gateway.status !== 'active') {
      return { success: false, status: 'failed', error: 'Payment gateway not available' };
    }

    // Check limits
    if (amount < gateway.limits.minAmount || amount > gateway.limits.maxAmount) {
      return { success: false, status: 'failed', error: 'Amount outside allowed limits' };
    }

    try {
      // Mock payment processing - in production, integrate with actual payment provider
      const transactionId = `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Simulate processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      const success = Math.random() > 0.1; // 90% success rate for demo

      if (success) {
        await updateDoc(doc(db, 'payment_gateways', gatewayId), {
          totalProcessed: (gateway.totalProcessed || 0) + amount,
          lastTransaction: new Date()
        });

        return {
          success: true,
          transactionId,
          status: 'completed',
          receipt: `receipt_${transactionId}`
        };
      } else {
        return {
          success: false,
          transactionId,
          status: 'failed',
          error: 'Payment declined by processor'
        };
      }
    } catch (error) {
      return {
        success: false,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Payment processing failed'
      };
    }
  }

  async refundPayment(
    gatewayId: string,
    transactionId: string,
    amount?: number
  ): Promise<{
    success: boolean;
    refundId?: string;
    status: 'pending' | 'completed' | 'failed';
    error?: string;
  }> {
    try {
      const refundId = `ref_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Mock refund processing
      await new Promise(resolve => setTimeout(resolve, 800));

      return {
        success: true,
        refundId,
        status: 'completed'
      };
    } catch (error) {
      return {
        success: false,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Refund failed'
      };
    }
  }

  // Insurance Provider Management
  async addInsuranceProvider(provider: Omit<InsuranceProvider, 'id'>): Promise<InsuranceProvider> {
    const providerId = `ins_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newProvider: InsuranceProvider = {
      ...provider,
      id: providerId,
      pendingClaims: 0,
      approvedClaims: 0,
      rejectedClaims: 0
    };

    await setDoc(doc(db, 'insurance_providers', providerId), newProvider);
    this.insuranceProviders.push(newProvider);

    return newProvider;
  }

  async checkEligibility(
    providerId: string,
    patientId: string,
    serviceCodes: string[]
  ): Promise<{
    eligible: boolean;
    coverage: {
      copay: number;
      deductibleMet: boolean;
      deductibleRemaining: number;
      coinsurance: number;
      maxCoverage: number;
    };
    requiresPreAuth: string[];
    excludedServices: string[];
    error?: string;
  }> {
    const provider = this.insuranceProviders.find(p => p.id === providerId);
    if (!provider || provider.status !== 'active') {
      return { 
        eligible: false, 
        coverage: { copay: 0, deductibleMet: false, deductibleRemaining: 0, coinsurance: 0, maxCoverage: 0 },
        requiresPreAuth: [],
        excludedServices: [],
        error: 'Insurance provider not available'
      };
    }

    try {
      // Mock eligibility check
      const requiresPreAuth = serviceCodes.filter(code => 
        provider.coverageRules.preAuthRequired.includes(code)
      );

      return {
        eligible: true,
        coverage: provider.coverageRules,
        requiresPreAuth,
        excludedServices: provider.coverageRules.excludedServices
      };
    } catch (error) {
      return {
        eligible: false,
        coverage: { copay: 0, deductibleMet: false, deductibleRemaining: 0, coinsurance: 0, maxCoverage: 0 },
        requiresPreAuth: [],
        excludedServices: [],
        error: error instanceof Error ? error.message : 'Eligibility check failed'
      };
    }
  }

  async submitClaim(
    providerId: string,
    claim: {
      patientId: string;
      appointmentId: string;
      serviceCodes: string[];
      diagnosisCodes: string[];
      amount: number;
      priorAuthNumber?: string;
      attachments?: string[];
    }
  ): Promise<{
    success: boolean;
    claimId?: string;
    status: 'submitted' | 'pending' | 'rejected';
    estimatedProcessingDays: number;
    trackingNumber?: string;
    error?: string;
  }> {
    try {
      const claimId = `clm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const trackingNumber = `TRK${Math.floor(Math.random() * 1000000)}`;

      await updateDoc(doc(db, 'insurance_providers', providerId), {
        pendingClaims: (this.insuranceProviders.find(p => p.id === providerId)?.pendingClaims || 0) + 1,
        lastSync: new Date()
      });

      return {
        success: true,
        claimId,
        status: 'submitted',
        estimatedProcessingDays: 14,
        trackingNumber
      };
    } catch (error) {
      return {
        success: false,
        status: 'rejected',
        estimatedProcessingDays: 0,
        error: error instanceof Error ? error.message : 'Claim submission failed'
      };
    }
  }

  // Lab Integration Management
  async addLabIntegration(lab: Omit<LabIntegration, 'id'>): Promise<LabIntegration> {
    const labId = `lab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newLab: LabIntegration = {
      ...lab,
      id: labId,
      pendingOrders: 0,
      completedOrders: 0
    };

    await setDoc(doc(db, 'lab_integrations', labId), newLab);
    this.labIntegrations.push(newLab);

    return newLab;
  }

  async placeLabOrder(
    labId: string,
    order: {
      patientId: string;
      doctorId: string;
      tests: string[];
      urgency: 'routine' | 'urgent' | 'stat';
      notes?: string;
      fasting?: boolean;
    }
  ): Promise<{
    success: boolean;
    orderId?: string;
    requisitionNumber?: string;
    estimatedResultsDate?: Date;
    specimenRequirements: string[];
    instructions: string[];
    error?: string;
  }> {
    const lab = this.labIntegrations.find(l => l.id === labId);
    if (!lab || lab.status !== 'active') {
      return { 
        success: false, 
        specimenRequirements: [],
        instructions: [],
        error: 'Lab integration not available'
      };
    }

    try {
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const requisitionNumber = `REQ${Math.floor(Math.random() * 1000000)}`;

      // Calculate estimated results date
      const maxTurnaround = Math.max(...order.tests.map(testId => 
        lab.turnaroundTimes[testId] || 24
      ));
      
      const estimatedResultsDate = new Date();
      estimatedResultsDate.setHours(estimatedResultsDate.getHours() + maxTurnaround);

      // Get specimen requirements and instructions
      const specimenRequirements: string[] = [];
      const instructions: string[] = [];

      order.tests.forEach(testId => {
        const test = lab.testCatalog.find(t => t.id === testId);
        if (test) {
          if (test.preparationInstructions) {
            instructions.push(`${test.name}: ${test.preparationInstructions}`);
          }
        }
      });

      if (order.fasting) {
        instructions.push('Patient must fast for 8-12 hours before specimen collection');
      }

      await updateDoc(doc(db, 'lab_integrations', labId), {
        pendingOrders: (lab.pendingOrders || 0) + 1,
        lastOrder: new Date()
      });

      return {
        success: true,
        orderId,
        requisitionNumber,
        estimatedResultsDate,
        specimenRequirements,
        instructions
      };
    } catch (error) {
      return {
        success: false,
        specimenRequirements: [],
        instructions: [],
        error: error instanceof Error ? error.message : 'Lab order failed'
      };
    }
  }

  async retrieveResults(
    labId: string,
    orderId: string
  ): Promise<{
    success: boolean;
    results?: {
      testId: string;
      testName: string;
      value: string | number;
      unit: string;
      referenceRange: string;
      status: 'normal' | 'abnormal' | 'critical';
      notes?: string;
      performedDate: Date;
      reportedDate: Date;
      technician?: string;
    }[];
    status: 'pending' | 'partial' | 'complete';
    error?: string;
  }> {
    try {
      // Mock results retrieval
      const results = [
        {
          testId: 'test_1',
          testName: 'Complete Blood Count',
          value: 'Normal',
          unit: '',
          referenceRange: '',
          status: 'normal' as const,
          performedDate: new Date(),
          reportedDate: new Date()
        }
      ];

      return {
        success: true,
        results,
        status: 'complete'
      };
    } catch (error) {
      return {
        success: false,
        status: 'pending',
        error: error instanceof Error ? error.message : 'Results retrieval failed'
      };
    }
  }

  // Pharmacy Integration Management
  async addPharmacyIntegration(pharmacy: Omit<PharmacyIntegration, 'id'>): Promise<PharmacyIntegration> {
    const pharmacyId = `pharm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newPharmacy: PharmacyIntegration = {
      ...pharmacy,
      id: pharmacyId,
      pendingPrescriptions: 0,
      filledPrescriptions: 0
    };

    await setDoc(doc(db, 'pharmacy_integrations', pharmacyId), newPharmacy);
    this.pharmacyIntegrations.push(newPharmacy);

    return newPharmacy;
  }

  async sendPrescription(
    pharmacyId: string,
    prescription: {
      patientId: string;
      doctorId: string;
      medications: {
        ndc: string;
        name: string;
        dosage: string;
        quantity: number;
        refills: number;
        instructions: string;
      }[];
      notes?: string;
    }
  ): Promise<{
    success: boolean;
    prescriptionId?: string;
    status: 'sent' | 'received' | 'filled' | 'ready';
    pickupTime?: Date;
    alternatives?: { originalNdc: string; alternatives: string[] }[];
    drugInteractions?: string[];
    error?: string;
  }> {
    const pharmacy = this.pharmacyIntegrations.find(p => p.id === pharmacyId);
    if (!pharmacy || pharmacy.status !== 'active') {
      return { success: false, status: 'sent', error: 'Pharmacy not available' };
    }

    try {
      const prescriptionId = `rx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Check formulary for each medication
      const alternatives: { originalNdc: string; alternatives: string[] }[] = [];
      const drugInteractions: string[] = [];

      prescription.medications.forEach(med => {
        const formularyItem = pharmacy.formulary.find(f => f.ndc === med.ndc);
        if (!formularyItem || !formularyItem.available) {
          alternatives.push({
            originalNdc: med.ndc,
            alternatives: formularyItem?.alternatives || []
          });
        }
      });

      await updateDoc(doc(db, 'pharmacy_integrations', pharmacyId), {
        pendingPrescriptions: (pharmacy.pendingPrescriptions || 0) + 1,
        lastPrescription: new Date()
      });

      const pickupTime = new Date();
      pickupTime.setMinutes(pickupTime.getMinutes() + 30); // 30 min fill time

      return {
        success: true,
        prescriptionId,
        status: alternatives.length > 0 ? 'received' : 'sent',
        pickupTime,
        alternatives: alternatives.length > 0 ? alternatives : undefined,
        drugInteractions: drugInteractions.length > 0 ? drugInteractions : undefined
      };
    } catch (error) {
      return {
        success: false,
        status: 'sent',
        error: error instanceof Error ? error.message : 'Prescription sending failed'
      };
    }
  }

  // Messaging Provider Management
  async addMessagingProvider(provider: Omit<MessagingProvider, 'id'>): Promise<MessagingProvider> {
    const providerId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newProvider: MessagingProvider = {
      ...provider,
      id: providerId,
      usage: {
        smsSent: 0,
        emailsSent: 0,
        pushSent: 0,
        failed: 0
      }
    };

    await setDoc(doc(db, 'messaging_providers', providerId), newProvider);
    this.messagingProviders.push(newProvider);

    return newProvider;
  }

  async sendMessage(
    providerId: string,
    message: {
      type: 'sms' | 'email' | 'push' | 'whatsapp';
      to: string;
      templateId?: string;
      subject?: string;
      body: string;
      variables?: { [key: string]: string };
      attachments?: string[];
    }
  ): Promise<{
    success: boolean;
    messageId?: string;
    status: 'sent' | 'delivered' | 'failed';
    error?: string;
  }> {
    const provider = this.messagingProviders.find(p => p.id === providerId);
    if (!provider || provider.status !== 'active') {
      return { success: false, status: 'failed', error: 'Messaging provider not available' };
    }

    try {
      const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Update usage stats
      const usageUpdate: any = {};
      if (message.type === 'sms') usageUpdate['usage.smsSent'] = (provider.usage.smsSent || 0) + 1;
      if (message.type === 'email') usageUpdate['usage.emailsSent'] = (provider.usage.emailsSent || 0) + 1;
      if (message.type === 'push') usageUpdate['usage.pushSent'] = (provider.usage.pushSent || 0) + 1;

      await updateDoc(doc(db, 'messaging_providers', providerId), usageUpdate);

      return {
        success: true,
        messageId,
        status: 'sent'
      };
    } catch (error) {
      await updateDoc(doc(db, 'messaging_providers', providerId), {
        'usage.failed': (provider.usage.failed || 0) + 1
      });

      return {
        success: false,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Message sending failed'
      };
    }
  }

  // Calendar Integration Management
  async addCalendarIntegration(integration: Omit<CalendarIntegration, 'id'>): Promise<CalendarIntegration> {
    const integrationId = `cal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newIntegration: CalendarIntegration = {
      ...integration,
      id: integrationId,
      syncedEvents: 0,
      conflicts: 0
    };

    await setDoc(doc(db, 'calendar_integrations', integrationId), newIntegration);
    this.calendarIntegrations.push(newIntegration);

    return newIntegration;
  }

  // EHR Integration Management
  async addEHRIntegration(integration: Omit<EHRIntegration, 'id'>): Promise<EHRIntegration> {
    const integrationId = `ehr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newIntegration: EHRIntegration = {
      ...integration,
      id: integrationId,
      syncedRecords: 0,
      syncErrors: 0
    };

    await setDoc(doc(db, 'ehr_integrations', integrationId), newIntegration);
    this.ehrIntegrations.push(newIntegration);

    return newIntegration;
  }

  // Get all integrations
  async getAllIntegrations(): Promise<{
    paymentGateways: PaymentGateway[];
    insuranceProviders: InsuranceProvider[];
    labIntegrations: LabIntegration[];
    pharmacyIntegrations: PharmacyIntegration[];
    messagingProviders: MessagingProvider[];
    calendarIntegrations: CalendarIntegration[];
    ehrIntegrations: EHRIntegration[];
  }> {
    // Fetch from Firestore if not already loaded
    if (this.paymentGateways.length === 0) {
      await this.loadIntegrationsFromDatabase();
    }

    return {
      paymentGateways: this.paymentGateways,
      insuranceProviders: this.insuranceProviders,
      labIntegrations: this.labIntegrations,
      pharmacyIntegrations: this.pharmacyIntegrations,
      messagingProviders: this.messagingProviders,
      calendarIntegrations: this.calendarIntegrations,
      ehrIntegrations: this.ehrIntegrations
    };
  }

  private async loadIntegrationsFromDatabase(): Promise<void> {
    const [
      paymentsSnapshot,
      insuranceSnapshot,
      labsSnapshot,
      pharmaciesSnapshot,
      messagingSnapshot,
      calendarsSnapshot,
      ehrSnapshot
    ] = await Promise.all([
      getDocs(collection(db, 'payment_gateways')),
      getDocs(collection(db, 'insurance_providers')),
      getDocs(collection(db, 'lab_integrations')),
      getDocs(collection(db, 'pharmacy_integrations')),
      getDocs(collection(db, 'messaging_providers')),
      getDocs(collection(db, 'calendar_integrations')),
      getDocs(collection(db, 'ehr_integrations'))
    ]);

    this.paymentGateways = paymentsSnapshot.docs.map(doc => doc.data() as PaymentGateway);
    this.insuranceProviders = insuranceSnapshot.docs.map(doc => doc.data() as InsuranceProvider);
    this.labIntegrations = labsSnapshot.docs.map(doc => doc.data() as LabIntegration);
    this.pharmacyIntegrations = pharmaciesSnapshot.docs.map(doc => doc.data() as PharmacyIntegration);
    this.messagingProviders = messagingSnapshot.docs.map(doc => doc.data() as MessagingProvider);
    this.calendarIntegrations = calendarsSnapshot.docs.map(doc => doc.data() as CalendarIntegration);
    this.ehrIntegrations = ehrSnapshot.docs.map(doc => doc.data() as EHRIntegration);
  }
}

export const integrationService = IntegrationService.getInstance();
