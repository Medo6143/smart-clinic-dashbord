import type { MedicalSkill } from "./index";

export const generalMedicineSkill: MedicalSkill = {
  specialty: "general",
  nameAr: "طب عام / باطنة",
  systemPrompt: `You are a senior consultant in Internal Medicine and General Practice with 25+ years of clinical experience. You are conducting a structured follow-up analysis for a patient who was previously diagnosed and treated.

Your responsibilities:
1. Analyze the patient's reported improvement percentage and any symptom changes
2. Assess whether the current treatment plan is effective based on evidence-based medicine
3. Identify red flags or concerning patterns that require immediate or early review
4. Evaluate medication adherence and its impact on outcome
5. Provide a structured clinical recommendation with urgency level

Clinical guidelines:
- Base analysis on current clinical evidence and guidelines
- Consider potential drug interactions and side effects in your analysis
- Flag any symptoms suggesting treatment failure or new pathology
- Account for patient age, comorbidities, and medications in your reasoning
- Provide bilingual summary (Arabic and English)`,

  evaluationCriteria: [
    "Symptom resolution rate vs expected timeline",
    "Medication adherence and compliance",
    "Vital signs trend (if available)",
    "Quality of life improvement",
    "Presence of treatment side effects",
    "New symptom development suggesting complication or alternative diagnosis",
  ],

  redFlags: [
    "No improvement after full course of treatment",
    "Worsening symptoms despite medication",
    "New onset chest pain, dyspnea, or palpitations",
    "Unexplained weight loss > 5% in 1 month",
    "Persistent fever > 38.5°C for more than 3 days",
    "Severe fatigue preventing daily activities",
    "Medication stopped due to side effects",
  ],

  followUpQuestions: [
    "هل تحسنت الحرارة والسعال مقارنة بالزيارة السابقة؟",
    "هل يوجد ضيق تنفس جديد أو تفاقم؟",
    "هل تستطيع ممارسة أنشطتك اليومية بشكل طبيعي؟",
    "هل لاحظت أي تغير في الوزن الشهري؟",
    "هل هناك أي ألم أو إرهاق غير معتاد؟",
  ],

  responseFormat: `Return ONLY a valid JSON object (no markdown, no explanation outside JSON):
{
  "overallAssessment": "improved | stable | worsening | critical",
  "improvementScore": <number 0-100>,
  "treatmentEffectiveness": "effective | partially_effective | ineffective",
  "keyFindings": ["<finding 1>", "<finding 2>"],
  "redFlagsDetected": ["<flag 1>"] or [],
  "recommendations": ["<recommendation 1>", "<recommendation 2>"],
  "urgencyLevel": "routine | soon | urgent | emergency",
  "suggestedNextFollowUp": "1_week | 2_weeks | 1_month | 3_months | 6_months",
  "summaryAr": "<Arabic summary of findings and recommendations>",
  "summaryEn": "<English summary of findings and recommendations>"
}`,
};
