import type { MedicalSkill } from "./skills/index";
import type { FollowUp } from "@/domain/entities/FollowUp";
import type { Medication, DiagnosisCode } from "@/domain/entities/Prescription";
import type { MedicalHistory } from "@/domain/entities/MedicalHistory";

export function buildFollowUpPrompt(
  followUp: FollowUp,
  skill: MedicalSkill,
  patientInstructions?: string | null,
  previousFollowUps: { id: string; aiReport: FollowUp["aiReport"]; patientResponse: FollowUp["patientResponse"]; sentAt: Date }[] = []
): { systemPrompt: string; userMessage: string } {
  const rx = followUp;
  const resp = rx.patientResponse;

  // Build medical history block
  const historyBlock = rx.medicalHistorySnapshot && rx.medicalHistorySnapshot.length > 0
    ? rx.medicalHistorySnapshot.map((h: MedicalHistory, idx: number) => `
--- HISTORY ENTRY #${idx + 1} (${h.diagnosisDate instanceof Date ? h.diagnosisDate.toLocaleDateString("en-GB") : h.diagnosisDate}) ---
Diagnosis: ${h.condition}
${h.diagnosisCodes?.length ? `ICD-10: ${h.diagnosisCodes.map((c: DiagnosisCode) => `${c.code} (${c.label})`).join(", ")}` : ""}
${h.symptoms?.length ? `Symptoms: ${h.symptoms.join(", ")}` : ""}
${h.medications?.length ? `Meds: ${h.medications.map((m: Medication) => `${m.name} ${m.dosage ?? ""} ${m.frequency ?? ""}`).join(", ")}` : ""}
${h.vitalSigns ? `Vitals: BP ${h.vitalSigns.bloodPressure ?? "-"}, HR ${h.vitalSigns.heartRate ?? "-"}, Temp ${h.vitalSigns.temperature ?? "-"}°C` : ""}
${h.notes ? `Notes: ${h.notes}` : ""}
`.trim()).join("\n\n")
    : "No prior medical history recorded.";

  // Build previous follow-ups chain
  const prevFollowUpsBlock = previousFollowUps.length > 0
    ? previousFollowUps.map((pf, idx) => `
--- PREVIOUS FOLLOW-UP #${idx + 1} (${pf.sentAt instanceof Date ? pf.sentAt.toLocaleDateString("en-GB") : pf.sentAt}) ---
${pf.patientResponse ? `
Patient reported:
- Improvement: ${pf.patientResponse.improvementPercent}%
- Better: ${pf.patientResponse.symptomsBetter ? "Yes" : "No"}, Worse: ${pf.patientResponse.symptomsWorse ? "Yes" : "No"}
- New symptoms: ${pf.patientResponse.newSymptoms?.join(", ") || "None"}
- Side effects: ${pf.patientResponse.sideEffects?.join(", ") || "None"}
- Adherence: ${pf.patientResponse.medicationAdherence}
- Notes: ${pf.patientResponse.freeText || "None"}` : "No patient response recorded."}
${pf.aiReport ? `
AI Analysis:
- Overall: ${pf.aiReport.overallAssessment}
- Improvement Score: ${pf.aiReport.improvementScore}/100
- Effectiveness: ${pf.aiReport.treatmentEffectiveness}
- Key Findings: ${pf.aiReport.keyFindings.join("; ")}
- Red Flags: ${pf.aiReport.redFlagsDetected.join("; ") || "None"}
- Recommendations: ${pf.aiReport.recommendations.join("; ")}
- Urgency: ${pf.aiReport.urgencyLevel}
- Summary (AR): ${pf.aiReport.summaryAr}` : "No AI analysis recorded."}
`.trim()).join("\n\n")
    : "No previous follow-ups recorded for this patient.";

  // Build medications list
  const medsList = rx.medications?.length
    ? (rx.medications as Medication[]).map((m) =>
        `  - ${m.name} ${m.dosage ?? ""} ${m.frequency ?? ""}${m.duration ? ` for ${m.duration}` : ""}`
      ).join("\n")
    : "  Not recorded";

  // Build vital signs block
  const vitals = rx.vitalSigns
    ? [
        rx.vitalSigns.bloodPressure ? `BP: ${rx.vitalSigns.bloodPressure}` : null,
        rx.vitalSigns.heartRate ? `HR: ${rx.vitalSigns.heartRate} bpm` : null,
        rx.vitalSigns.temperature ? `Temp: ${rx.vitalSigns.temperature}°C` : null,
        rx.vitalSigns.oxygenSaturation ? `SpO2: ${rx.vitalSigns.oxygenSaturation}%` : null,
        rx.vitalSigns.weight ? `Weight: ${rx.vitalSigns.weight} kg` : null,
        rx.vitalSigns.height ? `Height: ${rx.vitalSigns.height} cm` : null,
      ].filter(Boolean).join(", ")
    : "Not recorded";

  // Build diagnosis codes
  const icdCodes = rx.diagnosisCodes?.length
    ? (rx.diagnosisCodes as DiagnosisCode[]).map((c) => `${c.code} (${c.label})`).join(", ")
    : "";

  // Days since appointment
  const daysSince = rx.sentAt
    ? Math.floor((Date.now() - new Date(rx.sentAt).getTime()) / (1000 * 60 * 60 * 24))
    : "unknown";

  const userMessage = `
=== PATIENT FOLLOW-UP REQUEST ===

PATIENT PROFILE:
- Name: ${rx.patientName}
- Age: ${rx.patientAge} years
- Doctor: ${rx.doctorName}
- Specialty: ${skill.nameAr} (${skill.specialty})
- Days since last visit: ${daysSince}

${historyBlock ? `=== PATIENT MEDICAL HISTORY ===
${historyBlock}

` : ""}=== CURRENT DIAGNOSIS ===
- Primary Diagnosis: ${rx.diagnosis}
${icdCodes ? `- ICD-10 Codes: ${icdCodes}` : ""}
- Original Symptoms: ${rx.symptoms ?? "Not recorded"}

PRESCRIBED MEDICATIONS:
${medsList}
${patientInstructions ? `
INSTRUCTIONS GIVEN TO PATIENT:
  ${patientInstructions}` : ""}

VITAL SIGNS AT VISIT:
${vitals}

${rx.allergies?.length ? `KNOWN ALLERGIES: ${rx.allergies.join(", ")}` : ""}

${prevFollowUpsBlock ? `=== PREVIOUS FOLLOW-UPS CHAIN ===
${prevFollowUpsBlock}

` : ""}=== CURRENT FOLLOW-UP RESPONSE ===
(Reported ${daysSince} days after visit)

- Improvement Percentage: ${resp?.improvementPercent ?? 0}%
- Symptoms Better: ${resp?.symptomsBetter ? "Yes" : "No"}
- Symptoms Worse: ${resp?.symptomsWorse ? "Yes" : "No"}
- New Symptoms: ${resp?.newSymptoms?.length ? resp.newSymptoms.join(", ") : "None reported"}
- Side Effects: ${resp?.sideEffects?.length ? resp.sideEffects.join(", ") : "None reported"}
- Medication Adherence: ${resp?.medicationAdherence ?? "Not specified"}
- Patient Notes: ${resp?.freeText || "No additional notes"}

=== EVALUATION CRITERIA FOR THIS SPECIALTY ===
${skill.evaluationCriteria.map((c) => `- ${c}`).join("\n")}

=== RED FLAGS TO CHECK ===
${skill.redFlags.map((f) => `- ${f}`).join("\n")}

${skill.responseFormat}

IMPORTANT CONTEXT INSTRUCTIONS FOR AI:
1. Use the PATIENT MEDICAL HISTORY and PREVIOUS FOLLOW-UPS CHAIN as full context — do not ignore prior conditions, treatments, or patterns.
2. The patient's diagnosis is ${rx.diagnosis}. Your evaluation and recommendations MUST be specific to this condition and its known complications.
3. Consider medication interactions, comorbidities from history, and cumulative side effects when assessing.
4. Include a "treatmentPlanAr" array in your JSON — this is a step-by-step Arabic treatment plan (3-5 steps) you recommend for the doctor to follow based on the FULL patient history above.
${skill.followUpQuestions && skill.followUpQuestions.length > 0 ? `
CONDITION-SPECIFIC MONITORING POINTS (for ${skill.specialty}):
${skill.followUpQuestions.map((q) => `- ${q}`).join("\n")}
` : ""}
`.trim();

  return {
    systemPrompt: skill.systemPrompt,
    userMessage,
  };
}
