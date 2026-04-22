import { generalMedicineSkill } from "./general";
import { dermatologySkill } from "./dermatology";
import { orthopedicsSkill } from "./orthopedics";
import { cardiologySkill } from "./cardiology";
import { neurologySkill } from "./neurology";
import { pediatricsSkill } from "./pediatrics";
import { gynecologySkill } from "./gynecology";
import { entSkill } from "./ent";
import { ophthalmologySkill } from "./ophthalmology";
import { psychiatrySkill } from "./psychiatry";
import { gastroenterologySkill } from "./gastroenterology";
import { pulmonologySkill } from "./pulmonology";
import { urologySkill } from "./urology";
import { endocrinologySkill } from "./endocrinology";

export interface MedicalSkill {
  specialty: string;
  nameAr: string;
  systemPrompt: string;
  evaluationCriteria: string[];
  redFlags: string[];
  responseFormat: string;
  /** Condition-specific questions to ask during patient follow-ups */
  followUpQuestions?: string[];
}

export const ALL_SKILLS: MedicalSkill[] = [
  generalMedicineSkill,
  dermatologySkill,
  orthopedicsSkill,
  cardiologySkill,
  neurologySkill,
  pediatricsSkill,
  gynecologySkill,
  entSkill,
  ophthalmologySkill,
  psychiatrySkill,
  gastroenterologySkill,
  pulmonologySkill,
  urologySkill,
  endocrinologySkill,
];

export function getSkillBySpecialty(specialty: string): MedicalSkill {
  const normalized = specialty?.toLowerCase().trim();
  const found = ALL_SKILLS.find(s =>
    s.specialty === normalized ||
    s.nameAr.includes(specialty) ||
    normalized?.includes(s.specialty)
  );
  return found ?? generalMedicineSkill;
}

export {
  generalMedicineSkill, dermatologySkill, orthopedicsSkill, cardiologySkill,
  neurologySkill, pediatricsSkill, gynecologySkill, entSkill,
  ophthalmologySkill, psychiatrySkill, gastroenterologySkill, pulmonologySkill,
  urologySkill, endocrinologySkill,
};
