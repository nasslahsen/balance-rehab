import { referenceSessions } from "../patients/patientModel.js";
import { byCreatedAtDesc } from "./math.js";

const DAY_MS = 86_400_000;
const RECENT_DAYS = 7;
const STALE_DAYS = 30;
const AT_RISK_BELOW = 65;
const AT_RISK_STATUSES = new Set(["Follow-up", "Declining"]);

export const PATIENT_FILTERS = ["all", "recent", "risk", "stale"];

/** The assessment a patient's current score comes from (see referenceSessions). */
export function latestAssessmentFor(patientId, assessments) {
  return referenceSessions(assessments.filter((session) => session.patientId === patientId)).at(-1) ?? null;
}

/**
 * Each patient with their current score and the last of `sessions` (assessments or rehabilitation
 * sessions, whichever is being started). `daysSince` counts calendar days, so yesterday evening is
 * never "today".
 */
export function buildPatientRows(patients, assessments, sessions, now = Date.now()) {
  return patients.map((patient) => {
    const last = sessions.filter((session) => session.patientId === patient.id).sort(byCreatedAtDesc)[0];
    return {
      patient,
      score: latestAssessmentFor(patient.id, assessments)?.totalScore ?? patient.latestScore ?? null,
      lastAt: last ? new Date(last.createdAt).getTime() : null,
      daysSince: last ? Math.max(0, Math.round((startOfDay(now) - startOfDay(last.createdAt)) / DAY_MS)) : null,
    };
  });
}

function startOfDay(date) {
  return new Date(date).setHours(0, 0, 0, 0);
}

/** `searchFields(row)` lists the displayed texts the query is matched against. */
export function filterPatientRows(rows, { filter, query, searchFields }) {
  const needle = query.trim().toLowerCase();
  const matches = (row) => !needle || searchFields(row).some((value) => String(value ?? "").toLowerCase().includes(needle));
  const inFilter = {
    all: () => true,
    recent: (row) => row.daysSince != null && row.daysSince <= RECENT_DAYS,
    risk: (row) => (row.score != null && row.score < AT_RISK_BELOW) || AT_RISK_STATUSES.has(row.patient.status),
    stale: (row) => row.daysSince == null || row.daysSince > STALE_DAYS,
  }[filter];
  return rows
    .filter((row) => matches(row) && inFilter(row))
    .sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
}
