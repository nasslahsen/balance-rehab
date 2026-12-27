import { MIN_TRACKED_SECONDS } from "./exerciseCatalog.js";

const SESSION_FIELDS = [
  "patientId",
  "gameType",
  "difficulty",
  "durationSeconds",
  "acquisitionMode",
  "score",
  "accuracy",
  "stability",
  "smoothness",
  "reactionTimeMs",
  "successRate",
  "trackingQuality",
  "exits",
  "targetsHit",
  "targetsMissed",
  "samples",
];

/** The fields `onSaveRehabilitationSession` expects; run-only details are dropped. */
export function toSessionPayload(result) {
  return Object.fromEntries(SESSION_FIELDS.map((field) => [field, result[field] ?? null]));
}

export function isUnmeasured(result) {
  return result.score == null || result.trackedSeconds < MIN_TRACKED_SECONDS;
}

export function isSimulated(session) {
  return session.acquisitionMode === "demo";
}
