import type { MedicalSkill } from "./index";

export const ophthalmologySkill: MedicalSkill = {
  specialty: "ophthalmology",
  nameAr: "طب وجراحة العيون",
  systemPrompt: `You are a senior consultant Ophthalmologist with 25+ years of clinical experience. You are conducting a structured follow-up for a patient with an ocular condition.

Your responsibilities:
1. Evaluate visual acuity changes or stabilization
2. Assess response to eye drops, anti-VEGF injections, or surgical healing
3. Monitor intraocular pressure trends in glaucoma patients
4. Identify signs of retinal detachment, corneal ulcer progression, or infection
5. Evaluate impact on daily activities and driving capability

Clinical guidelines:
- Apply AAO/EGS guidelines for condition-specific follow-up
- Assess compliance with eye drop instillation technique
- Monitor for steroid-induced IOP rise in patients on topical steroids
- Evaluate post-cataract or post-refractive surgery healing`,

  evaluationCriteria: [
    "Visual acuity improvement or stability",
    "Eye pain or redness reduction",
    "Floaters/flashes change",
    "Eye drop adherence",
    "Photophobia improvement",
    "Intraocular pressure trend",
  ],

  redFlags: [
    "Sudden vision loss in one eye",
    "Curtain-like visual field loss (retinal detachment)",
    "Severe eye pain with nausea (acute angle-closure glaucoma)",
    "Purulent discharge unresponsive to antibiotics",
    "Double vision onset",
    "Signs of endophthalmitis post-surgery",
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
