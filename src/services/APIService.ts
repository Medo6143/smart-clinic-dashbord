import { doc, getDoc, updateDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface APIEndpoint {
  id: string;
  name: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  description: string;
  authentication: 'bearer' | 'api_key' | 'oauth' | 'none';
  rateLimit: {
    requests: number;
    window: string;
  };
  parameters: APIParameter[];
  responses: APIResponse[];
  status: 'active' | 'deprecated' | 'beta';
}

export interface APIParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  required: boolean;
  description: string;
  example?: any;
  location: 'path' | 'query' | 'header' | 'body';
}

export interface APIResponse {
  statusCode: number;
  description: string;
  schema: any;
  example?: any;
}

export interface APIKey {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  createdAt: Date;
  expiresAt?: Date;
  lastUsed?: Date;
  usageCount: number;
  status: 'active' | 'revoked' | 'expired';
  ipWhitelist?: string[];
  rateLimitOverride?: number;
}

export interface APIRequest {
  id: string;
  apiKeyId: string;
  endpoint: string;
  method: string;
  timestamp: Date;
  statusCode: number;
  responseTime: number;
  ipAddress: string;
  userAgent: string;
  errorMessage?: string;
}

export interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret: string;
  status: 'active' | 'inactive' | 'failed';
  createdAt: Date;
  lastTriggered?: Date;
  retryCount: number;
  headers?: { [key: string]: string };
}

export interface Integration {
  id: string;
  name: string;
  type: 'payment' | 'insurance' | 'lab' | 'pharmacy' | 'messaging' | 'analytics' | 'other';
  provider: string;
  status: 'connected' | 'disconnected' | 'error';
  configuration: { [key: string]: any };
  credentials?: { [key: string]: string };
  lastSync?: Date;
  syncFrequency?: string;
  webhooks?: Webhook[];
  apiVersion?: string;
  features: string[];
}

class APIService {
  private static instance: APIService;
  private apiKeys: Map<string, APIKey> = new Map();
  private endpoints: APIEndpoint[] = [];
  private webhooks: Webhook[] = [];
  private integrations: Integration[] = [];

  static getInstance(): APIService {
    if (!APIService.instance) {
      APIService.instance = new APIService();
    }
    return APIService.instance;
  }

