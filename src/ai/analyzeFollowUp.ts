import type { FollowUp, AIFollowUpReport } from "@/domain/entities/FollowUp";
import { getSkillBySpecialty } from "./skills/index";
import { buildFollowUpPrompt } from "./buildFollowUpPrompt";
import { FirebasePrescriptionRepository } from "@/data/repositories/FirebasePrescriptionRepository";
import { FirebaseFollowUpRepository } from "@/data/repositories/FirebaseFollowUpRepository";

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "openrouter/auto";
const prescriptionRepo = new FirebasePrescriptionRepository();
const followUpRepo = new FirebaseFollowUpRepository();

export async function analyzeFollowUp(followUp: FollowUp): Promise<AIFollowUpReport> {
  const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("VITE_OPENROUTER_API_KEY is not configured");
  }

  // Fetch patientInstructions from linked prescription if available
  let patientInstructions: string | null = null;
  if (followUp.prescriptionId) {
    try {
      const rx = await prescriptionRepo.getById(followUp.prescriptionId);
      patientInstructions = rx?.patientInstructions ?? null;
    } catch { /* non-critical */ }
  }

  // Fetch previous follow-ups for this patient (exclude current one)
  let previousFollowUps: Parameters<typeof buildFollowUpPrompt>[3] = [];
  if (followUp.patientId) {
    try {
      const all = await followUpRepo.getByPatient(followUp.patientId);
      previousFollowUps = all
        .filter((f) => f.id !== followUp.id && f.patientResponse)
        .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
        .map((f) => ({
          id: f.id,
          aiReport: f.aiReport,
          patientResponse: f.patientResponse,
          sentAt: f.sentAt,
        }));
    } catch { /* non-critical */ }
  }

  const skill = getSkillBySpecialty(followUp.specialty);
  const { systemPrompt, userMessage } = buildFollowUpPrompt(followUp, skill, patientInstructions, previousFollowUps);

  const response = await fetch(OPENROUTER_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": window.location.origin,
      "X-Title": "Smart Clinic AI Follow-Up",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 1500,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const rawContent: string = data.choices?.[0]?.message?.content ?? "";
  const promptTokens: number = data.usage?.prompt_tokens ?? 0;

  // Parse JSON from response — strip markdown code fences if present
  const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("AI response did not contain valid JSON");
  }

  const parsed = JSON.parse(jsonMatch[0]);

  const report: AIFollowUpReport = {
    overallAssessment: parsed.overallAssessment ?? "stable",
    improvementScore: typeof parsed.improvementScore === "number" ? parsed.improvementScore : 0,
    treatmentEffectiveness: parsed.treatmentEffectiveness ?? "partially_effective",
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
    redFlagsDetected: Array.isArray(parsed.redFlagsDetected) ? parsed.redFlagsDetected : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    treatmentPlanAr: Array.isArray(parsed.treatmentPlanAr) ? parsed.treatmentPlanAr : [],
    urgencyLevel: parsed.urgencyLevel ?? "routine",
    suggestedNextFollowUp: parsed.suggestedNextFollowUp ?? "1_month",
    summaryAr: parsed.summaryAr ?? "",
    summaryEn: parsed.summaryEn ?? "",
    analyzedAt: new Date(),
    model: MODEL,
    promptTokens,
  };

  return report;
}
