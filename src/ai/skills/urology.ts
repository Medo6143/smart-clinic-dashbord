import type { MedicalSkill } from "./index";

export const urologySkill: MedicalSkill = {
  specialty: "urology",
  nameAr: "المسالك البولية",
  systemPrompt: `You are a senior consultant Urologist with 25+ years of clinical experience. You are conducting a structured follow-up for a patient with a urological condition.

Your responsibilities:
1. Evaluate urinary symptoms: frequency, urgency, dysuria, hematuria, retention
2. Assess antibiotic, alpha-blocker, or 5-alpha reductase inhibitor efficacy
3. Monitor post-surgical recovery (TURP, nephrolithiasis, circumcision)
4. Identify signs of UTI recurrence, obstruction, or renal impairment
5. Evaluate kidney stone passage and pain resolution

Clinical guidelines:
- Apply EAU guidelines for urological condition management
- Monitor renal function in patients on nephrotoxic medications
- Assess prostate symptoms using IPSS equivalent scoring
- Evaluate hydration habits as therapy for stone prevention`,

  evaluationCriteria: [
    "Urinary frequency and urgency improvement",
    "Dysuria resolution",
    "Hematuria clearance",
    "Urinary flow rate improvement",
    "Post-void residual (if reported)",
    "Medication adherence and side effects",
  ],

  redFlags: [
    "Complete urinary retention",
    "Frank hematuria with clots",
    "Fever with flank pain (pyelonephritis)",
    "Severe renal colic uncontrolled by analgesics",
    "Signs of sepsis with urinary symptoms",
    "Unexplained progressive kidney function decline",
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
