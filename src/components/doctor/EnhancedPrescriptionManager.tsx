import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { prescriptionService, type Prescription, type Medication, type DrugInteraction, type PrescriptionWarning } from '@/services/PrescriptionService';
import { clinicalDecisionSupportService, type TreatmentProtocol } from '@/services/ClinicalDecisionSupportService';
import { voiceTranscriptionService, type ClinicalNote, type ClinicalTemplate } from '@/services/VoiceTranscriptionService';
import { Button } from '@/components/ui/Button';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface EnhancedPrescriptionManagerProps {
  patientId: string;
  appointmentId?: string;
  onSave?: (prescription: Prescription) => void;
}

export function EnhancedPrescriptionManager({ patientId, appointmentId, onSave }: EnhancedPrescriptionManagerProps) {
  const { i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';
  const { user } = useAuth();
  
  const [medications, setMedications] = useState<Medication[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [instructions, setInstructions] = useState('');
  const [interactions, setInteractions] = useState<DrugInteraction[]>([]);
  const [warnings, setWarnings] = useState<PrescriptionWarning[]>([]);
  const [alternatives, setAlternatives] = useState<Medication[]>([]);
  const [treatmentProtocol, setTreatmentProtocol] = useState<TreatmentProtocol | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<ClinicalTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDrugSearch, setShowDrugSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Medication[]>([]);

  useEffect(() => {
    loadPatientData();
  }, [patientId]);

  const loadPatientData = async () => {
    setLoading(true);
    try {
      // Load patient's current medications for interaction checking
      // This would be implemented with actual data fetching
      console.log('Loading patient data for:', patientId);
    } catch (error) {
      console.error('Error loading patient data:', error);
    } finally {
      setLoading(false);
    }
  };

  const addMedication = (medication: Medication) => {
    setMedications(prev => [...prev, medication]);
    checkInteractionsAndWarnings([...medications, medication]);
    setShowDrugSearch(false);
    setSearchQuery('');
  };

  const removeMedication = (index: number) => {
    const updatedMedications = medications.filter((_, i) => i !== index);
    setMedications(updatedMedications);
    checkInteractionsAndWarnings(updatedMedications);
  };

  const updateMedication = (index: number, field: keyof Medication, value: any) => {
    const updatedMedications = [...medications];
    updatedMedications[index] = { ...updatedMedications[index], [field]: value };
    setMedications(updatedMedications);
    checkInteractionsAndWarnings(updatedMedications);
  };

  const checkInteractionsAndWarnings = async (medList: Medication[]) => {
    if (medList.length === 0) {
      setInteractions([]);
      setWarnings([]);
      return;
    }

    try {
      const { interactions: foundInteractions, warnings: foundWarnings } = 
        await prescriptionService.createPrescription({
          patientId,
          doctorId: user?.uid || '',
          medications: medList,
          diagnosis,
          instructions,
          status: 'active',
          refillsRemaining: 0
        });

      setInteractions(foundInteractions);
      setWarnings(foundWarnings);
    } catch (error) {
      console.error('Error checking interactions:', error);
    }
  };

  const searchMedications = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      // Mock search - in production, use actual drug database
      const mockResults: Medication[] = [
        {
          id: '1',
          name: 'Lisinopril',
          genericName: 'Lisinopril',
          dosage: '10mg',
          frequency: 'once daily',
          duration: 'as prescribed',
          route: 'oral',
          quantity: 30,
          refills: 3,
          activeIngredient: 'lisinopril',
          strength: '10mg'
        },
        {
          id: '2',
          name: 'Metformin',
          genericName: 'Metformin',
          dosage: '500mg',
          frequency: 'twice daily',
          duration: 'as prescribed',
          route: 'oral',
          quantity: 60,
          refills: 3,
          activeIngredient: 'metformin',
          strength: '500mg'
        }
      ].filter(med => 
        med.name.toLowerCase().includes(query.toLowerCase()) ||
        med.genericName.toLowerCase().includes(query.toLowerCase()) ||
        med.activeIngredient.toLowerCase().includes(query.toLowerCase())
      );

      setSearchResults(mockResults);
    } catch (error) {
      console.error('Error searching medications:', error);
    }
  };

  const getAlternatives = async (medicationName: string) => {
    try {
      const alts = await prescriptionService.getAlternativeMedications(medicationName, patientId);
      setAlternatives(alts);
    } catch (error) {
      console.error('Error getting alternatives:', error);
    }
  };

  const getTreatmentProtocol = async (condition: string) => {
    try {
      const protocol = await clinicalDecisionSupportService.getTreatmentProtocol(condition, patientId);
      setTreatmentProtocol(protocol);
    } catch (error) {
      console.error('Error getting treatment protocol:', error);
    }
  };

  const startTranscription = async () => {
    setIsTranscribing(true);
    setTranscription('');

    try {
      await voiceTranscriptionService.startRealTimeTranscription(
        (text, isFinal) => {
          if (isFinal) {
            setTranscription(prev => prev + text + ' ');
          }
        },
        (error) => {
          console.error('Transcription error:', error);
          setIsTranscribing(false);
        }
      );
    } catch (error) {
      console.error('Error starting transcription:', error);
      setIsTranscribing(false);
    }
  };

  const stopTranscription = () => {
    voiceTranscriptionService.stopRealTimeTranscription();
    setIsTranscribing(false);
  };

  const processTranscription = async () => {
    if (!transcription.trim()) return;

    try {
      // Extract medications from transcription
      const extractedMedications = extractMedicationsFromText(transcription);
      if (extractedMedications.length > 0) {
        setMedications(prev => [...prev, ...extractedMedications]);
        await checkInteractionsAndWarnings([...medications, ...extractedMedications]);
      }

      // Extract diagnosis
      const extractedDiagnosis = extractDiagnosisFromText(transcription);
      if (extractedDiagnosis) {
        setDiagnosis(extractedDiagnosis);
      }
    } catch (error) {
      console.error('Error processing transcription:', error);
    }
  };

  const savePrescription = async () => {
    if (medications.length === 0) {
      alert(isRtl ? 'يجب إضافة دواء واحد على الأقل' : 'At least one medication is required');
      return;
    }

    if (!diagnosis.trim()) {
      alert(isRtl ? 'يجب إدخال التشخيص' : 'Diagnosis is required');
      return;
    }

    setLoading(true);
    try {
      const { prescription } = await prescriptionService.createPrescription({
        patientId,
        doctorId: user?.uid || '',
        medications,
        diagnosis,
        instructions,
        status: 'active',
        refillsRemaining: 0
      });

      onSave?.(prescription);
      
      // Reset form
      setMedications([]);
      setDiagnosis('');
      setInstructions('');
      setInteractions([]);
      setWarnings([]);
      
    } catch (error) {
      console.error('Error saving prescription:', error);
      alert(isRtl ? 'فشل حفظ الوصفة' : 'Failed to save prescription');
    } finally {
      setLoading(false);
    }
  };

  const extractMedicationsFromText = (text: string): Medication[] => {
    const medications: Medication[] = [];
    
    // Simple extraction - in production, use NLP
    const medicationPatterns = [
      /(\w+)\s*(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))\s*(?:once|twice|three times|four times)\s*daily/gi,
      /prescribed\s+(\w+)\s*(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))/gi
    ];

    medicationPatterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const parts = match.trim().split(/\s+/);
          if (parts.length >= 2) {
            medications.push({
              id: `extracted_${Date.now()}`,
              name: parts[0],
              genericName: parts[0],
              dosage: parts[1],
              frequency: 'once daily',
              duration: 'as prescribed',
              route: 'oral',
              quantity: 30,
              refills: 0,
              activeIngredient: parts[0].toLowerCase(),
              strength: parts[1]
            });
          }
        });
      }
    });

    return medications;
  };

  const extractDiagnosisFromText = (text: string): string => {
    const patterns = [
      /diagnosis[:\s]*(.+?)(?:\.|$)/i,
      /diagnosed with[:\s]*(.+?)(?:\.|$)/i,
      /assessment[:\s]*(.+?)(?:\.|$)/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return '';
  };

  const getInteractionSeverityColor = (severity: string) => {
    switch (severity) {
      case 'contraindicated': return 'text-error bg-error/10';
      case 'major': return 'text-error bg-error/5';
      case 'moderate': return 'text-warning bg-warning/5';
      case 'minor': return 'text-warning bg-warning/10';
      default: return 'text-on-surface-variant bg-surface-container-high';
    }
  };

  const getWarningSeverityColor = (severity: string) => {
    switch (severity) {
      case 'error': return 'text-error bg-error/10';
      case 'warning': return 'text-warning bg-warning/5';
      case 'info': return 'text-primary bg-primary/5';
      default: return 'text-on-surface-variant bg-surface-container-high';
    }
  };

  if (loading) {
    return <LoadingSkeleton variant="card" height={400} />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-on-surface">
          {isRtl ? 'إدارة الوصفات الطبية المتقدمة' : 'Enhanced Prescription Manager'}
        </h2>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowDrugSearch(true)}
          >
            <span className="material-symbols-outlined">medication</span>
            {isRtl ? 'إضافة دواء' : 'Add Medication'}
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={isTranscribing ? stopTranscription : startTranscription}
            className={isTranscribing ? 'text-error' : ''}
          >
            <span className="material-symbols-outlined">
              {isTranscribing ? 'stop' : 'mic'}
            </span>
            {isTranscribing ? (isRtl ? 'إيقاف' : 'Stop') : (isRtl ? 'إملاء' : 'Dictate')}
          </Button>
        </div>
      </div>

      {/* Voice Transcription */}
      {isTranscribing && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-error animate-pulse">mic</span>
            <span className="text-sm font-medium text-error">
              {isRtl ? 'جاري تسجيل الصوت...' : 'Recording...'}
            </span>
          </div>
          <div className="bg-surface-container-high rounded-lg p-3 min-h-[60px]">
            <p className="text-sm text-on-surface italic">
              {transcription || (isRtl ? 'استمع للتسجيل...' : 'Listening...')}
            </p>
          </div>
          <div className="flex gap-2 mt-2">
            <Button size="sm" onClick={processTranscription}>
              {isRtl ? 'معالجة' : 'Process'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setTranscription('')}>
              {isRtl ? 'مسح' : 'Clear'}
            </Button>
          </div>
        </div>
      )}

      {/* Interactions and Warnings */}
      {(interactions.length > 0 || warnings.length > 0) && (
        <div className="space-y-3">
          {interactions.map((interaction, index) => (
            <div key={index} className={`p-3 rounded-lg border ${getInteractionSeverityColor(interaction.severity)}`}>
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-sm">warning</span>
                <div className="flex-1">
                  <h4 className="font-bold text-sm mb-1">
                    {isRtl ? 'تفاعل دوائي' : 'Drug Interaction'} ({interaction.severity})
                  </h4>
                  <p className="text-sm mb-2">{interaction.description}</p>
                  <p className="text-xs opacity-80">
                    {isRtl ? 'التوصية:' : 'Recommendation'} {interaction.recommendation}
                  </p>
                </div>
              </div>
            </div>
          ))}
          
          {warnings.map((warning, index) => (
            <div key={index} className={`p-3 rounded-lg border ${getWarningSeverityColor(warning.severity)}`}>
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-sm">
                  {warning.severity === 'error' ? 'error' : 'info'}
                </span>
                <div className="flex-1">
                  <h4 className="font-bold text-sm mb-1 capitalize">
                    {warning.type} ({warning.severity})
                  </h4>
                  <p className="text-sm">{warning.message}</p>
                  {warning.recommendation && (
                    <p className="text-xs opacity-80 mt-1">
                      {isRtl ? 'التوصية:' : 'Recommendation'} {warning.recommendation}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Diagnosis */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-on-surface">
          {isRtl ? 'التشخيص' : 'Diagnosis'} *
        </label>
        <textarea
          value={diagnosis}
          onChange={(e) => setDiagnosis(e.target.value)}
          placeholder={isRtl ? 'أدخل التشخيص...' : 'Enter diagnosis...'}
          className="w-full px-3 py-2 bg-surface-container-high rounded-lg text-on-surface placeholder:text-on-surface-variant border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
          rows={3}
        />
      </div>

      {/* Medications List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-on-surface">
            {isRtl ? 'الأدوية' : 'Medications'} ({medications.length})
          </h3>
          {diagnosis && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => getTreatmentProtocol(diagnosis)}
            >
              <span className="material-symbols-outlined">medical_information</span>
              {isRtl ? 'بروتوكول العلاج' : 'Treatment Protocol'}
            </Button>
          )}
        </div>

        {medications.length === 0 ? (
          <div className="text-center py-8 bg-surface-container-low rounded-xl border-2 border-dashed border-outline-variant/30">
            <span className="material-symbols-outlined text-3xl text-on-surface/20">medication</span>
            <p className="text-sm text-on-surface-40 mt-2">
              {isRtl ? 'لا توجد أدوية مضافة' : 'No medications added'}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDrugSearch(true)}
              className="mt-2"
            >
              {isRtl ? 'إضافة دواء' : 'Add Medication'}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {medications.map((medication, index) => (
              <div key={index} className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h4 className="font-bold text-on-surface">{medication.name}</h4>
                    <p className="text-sm text-on-surface-variant">{medication.genericName}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => getAlternatives(medication.name)}
                    >
                      <span className="material-symbols-outlined text-sm">swap_horiz</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMedication(index)}
                      className="text-error"
                    >
                      <span className="material-symbols-outlined text-sm">delete</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-on-surface-40 mb-1">
                      {isRtl ? 'الجرعة' : 'Dosage'}
                    </label>
                    <input
                      type="text"
                      value={medication.dosage}
                      onChange={(e) => updateMedication(index, 'dosage', e.target.value)}
                      className="w-full px-2 py-1 bg-surface-container-high rounded text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-on-surface-40 mb-1">
                      {isRtl ? 'التكرار' : 'Frequency'}
                    </label>
                    <input
                      type="text"
                      value={medication.frequency}
                      onChange={(e) => updateMedication(index, 'frequency', e.target.value)}
                      className="w-full px-2 py-1 bg-surface-container-high rounded text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-on-surface-40 mb-1">
                      {isRtl ? 'المدة' : 'Duration'}
                    </label>
                    <input
                      type="text"
                      value={medication.duration}
                      onChange={(e) => updateMedication(index, 'duration', e.target.value)}
                      className="w-full px-2 py-1 bg-surface-container-high rounded text-sm"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-on-surface-40 mb-1">
                      {isRtl ? 'الكمية' : 'Quantity'}
                    </label>
                    <input
                      type="number"
                      value={medication.quantity}
                      onChange={(e) => updateMedication(index, 'quantity', parseInt(e.target.value))}
                      className="w-full px-2 py-1 bg-surface-container-high rounded text-sm"
                    />
                  </div>
                </div>

                {medication.instructions && (
                  <div className="mt-3">
                    <label className="block text-xs text-on-surface-40 mb-1">
                      {isRtl ? 'تعليمات' : 'Instructions'}
                    </label>
                    <textarea
                      value={medication.instructions}
                      onChange={(e) => updateMedication(index, 'instructions', e.target.value)}
                      className="w-full px-2 py-1 bg-surface-container-high rounded text-sm"
                      rows={2}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Treatment Protocol */}
      {treatmentProtocol && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-3">
            {isRtl ? 'بروتوكول العلاج' : 'Treatment Protocol'} - {treatmentProtocol.condition}
          </h3>
          
          <div className="space-y-3">
            <div>
              <h4 className="font-medium text-sm text-on-surface mb-2">
                {isRtl ? 'الخط الأول' : 'First Line'}
              </h4>
              {treatmentProtocol.firstLine.map((option, index) => (
                <div key={index} className="p-2 bg-surface-container-high rounded-lg">
                  <p className="text-sm font-medium">{option.medication}</p>
                  <p className="text-xs text-on-surface-variant">
                    {option.dosage} • {option.duration}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Alternatives */}
      {alternatives.length > 0 && (
        <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
          <h3 className="font-bold text-on-surface mb-3">
            {isRtl ? 'بدائل' : 'Alternatives'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alternatives.map((alt, index) => (
              <div
                key={index}
                className="p-3 bg-surface-container-high rounded-lg cursor-pointer hover:bg-surface-container-high/80"
                onClick={() => addMedication(alt)}
              >
                <h4 className="font-medium text-sm">{alt.name}</h4>
                <p className="text-xs text-on-surface-variant">{alt.genericName}</p>
                <p className="text-xs text-primary mt-1">
                  {isRtl ? 'انقر للإضافة' : 'Click to add'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-on-surface">
          {isRtl ? 'تعليمات إضافية' : 'Additional Instructions'}
        </label>
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder={isRtl ? 'أدخل تعليمات إضافية...' : 'Enter additional instructions...'}
          className="w-full px-3 py-2 bg-surface-container-high rounded-lg text-on-surface placeholder:text-on-surface-variant border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary"
          rows={3}
        />
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={savePrescription}
          disabled={loading || medications.length === 0 || !diagnosis.trim()}
          className="bg-primary text-on-primary"
        >
          {loading ? (
            <>
              <span className="material-symbols-outlined animate-spin">progress_activity</span>
              {isRtl ? 'جاري الحفظ...' : 'Saving...'}
            </>
          ) : (
            <>
              <span className="material-symbols-outlined">save</span>
              {isRtl ? 'حفظ الوصفة' : 'Save Prescription'}
            </>
          )}
        </Button>
      </div>

      {/* Drug Search Modal */}
      {showDrugSearch && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-lg text-on-surface">
                  {isRtl ? 'البحث عن دواء' : 'Search Medication'}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowDrugSearch(false);
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                >
                  <span className="material-symbols-outlined">close</span>
                </Button>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  searchMedications(e.target.value);
                }}
                placeholder={isRtl ? 'ابحث عن اسم دواء...' : 'Search medication name...'}
                className="w-full px-4 py-2 bg-surface-container-high rounded-lg text-on-surface placeholder:text-on-surface-variant border border-outline-variant/10 focus:outline-none focus:ring-2 focus:ring-primary mb-4"
                autoFocus
              />

              <div className="max-h-96 overflow-y-auto space-y-2">
                {searchResults.map((medication) => (
                  <div
                    key={medication.id}
                    className="p-3 bg-surface-container-low rounded-lg cursor-pointer hover:bg-surface-container-low/80"
                    onClick={() => addMedication(medication)}
                  >
                    <h4 className="font-medium text-on-surface">{medication.name}</h4>
                    <p className="text-sm text-on-surface-variant">{medication.genericName}</p>
                    <p className="text-xs text-primary mt-1">
                      {medication.strength} • {medication.dosageForm || 'Tablet'}
                    </p>
                  </div>
                ))}
                
                {searchResults.length === 0 && searchQuery && (
                  <div className="text-center py-8">
                    <span className="material-symbols-outlined text-3xl text-on-surface/20">search_off</span>
                    <p className="text-sm text-on-surface-40 mt-2">
                      {isRtl ? 'لا توجد نتائج' : 'No results found'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
