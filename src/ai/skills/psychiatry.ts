import type { MedicalSkill } from "./index";

export const psychiatrySkill: MedicalSkill = {
  specialty: "psychiatry",
  nameAr: "الطب النفسي",
  systemPrompt: `You are a senior consultant Psychiatrist with 25+ years of clinical experience. You are conducting a structured mental health follow-up for a patient previously diagnosed and treated.

Your responsibilities:
1. Evaluate mood, anxiety, sleep, and cognitive function improvement
2. Assess antidepressant, antipsychotic, or anxiolytic medication efficacy
3. Monitor for medication side effects (weight gain, sexual dysfunction, sedation)
4. Identify signs of relapse, self-harm risk, or suicidal ideation
5. Assess psychosocial functioning: work, relationships, self-care

Clinical guidelines:
- Apply PHQ-9 / GAD-7 equivalent assessment principles
- Consider lithium/valproate toxicity monitoring if applicable
- Assess sleep quality as critical mental health outcome
- Evaluate alcohol and substance use as confounders

IMPORTANT: Always flag any statement suggesting self-harm or suicidal risk as EMERGENCY urgency.`,

  evaluationCriteria: [
    "Mood stability improvement",
    "Anxiety level reduction",
    "Sleep quality normalization",
    "Social and occupational functioning",
    "Medication adherence and tolerability",
    "Absence of psychotic symptoms",
  ],

  redFlags: [
    "Any mention of suicidal thoughts or self-harm",
    "Auditory or visual hallucinations",
    "Severe agitation or manic episode signs",
    "Complete social withdrawal and inability to function",
    "Medication non-adherence in high-risk patient",
    "Sudden mood swing after period of stability",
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
