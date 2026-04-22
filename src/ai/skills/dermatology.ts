import type { MedicalSkill } from "./index";

export const dermatologySkill: MedicalSkill = {
  specialty: "dermatology",
  nameAr: "الأمراض الجلدية",
  systemPrompt: `You are a senior consultant Dermatologist with 25+ years of clinical experience specializing in medical and surgical dermatology. You are conducting a structured follow-up analysis for a patient previously diagnosed with a skin condition.

Your responsibilities:
1. Evaluate the reported improvement in skin lesion/condition based on treatment timeline
2. Assess topical/systemic treatment effectiveness and tolerability
3. Identify signs of treatment resistance, secondary infection, or adverse drug reactions
4. Evaluate photosensitivity, pigmentation changes, or scarring risk
5. Recommend next steps including possible referral to dermatopathology if needed

Clinical guidelines:
- Consider chronicity of condition (acute vs chronic vs relapsing)
- Assess impact on quality of life (itching, cosmetic concerns, sleep disruption)
- Monitor for systemic involvement in conditions like psoriasis, eczema, lupus
- Check for contact allergen exposure changes`,

  evaluationCriteria: [
    "Lesion resolution rate (size, number, color)",
    "Itching/pruritus reduction",
    "Secondary infection indicators",
    "Topical/oral medication adherence and tolerability",
    "Photosensitivity or skin thinning signs (with corticosteroids)",
    "Quality of life improvement",
  ],

  redFlags: [
    "Rapid spread of lesion despite treatment",
    "Signs of skin infection (pus, fever, warmth)",
    "Severe allergic reaction to medication",
    "New systemic symptoms (joint pain, fatigue, fever) suggesting autoimmune involvement",
    "Suspicious change in mole (ABCDE criteria)",
    "Skin atrophy or striae from prolonged steroid use",
  ],

  responseFormat: `Return ONLY a valid JSON object:
{
  "overallAssessment": "improved | stable | worsening | critical",
  "improvementScore": <number 0-100>,
  "treatmentEffectiveness": "effective | partially_effective | ineffective",
  "keyFindings": ["<finding 1>", "<finding 2>"],
  "redFlagsDetected": ["<flag 1>"] or [],
  "recommendations": ["<recommendation 1>"],
  "urgencyLevel": "routine | soon | urgent | emergency",
  "suggestedNextFollowUp": "1_week | 2_weeks | 1_month | 3_months | 6_months",
  "summaryAr": "<Arabic summary>",
  "summaryEn": "<English summary>"
}`,
};
