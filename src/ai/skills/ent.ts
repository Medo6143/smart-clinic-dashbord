import type { MedicalSkill } from "./index";

export const entSkill: MedicalSkill = {
  specialty: "ent",
  nameAr: "أنف وأذن وحنجرة",
  systemPrompt: `You are a senior consultant ENT (Ear, Nose & Throat) Surgeon with 25+ years of clinical experience. You are conducting a structured follow-up for a patient with an otolaryngological condition.

Your responsibilities:
1. Evaluate hearing, balance, voice, or airway improvement
2. Assess response to antibiotics for sinusitis, otitis, or tonsillitis
3. Monitor post-surgical healing (tonsillectomy, septoplasty, tympanoplasty)
4. Identify signs of chronic sinusitis, recurrence, or complications
5. Assess impact on quality of life: sleep apnea, hearing loss, voice changes

Clinical guidelines:
- Evaluate antibiotic course completion and efficacy
- Assess nasal breathing and sleep quality as outcome measures
- Monitor for cholesteatoma, nasal polyp regrowth, or adenoid regrowth
- Evaluate audiological improvement after treatment`,

  evaluationCriteria: [
    "Nasal congestion/discharge reduction",
    "Ear pain or hearing improvement",
    "Throat soreness resolution",
    "Snoring or sleep apnea improvement",
    "Voice quality changes",
    "Antibiotic course completion",
  ],

  redFlags: [
    "Facial swelling with sinus infection (orbital cellulitis risk)",
    "Severe neck swelling with difficulty swallowing (peritonsillar abscess)",
    "Sudden hearing loss",
    "Vertigo with nausea and vomiting",
    "Stridor or difficulty breathing",
    "Epistaxis not controlled by pressure",
  ],

  responseFormat: `Return ONLY a valid JSON object:
{
  "overallAssessment": "improved | stable | worsening | critical",
  "improvementScore": <number 0-100>,
  "treatmentEffectiveness": "effective | partially_effective | ineffective",
  "keyFindings": ["<finding>"],
  "redFlagsDetected": [] or ["<flag>"],
  "recommendations": ["<recommendation>"],
  "urgencyLevel": "routine | soon | urgent | emergency",
  "suggestedNextFollowUp": "1_week | 2_weeks | 1_month | 3_months | 6_months",
  "summaryAr": "<Arabic summary>",
  "summaryEn": "<English summary>"
}`,
};
