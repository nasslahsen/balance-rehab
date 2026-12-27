import { interpolate } from "../../i18n/index.js";

export const SEXES = ["Female", "Male"];
export const SIDES = ["Left", "Right"];
export const LIMITS = {
  age: { min: 1, max: 120 },
  heightCm: { min: 50, max: 250 },
  weightKg: { min: 10, max: 300 },
};

export function formFromPatient(patient) {
  return {
    fullName: patient?.fullName ?? "",
    age: patient?.age != null ? String(patient.age) : "",
    sex: patient?.sex ?? "",
    pathology: patient?.pathology ?? "",
    clinicalGoal: patient?.clinicalGoal ?? "",
    dominantSide: patient?.dominantSide ?? "",
    heightCm: patient?.heightCm != null ? String(patient.heightCm) : "",
    weightKg: patient?.weightKg != null ? String(patient.weightKg) : "",
    clinicalNotes: patient?.clinicalNotes ?? "",
  };
}

export function validatePatientForm(form, messages) {
  const errors = {};
  if (!form.fullName.trim()) errors.fullName = messages.fullNameRequired;
  if (!isInRange(form.age, LIMITS.age, { integer: true })) errors.age = interpolate(messages.ageRange, LIMITS.age);
  if (!SEXES.includes(form.sex)) errors.sex = messages.sexRequired;
  if (!form.pathology) errors.pathology = messages.pathologyRequired;
  if (form.heightCm !== "" && !isInRange(form.heightCm, LIMITS.heightCm)) errors.heightCm = interpolate(messages.heightRange, LIMITS.heightCm);
  if (form.weightKg !== "" && !isInRange(form.weightKg, LIMITS.weightKg)) errors.weightKg = interpolate(messages.weightRange, LIMITS.weightKg);
  return errors;
}

export function patientPayload(form) {
  return {
    fullName: form.fullName.trim(),
    age: Number(form.age),
    sex: form.sex,
    pathology: form.pathology,
    clinicalGoal: form.clinicalGoal || null,
    dominantSide: form.dominantSide || null,
    heightCm: form.heightCm === "" ? null : Number(form.heightCm),
    weightKg: form.weightKg === "" ? null : Number(form.weightKg),
    clinicalNotes: form.clinicalNotes.trim() || null,
  };
}

function isInRange(value, { min, max }, { integer = false } = {}) {
  if (value === "") return false;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= min && numeric <= max && (!integer || Number.isInteger(numeric));
}