  // Initialize API endpoints
  private initializeEndpoints(): void {
    this.endpoints = [
      {
        id: 'get_patients',
        name: 'Get Patients',
        path: '/api/v1/patients',
        method: 'GET',
        description: 'Retrieve list of patients with optional filtering',
        authentication: 'bearer',
        rateLimit: { requests: 1000, window: '1h' },
        parameters: [
          {
            name: 'page',
            type: 'number',
            required: false,
            description: 'Page number for pagination',
            example: 1,
            location: 'query'
          },
          {
            name: 'limit',
            type: 'number',
            required: false,
            description: 'Number of items per page',
            example: 20,
            location: 'query'
          },
          {
            name: 'search',
            type: 'string',
            required: false,
            description: 'Search query for patient name or ID',
            location: 'query'
          }
        ],
        responses: [
          {
            statusCode: 200,
            description: 'List of patients',
            schema: { type: 'array', items: { type: 'object' } },
            example: [{ id: '123', name: 'John Doe' }]
          }
        ],
        status: 'active'
      },
      {
        id: 'get_appointments',
        name: 'Get Appointments',
        path: '/api/v1/appointments',
        method: 'GET',
        description: 'Retrieve appointments with filtering options',
        authentication: 'bearer',
        rateLimit: { requests: 1000, window: '1h' },
        parameters: [
          {
            name: 'start_date',
            type: 'string',
            required: false,
            description: 'Filter appointments from this date (YYYY-MM-DD)',
            location: 'query'
          },
          {
            name: 'end_date',
            type: 'string',
            required: false,
            description: 'Filter appointments until this date (YYYY-MM-DD)',
            location: 'query'
          },
          {
            name: 'status',
            type: 'string',
            required: false,
            description: 'Filter by appointment status',
            example: 'scheduled',
            location: 'query'
          },
          {
            name: 'doctor_id',
            type: 'string',
            required: false,
            description: 'Filter by doctor ID',
            location: 'query'
          }
        ],
        responses: [
          {
            statusCode: 200,
            description: 'List of appointments',
            schema: { type: 'array', items: { type: 'object' } }
          }
        ],
        status: 'active'
      },
      {
        id: 'create_appointment',
        name: 'Create Appointment',
        path: '/api/v1/appointments',
        method: 'POST',
        description: 'Create a new appointment',
        authentication: 'bearer',
        rateLimit: { requests: 500, window: '1h' },
        parameters: [
          {
            name: 'patient_id',
            type: 'string',
            required: true,
            description: 'Patient ID',
            location: 'body'
          },
          {
            name: 'doctor_id',
            type: 'string',
            required: true,
            description: 'Doctor ID',
            location: 'body'
          },
          {
            name: 'date',
            type: 'string',
            required: true,
            description: 'Appointment date (ISO 8601)',
            location: 'body'
          },
          {
            name: 'type',
            type: 'string',
            required: true,
            description: 'Appointment type',
            example: 'consultation',
            location: 'body'
          }
        ],
        responses: [
          {
            statusCode: 201,
            description: 'Appointment created successfully',
            schema: { type: 'object' }
          },
          {
            statusCode: 400,
            description: 'Invalid request data',
            schema: { type: 'object', properties: { error: { type: 'string' } } }
          }
        ],
        status: 'active'
      },
      {
        id: 'get_prescriptions',
        name: 'Get Prescriptions',
        path: '/api/v1/prescriptions',
        method: 'GET',
        description: 'Retrieve prescriptions with filtering',
        authentication: 'bearer',
        rateLimit: { requests: 1000, window: '1h' },
        parameters: [
          {
            name: 'patient_id',
            type: 'string',
            required: false,
            description: 'Filter by patient ID',
            location: 'query'
          },
          {
            name: 'status',
            type: 'string',
            required: false,
            description: 'Filter by prescription status',
            example: 'active',
            location: 'query'
          }
        ],
        responses: [
          {
            statusCode: 200,
            description: 'List of prescriptions',
            schema: { type: 'array', items: { type: 'object' } }
          }
        ],
        status: 'active'
      },
      {
        id: 'get_analytics',
        name: 'Get Analytics',
        path: '/api/v1/analytics',
        method: 'GET',
        description: 'Retrieve clinic analytics data',
        authentication: 'bearer',
        rateLimit: { requests: 100, window: '1h' },
        parameters: [
          {
            name: 'start_date',
            type: 'string',
            required: true,
            description: 'Analytics period start date',
            location: 'query'
          },
          {
            name: 'end_date',
            type: 'string',
            required: true,
            description: 'Analytics period end date',
            location: 'query'
          },
          {
            name: 'metrics',
            type: 'array',
            required: false,
            description: 'Specific metrics to retrieve',
            location: 'query'
          }
        ],
        responses: [
          {
            statusCode: 200,
            description: 'Analytics data',
            schema: { type: 'object' }
          }
        ],
        status: 'active'
      }
    ];
  }

