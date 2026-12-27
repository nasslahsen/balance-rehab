import { pathologyLabel } from "../../i18n/clinicalValues.js";
import { isSimulated } from "../rehabilitation/sessionResult.js";

export const STATUS_FILTERS = ["all", "review", "Declining", "Follow-up", "Improving", "Stable"];
export const SORTS = ["recent", "name", "score"];
const ATTENTION_STATUSES = ["Declining", "Follow-up"];
export const TARGET_SCORE = 75;
export const FOLLOW_UP_SCORE = 65;
const SPARKLINE_POINTS = 8;
const ATTENTION_LIMIT = 6;

function byCreatedAt(a, b) {
  return new Date(a.createdAt) - new Date(b.createdAt);
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function isFiniteNumber(value) {
  return value != null && Number.isFinite(Number(value));
}

export function average(values) {
  const usable = values.filter(isFiniteNumber).map(Number);
  return usable.length ? usable.reduce((sum, value) => sum + value, 0) / usable.length : null;
}

export function bodyMassIndex(patient) {
  const height = Number(patient.heightCm);
  const weight = Number(patient.weightKg);
  return height > 0 && weight > 0 ? weight / (height / 100) ** 2 : null;
}

/**
 * Measured, scored sessions, oldest first, restricted to static eyes-open trials when the patient
 * has any. Mirrors reference_sessions on the server: eyes-closed and dynamic trials score lower by
 * design, so mixing them in would turn every visit into a dip; simulated sessions are left out.
 */
export function referenceSessions(sessions) {
  const scored = sessions.filter((session) => isFiniteNumber(session.totalScore) && !isSimulated(session)).sort(byCreatedAt);
  const reference = scored.filter((session) => session.testType === "static" && session.visualCondition === "eyes_open");
  return reference.length ? reference : scored;
}

export function buildPatientCard(patient, sessions, rehabSessions) {
  const scored = referenceSessions(sessions.filter((session) => session.patientId === patient.id));
  const rehab = rehabSessions.filter((session) => session.patientId === patient.id && !isSimulated(session)).sort(byCreatedAt);
  const first = scored[0];
  const last = scored.at(-1);
  return {
    ...patient,
    scoreHistory: scored.slice(-SPARKLINE_POINTS).map((session, index) => ({ index, score: session.totalScore })),
    trend: scored.length > 1 ? last.totalScore - first.totalScore : null,
    rehabCount: rehab.length,
    lastRehabScore: rehab.at(-1)?.score ?? null,
  };
}

export function attentionPatients(cards, limit = ATTENTION_LIMIT) {
  const rank = (card) => ATTENTION_STATUSES.indexOf(card.status);
  return cards
    .filter((card) => ATTENTION_STATUSES.includes(card.status))
    .sort((a, b) => rank(a) - rank(b) || Number(a.latestScore) - Number(b.latestScore))
    .slice(0, limit);
}

export function filterPatients(cards, { query, status }, t) {
  const needle = query.trim().toLowerCase();
  return cards.filter((card) => {
    if (!matchesStatus(card, status)) return false;
    if (!needle) return true;
    return [card.fullName, card.patientCode, card.pathology, pathologyLabel(t, card.pathology)].join(" ").toLowerCase().includes(needle);
  });
}

function matchesStatus(card, status) {
  if (status === "all") return true;
  if (status === "review") return ATTENTION_STATUSES.includes(card.status);
  return card.status === status;
}

/** How many patients each status filter would show. */
export function statusCounts(cards) {
  return Object.fromEntries(STATUS_FILTERS.map((status) => [status, cards.filter((card) => matchesStatus(card, status)).length]));
}

/** recent: last assessed first; name: alphabetical; score: lowest latest score first. Unassessed patients go last. */
export function sortPatients(cards, sort, locale) {
  const missingLast = (value) => (value == null ? 1 : 0);
  const compare = {
    recent: (a, b) => missingLast(a.lastAssessmentAt) - missingLast(b.lastAssessmentAt) || new Date(b.lastAssessmentAt) - new Date(a.lastAssessmentAt),
    name: (a, b) => a.fullName.localeCompare(b.fullName, locale),
    score: (a, b) =>
      missingLast(isFiniteNumber(a.latestScore) ? a.latestScore : null) - missingLast(isFiniteNumber(b.latestScore) ? b.latestScore : null) ||
      Number(a.latestScore) - Number(b.latestScore),
  }[sort] ?? (() => 0);
  return [...cards].sort((a, b) => compare(a, b) || a.fullName.localeCompare(b.fullName, locale));
}
