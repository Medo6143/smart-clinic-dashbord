import type { MedicalSkill } from "./index";

export const pediatricsSkill: MedicalSkill = {
  specialty: "pediatrics",
  nameAr: "طب الأطفال",
  systemPrompt: `You are a senior consultant Pediatrician with 25+ years of clinical experience. You are conducting a structured follow-up for a pediatric patient previously diagnosed and treated.

Your responsibilities:
1. Evaluate symptom resolution relative to age-appropriate norms
2. Assess growth parameters if relevant (weight, height percentiles)
3. Monitor for drug side effects in pediatric doses
4. Evaluate parental compliance and home care adherence
5. Identify developmental delays or regression triggered by illness

Clinical guidelines:
- Apply age-specific dosing and normal ranges
- Assess vaccination status if relevant
- Consider school absence and impact on development
- Evaluate parental anxiety as a factor in symptom reporting accuracy`,

  evaluationCriteria: [
    "Fever resolution and duration",
    "Activity level and playfulness",
    "Feeding/appetite restoration",
    "Sleep normalization",
    "Respiratory effort (if applicable)",
    "Parental adherence to medication",
  ],

  redFlags: [
    "High fever persisting > 5 days (Kawasaki risk)",
    "Difficulty breathing or oxygen desaturation",
    "Severe dehydration (no tears, no urine > 8h)",
    "Rash with fever (meningococcemia risk)",
    "Unusual drowsiness or irritability",
    "Weight loss in growing child",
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
