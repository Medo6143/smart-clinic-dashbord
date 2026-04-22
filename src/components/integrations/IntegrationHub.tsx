import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { integrationService, type PaymentGateway, type InsuranceProvider, type LabIntegration, type PharmacyIntegration, type MessagingProvider } from '@/services/IntegrationService';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface IntegrationHubProps {
  clinicId?: string;
}

export function IntegrationHub({ clinicId }: IntegrationHubProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';

  const [integrations, setIntegrations] = useState<{
    paymentGateways: PaymentGateway[];
    insuranceProviders: InsuranceProvider[];
    labIntegrations: LabIntegration[];
    pharmacyIntegrations: PharmacyIntegration[];
    messagingProviders: MessagingProvider[];
  }>({
    paymentGateways: [],
    insuranceProviders: [],
    labIntegrations: [],
    pharmacyIntegrations: [],
    messagingProviders: []
  });
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'payment' | 'insurance' | 'lab' | 'pharmacy' | 'messaging'>('payment');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState<any>(null);

  useEffect(() => {
    loadIntegrations();
  }, []);

  const loadIntegrations = async () => {
    setLoading(true);
    try {
      const data = await integrationService.getAllIntegrations();
      setIntegrations({
        paymentGateways: data.paymentGateways,
        insuranceProviders: data.insuranceProviders,
        labIntegrations: data.labIntegrations,
        pharmacyIntegrations: data.pharmacyIntegrations,
        messagingProviders: data.messagingProviders
      });
    } catch (error) {
      console.error('Error loading integrations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'text-success bg-success/10';
      case 'inactive': return 'text-on-surface-variant bg-surface-container-high';
      case 'error': return 'text-error bg-error/10';
      case 'test': return 'text-warning bg-warning/10';
      default: return 'text-on-surface-variant bg-surface-container-high';
    }
  };

  const renderPaymentSection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface">
          {isRtl ? 'بوابات الدفع' : 'Payment Gateways'}
        </h3>
        <Button size="sm" onClick={() => setShowAddModal(true)}>
          <span className="material-symbols-outlined">add</span>
          {isRtl ? 'إضافة' : 'Add'}
        </Button>
      </div>

      {integrations.paymentGateways.length === 0 ? (
        <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
          <span className="material-symbols-outlined text-3xl text-on-surface/20">credit_card</span>
          <p className="text-sm text-on-surface-40 mt-2">
            {isRtl ? 'لا توجد بوابات دفع مرتبطة' : 'No payment gateways connected'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.paymentGateways.map((gateway) => (
            <div key={gateway.id} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary">credit_card</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-on-surface">{gateway.name}</h4>
                    <p className="text-sm text-on-surface-variant capitalize">{gateway.provider}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(gateway.status)}`}>
                  {gateway.status}
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-outline-variant/10">
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'تمت المعالجة' : 'Processed'}</p>
                  <p className="text-lg font-bold text-on-surface">
                    ${gateway.totalProcessed.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'نسبة النجاح' : 'Success Rate'}</p>
                  <p className="text-lg font-bold text-on-surface">
                    {(gateway.successRate * 100).toFixed(0)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'الرسوم' : 'Fees'}</p>
                  <p className="text-lg font-bold text-on-surface">
                    {gateway.fees.percentage}%
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderInsuranceSection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface">
          {isRtl ? 'شركات التأمين' : 'Insurance Providers'}
        </h3>
        <Button size="sm" onClick={() => setShowAddModal(true)}>
          <span className="material-symbols-outlined">add</span>
          {isRtl ? 'إضافة' : 'Add'}
        </Button>
      </div>

      {integrations.insuranceProviders.length === 0 ? (
        <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
          <span className="material-symbols-outlined text-3xl text-on-surface/20">health_and_safety</span>
          <p className="text-sm text-on-surface-40 mt-2">
            {isRtl ? 'لا توجد شركات تأمين مرتبطة' : 'No insurance providers connected'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.insuranceProviders.map((provider) => (
            <div key={provider.id} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center">
                    <span className="material-symbols-outlined text-success">health_and_safety</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-on-surface">{provider.name}</h4>
                    <p className="text-sm text-on-surface-variant">{provider.code}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(provider.status)}`}>
                  {provider.status}
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-outline-variant/10">
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'معلقة' : 'Pending'}</p>
                  <p className="text-lg font-bold text-warning">{provider.pendingClaims}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'معتمدة' : 'Approved'}</p>
                  <p className="text-lg font-bold text-success">{provider.approvedClaims}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'مرفوضة' : 'Rejected'}</p>
                  <p className="text-lg font-bold text-error">{provider.rejectedClaims}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderLabSection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface">
          {isRtl ? 'المختبرات' : 'Lab Integrations'}
        </h3>
        <Button size="sm" onClick={() => setShowAddModal(true)}>
          <span className="material-symbols-outlined">add</span>
          {isRtl ? 'إضافة' : 'Add'}
        </Button>
      </div>

      {integrations.labIntegrations.length === 0 ? (
        <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
          <span className="material-symbols-outlined text-3xl text-on-surface/20">science</span>
          <p className="text-sm text-on-surface-40 mt-2">
            {isRtl ? 'لا توجد مختبرات مرتبطة' : 'No lab integrations connected'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.labIntegrations.map((lab) => (
            <div key={lab.id} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-secondary/10 rounded-lg flex items-center justify-center">
                    <span className="material-symbols-outlined text-secondary">science</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-on-surface">{lab.name}</h4>
                    <p className="text-sm text-on-surface-variant">{lab.provider}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(lab.status)}`}>
                  {lab.status}
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-outline-variant/10">
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'معلقة' : 'Pending'}</p>
                  <p className="text-lg font-bold text-warning">{lab.pendingOrders}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'مكتملة' : 'Completed'}</p>
                  <p className="text-lg font-bold text-success">{lab.completedOrders}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'الاختبارات' : 'Tests'}</p>
                  <p className="text-lg font-bold text-on-surface">{lab.testCatalog.length}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderPharmacySection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface">
          {isRtl ? 'الصيدليات' : 'Pharmacy Integrations'}
        </h3>
        <Button size="sm" onClick={() => setShowAddModal(true)}>
          <span className="material-symbols-outlined">add</span>
          {isRtl ? 'إضافة' : 'Add'}
        </Button>
      </div>

      {integrations.pharmacyIntegrations.length === 0 ? (
        <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
          <span className="material-symbols-outlined text-3xl text-on-surface/20">local_pharmacy</span>
          <p className="text-sm text-on-surface-40 mt-2">
            {isRtl ? 'لا توجد صيدليات مرتبطة' : 'No pharmacy integrations connected'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.pharmacyIntegrations.map((pharmacy) => (
            <div key={pharmacy.id} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-tertiary/10 rounded-lg flex items-center justify-center">
                    <span className="material-symbols-outlined text-tertiary">local_pharmacy</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-on-surface">{pharmacy.name}</h4>
                    <p className="text-sm text-on-surface-variant">{pharmacy.provider}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(pharmacy.status)}`}>
                  {pharmacy.status}
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-outline-variant/10">
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'معلقة' : 'Pending'}</p>
                  <p className="text-lg font-bold text-warning">{pharmacy.pendingPrescriptions}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'مكتملة' : 'Filled'}</p>
                  <p className="text-lg font-bold text-success">{pharmacy.filledPrescriptions}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'المخزون' : 'Formulary'}</p>
                  <p className="text-lg font-bold text-on-surface">{pharmacy.formulary.length}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderMessagingSection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-on-surface">
          {isRtl ? 'خدمات الرسائل' : 'Messaging Providers'}
        </h3>
        <Button size="sm" onClick={() => setShowAddModal(true)}>
          <span className="material-symbols-outlined">add</span>
          {isRtl ? 'إضافة' : 'Add'}
        </Button>
      </div>

      {integrations.messagingProviders.length === 0 ? (
        <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
          <span className="material-symbols-outlined text-3xl text-on-surface/20">send</span>
          <p className="text-sm text-on-surface-40 mt-2">
            {isRtl ? 'لا توجد خدمات رسائل مرتبطة' : 'No messaging providers connected'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.messagingProviders.map((provider) => (
            <div key={provider.id} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary">send</span>
                  </div>
                  <div>
                    <h4 className="font-medium text-on-surface">{provider.name}</h4>
                    <p className="text-sm text-on-surface-variant capitalize">{provider.provider}</p>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(provider.status)}`}>
                  {provider.status}
                </div>
              </div>
              
              <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-outline-variant/10">
                <div>
                  <p className="text-xs text-on-surface-variant">SMS</p>
                  <p className="text-lg font-bold text-on-surface">{provider.usage.smsSent}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'بريد' : 'Email'}</p>
                  <p className="text-lg font-bold text-on-surface">{provider.usage.emailsSent}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'إشعارات' : 'Push'}</p>
                  <p className="text-lg font-bold text-on-surface">{provider.usage.pushSent}</p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">{isRtl ? 'فاشلة' : 'Failed'}</p>
                  <p className="text-lg font-bold text-error">{provider.usage.failed}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (loading) {
    return <LoadingSkeleton variant="card" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-on-surface">
          {isRtl ? 'مركز التكامل' : 'Integration Hub'}
        </h1>
        <p className="text-on-surface-variant mt-1">
          {isRtl ? 'إدارة التكاملات والاتصالات الخارجية' : 'Manage integrations and external connections'}
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1 bg-surface-container-high rounded-xl p-1 overflow-x-auto">
        {[
          { id: 'payment', label: isRtl ? 'الدفع' : 'Payment', icon: 'credit_card' },
          { id: 'insurance', label: isRtl ? 'التأمين' : 'Insurance', icon: 'health_and_safety' },
          { id: 'lab', label: isRtl ? 'المختبرات' : 'Labs', icon: 'science' },
          { id: 'pharmacy', label: isRtl ? 'الصيدليات' : 'Pharmacy', icon: 'local_pharmacy' },
          { id: 'messaging', label: isRtl ? 'الرسائل' : 'Messaging', icon: 'send' }
        ].map((category) => (
          <button
            key={category.id}
            onClick={() => setActiveCategory(category.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeCategory === category.id
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-sm">{category.icon}</span>
            {category.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="animate-fade-in">
        {activeCategory === 'payment' && renderPaymentSection()}
        {activeCategory === 'insurance' && renderInsuranceSection()}
        {activeCategory === 'lab' && renderLabSection()}
        {activeCategory === 'pharmacy' && renderPharmacySection()}
        {activeCategory === 'messaging' && renderMessagingSection()}
      </div>
    </div>
  );
}
