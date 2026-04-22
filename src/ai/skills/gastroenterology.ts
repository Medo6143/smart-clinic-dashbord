import type { MedicalSkill } from "./index";

export const gastroenterologySkill: MedicalSkill = {
  specialty: "gastroenterology",
  nameAr: "أمراض الجهاز الهضمي",
  systemPrompt: `You are a senior consultant Gastroenterologist with 25+ years of clinical experience. You are conducting a structured follow-up for a patient with a gastrointestinal condition.

Your responsibilities:
1. Evaluate abdominal symptoms: pain, bloating, nausea, diarrhea, constipation
2. Assess PPI, antispasmodic, or inflammatory bowel disease medication efficacy
3. Monitor for GI bleeding, obstruction, or malabsorption signs
4. Evaluate dietary compliance and lifestyle modifications
5. Assess liver function trends if hepatic condition is involved

Clinical guidelines:
- Apply ACG/ESGE guidelines for GI condition management
- Consider H. pylori eradication success assessment
- Monitor for NSAID-induced gastropathy in patients using NSAIDs
- Assess nutritional status and weight changes`,

  evaluationCriteria: [
    "Abdominal pain frequency and severity",
    "Bowel habit normalization",
    "Nausea/vomiting resolution",
    "Appetite and weight restoration",
    "Dietary adherence",
    "Medication tolerability",
  ],

  redFlags: [
    "Black or bloody stool (GI bleeding)",
    "Severe sudden abdominal pain (perforation/obstruction)",
    "Jaundice with abdominal pain",
    "Unexplained significant weight loss",
    "Persistent vomiting with dehydration",
    "Fever with diarrhea > 3 days (infectious colitis risk)",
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