  // API Key Management
  async generateAPIKey(
    name: string,
    permissions: string[],
    expiresInDays?: number,
    ipWhitelist?: string[]
  ): Promise<APIKey> {
    const keyId = `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const keyValue = `sk_${Math.random().toString(36).substr(2, 32)}`;

    const apiKey: APIKey = {
      id: keyId,
      name,
      key: keyValue,
      permissions,
      createdAt: new Date(),
      expiresAt: expiresInDays 
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
        : undefined,
      usageCount: 0,
      status: 'active',
      ipWhitelist
    };

    // Save to Firestore
    await setDoc(doc(db, 'api_keys', keyId), apiKey);
    this.apiKeys.set(keyId, apiKey);

    return apiKey;
  }

  async revokeAPIKey(keyId: string): Promise<void> {
    await updateDoc(doc(db, 'api_keys', keyId), {
      status: 'revoked',
      revokedAt: new Date()
    });

    const key = this.apiKeys.get(keyId);
    if (key) {
      key.status = 'revoked';
    }
  }

  async validateAPIKey(keyValue: string, endpoint: string): Promise<{
    valid: boolean;
    key?: APIKey;
    error?: string;
  }> {
    // Find API key
    const keyQuery = query(
      collection(db, 'api_keys'),
      where('key', '==', keyValue),
      where('status', '==', 'active')
    );

    const snapshot = await getDocs(keyQuery);
    if (snapshot.empty) {
      return { valid: false, error: 'Invalid API key' };
    }

    const key = snapshot.docs[0].data() as APIKey;

    // Check expiration
    if (key.expiresAt && new Date() > key.expiresAt) {
      await updateDoc(doc(db, 'api_keys', key.id), { status: 'expired' });
      return { valid: false, error: 'API key expired' };
    }

    // Check permissions
    const requiredPermission = this.getRequiredPermission(endpoint);
    if (requiredPermission && !key.permissions.includes(requiredPermission)) {
      return { valid: false, error: 'Insufficient permissions' };
    }

    // Update usage
    await updateDoc(doc(db, 'api_keys', key.id), {
      usageCount: (key.usageCount || 0) + 1,
      lastUsed: new Date()
    });

    return { valid: true, key };
  }

  // Webhook Management
  async createWebhook(
    name: string,
    url: string,
    events: string[],
    headers?: { [key: string]: string }
  ): Promise<Webhook> {
    const webhookId = `wh_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const secret = `whsec_${Math.random().toString(36).substr(2, 32)}`;

    const webhook: Webhook = {
      id: webhookId,
      name,
      url,
      events,
      secret,
      status: 'active',
      createdAt: new Date(),
      retryCount: 0,
      headers
    };

    await setDoc(doc(db, 'webhooks', webhookId), webhook);
    this.webhooks.push(webhook);

    return webhook;
  }

  async triggerWebhook(webhookId: string, event: string, data: any): Promise<void> {
    const webhook = this.webhooks.find(w => w.id === webhookId);
    if (!webhook || webhook.status !== 'active') {
      return;
    }

    if (!webhook.events.includes(event)) {
      return;
    }

    try {
      const payload = {
        event,
        data,
        timestamp: new Date().toISOString(),
        signature: this.generateWebhookSignature(webhook.secret, data)
      };

      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': payload.signature,
          'X-Webhook-Event': event,
          ...webhook.headers
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Webhook failed: ${response.status}`);
      }

      await updateDoc(doc(db, 'webhooks', webhookId), {
        lastTriggered: new Date(),
        retryCount: 0
      });

    } catch (error) {
      console.error('Webhook error:', error);
      
      await updateDoc(doc(db, 'webhooks', webhookId), {
        retryCount: (webhook.retryCount || 0) + 1,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        status: webhook.retryCount >= 3 ? 'failed' : 'active'
      });
    }
  }

  // Integration Management
  async connectIntegration(
    name: string,
    type: Integration['type'],
    provider: string,
    configuration: { [key: string]: any },
    credentials?: { [key: string]: string }
  ): Promise<Integration> {
    const integrationId = `int_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const integration: Integration = {
      id: integrationId,
      name,
      type,
      provider,
      status: 'connected',
      configuration,
      credentials,
      lastSync: new Date(),
      features: this.getIntegrationFeatures(type, provider)
    };

    // Test connection
    const testResult = await this.testIntegration(integration);
    if (!testResult.success) {
      integration.status = 'error';
    }

    await setDoc(doc(db, 'integrations', integrationId), integration);
    this.integrations.push(integration);

    return integration;
  }

  async syncIntegration(integrationId: string): Promise<{
    success: boolean;
    syncedItems: number;
    errors: string[];
  }> {
    const integration = this.integrations.find(i => i.id === integrationId);
    if (!integration) {
      return { success: false, syncedItems: 0, errors: ['Integration not found'] };
    }

    try {
      let syncedItems = 0;
      const errors: string[] = [];

      switch (integration.type) {
        case 'payment':
          syncedItems = await this.syncPaymentIntegration(integration);
          break;
        case 'insurance':
          syncedItems = await this.syncInsuranceIntegration(integration);
          break;
        case 'lab':
          syncedItems = await this.syncLabIntegration(integration);
          break;
        case 'pharmacy':
          syncedItems = await this.syncPharmacyIntegration(integration);
          break;
        default:
          errors.push('Unknown integration type');
      }

      await updateDoc(doc(db, 'integrations', integrationId), {
        lastSync: new Date()
      });

      return { success: errors.length === 0, syncedItems, errors };
    } catch (error) {
      return {
        success: false,
        syncedItems: 0,
        errors: [error instanceof Error ? error.message : 'Sync failed']
      };
    }
  }

  // Data export/import
  async exportData(
    dataType: 'patients' | 'appointments' | 'prescriptions' | 'analytics',
    format: 'json' | 'csv' | 'xlsx',
    filters?: { [key: string]: any }
  ): Promise<{
    data: string;
    filename: string;
    contentType: string;
  }> {
    try {
      let data: any[] = [];

      // Fetch data based on type
      switch (dataType) {
        case 'patients':
          data = await this.fetchPatients(filters);
          break;
        case 'appointments':
          data = await this.fetchAppointments(filters);
          break;
        case 'prescriptions':
          data = await this.fetchPrescriptions(filters);
          break;
        case 'analytics':
          data = await this.fetchAnalytics(filters);
          break;
      }

      // Format data
      let formattedData: string;
      let contentType: string;

      switch (format) {
        case 'json':
          formattedData = JSON.stringify(data, null, 2);
          contentType = 'application/json';
          break;
        case 'csv':
          formattedData = this.convertToCSV(data);
          contentType = 'text/csv';
          break;
        case 'xlsx':
          // Would use a library like xlsx in production
          formattedData = JSON.stringify(data);
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
          break;
        default:
          throw new Error('Unsupported format');
      }

      return {
        data: formattedData,
        filename: `${dataType}_export_${new Date().toISOString().split('T')[0]}.${format}`,
        contentType
      };
    } catch (error) {
      throw new Error(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async importData(
    dataType: 'patients' | 'appointments' | 'prescriptions',
    data: any[],
    options: {
      skipDuplicates?: boolean;
      updateExisting?: boolean;
      validateData?: boolean;
    } = {}
  ): Promise<{
    imported: number;
    skipped: number;
    errors: string[];
  }> {
    const result = { imported: 0, skipped: 0, errors: [] as string[] };

    for (const item of data) {
      try {
        if (options.validateData && !this.validateImportData(dataType, item)) {
          result.errors.push(`Invalid data: ${JSON.stringify(item)}`);
          continue;
        }

        // Check for duplicates
        if (options.skipDuplicates && await this.checkDuplicate(dataType, item)) {
          result.skipped++;
          continue;
        }

        // Import item
        await this.importItem(dataType, item, options.updateExisting);
        result.imported++;
      } catch (error) {
        result.errors.push(`Import error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return result;
  }

  // Helper methods
  private getRequiredPermission(endpoint: string): string | undefined {
    const permissionMap: { [key: string]: string } = {
      '/api/v1/patients': 'patients:read',
      '/api/v1/appointments': 'appointments:read',
      'POST:/api/v1/appointments': 'appointments:write',
      '/api/v1/prescriptions': 'prescriptions:read',
      '/api/v1/analytics': 'analytics:read'
    };

    return permissionMap[endpoint];
  }

  private generateWebhookSignature(secret: string, data: any): string {
    // In production, use proper HMAC-SHA256
    return `sha256=${btoa(JSON.stringify(data) + secret).slice(0, 64)}`;
  }

  private getIntegrationFeatures(type: string, provider: string): string[] {
    const featureMap: { [key: string]: string[] } = {
      payment: ['payment_processing', 'refunds', 'reconciliation', 'reporting'],
      insurance: ['eligibility_check', 'claims_submission', 'prior_authorization', 'payment_tracking'],
      lab: ['order_placement', 'results_retrieval', 'status_tracking', 'critical_alerts'],
      pharmacy: ['e_prescribing', 'refill_requests', 'drug_interaction', 'inventory_check']
    };

    return featureMap[type] || [];
  }

  private async testIntegration(integration: Integration): Promise<{ success: boolean }> {
    // Mock implementation - in production, actual API call
    return { success: true };
  }

  private async syncPaymentIntegration(integration: Integration): Promise<number> {
    // Mock sync
    return 25;
  }

  private async syncInsuranceIntegration(integration: Integration): Promise<number> {
    // Mock sync
    return 15;
  }

  private async syncLabIntegration(integration: Integration): Promise<number> {
    // Mock sync
    return 40;
  }

  private async syncPharmacyIntegration(integration: Integration): Promise<number> {
    // Mock sync
    return 30;
  }

  private async fetchPatients(filters?: any): Promise<any[]> {
    const patientsQuery = query(
      collection(db, 'users'),
      where('role', '==', 'patient')
    );
    const snapshot = await getDocs(patientsQuery);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  private async fetchAppointments(filters?: any): Promise<any[]> {
    const appointmentsQuery = query(collection(db, 'appointments'));
    const snapshot = await getDocs(appointmentsQuery);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  private async fetchPrescriptions(filters?: any): Promise<any[]> {
    const prescriptionsQuery = query(collection(db, 'prescriptions'));
    const snapshot = await getDocs(prescriptionsQuery);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  private async fetchAnalytics(filters?: any): Promise<any[]> {
    return [];
  }

  private convertToCSV(data: any[]): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(',')];

    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        if (value === null || value === undefined) return '';
        if (typeof value === 'object') return JSON.stringify(value);
        return String(value).replace(/"/g, '""');
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  private validateImportData(dataType: string, item: any): boolean {
    // Basic validation
    return item && typeof item === 'object';
  }

  private async checkDuplicate(dataType: string, item: any): Promise<boolean> {
    // Check for duplicates based on unique identifiers
    return false;
  }

  private async importItem(
    dataType: string,
    item: any,
    updateExisting: boolean = false
  ): Promise<void> {
    const collectionName = dataType === 'patients' ? 'users' : dataType;
    
    if (item.id && updateExisting) {
      await updateDoc(doc(db, collectionName, item.id), item);
    } else {
      await setDoc(doc(db, collectionName, item.id || `imported_${Date.now()}`), item);
    }
  }

  // Get API documentation
  getAPIDocumentation(): {
    version: string;
    baseUrl: string;
    authentication: string;
    endpoints: APIEndpoint[];
  } {
    if (this.endpoints.length === 0) {
      this.initializeEndpoints();
    }

    return {
      version: '1.0.0',
      baseUrl: '/api/v1',
      authentication: 'Bearer token authentication required for all endpoints',
      endpoints: this.endpoints
    };
  }

  // Rate limiting check
  async checkRateLimit(apiKeyId: string, endpoint: string): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: Date;
  }> {
    const key = this.apiKeys.get(apiKeyId);
    const endpointConfig = this.endpoints.find(e => e.path === endpoint);
    
    const limit = key?.rateLimitOverride || endpointConfig?.rateLimit?.requests || 1000;
    const window = endpointConfig?.rateLimit?.window || '1h';

    // In production, implement proper rate limiting with Redis or similar
    return {
      allowed: true,
      remaining: limit,
      resetTime: new Date(Date.now() + 60 * 60 * 1000)
    };
  }
}

export const apiService = APIService.getInstance();
