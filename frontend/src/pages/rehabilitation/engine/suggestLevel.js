import { DIFFICULTIES } from "../exerciseCatalog.js";
import { byCreatedAtDesc } from "../math.js";
import { isSimulated } from "../sessionResult.js";

// Suggested level from the patient's last measured runs of an exercise: up after two runs in a
// row at PROMOTE_FROM or more at the current level, down after a run below DEMOTE_BELOW. The
// demo clinic's history follows the same rule (backend/app/services/demo_data.py).

export const PROMOTE_FROM = 78;
export const DEMOTE_BELOW = 45;

/** `reason` is a locale key; `from` is the level of the last run, `score` its score. */
export function suggestLevel(sessions, exerciseId, fallback) {
  const runs = sessions
    .filter((session) => session.gameType === exerciseId && session.score != null && !isSimulated(session))
    .sort(byCreatedAtDesc);
  const last = runs[0];
  if (!last || !DIFFICULTIES.includes(last.difficulty)) return { level: fallback, reason: "noHistory" };

  const index = DIFFICULTIES.indexOf(last.difficulty);
  const context = { from: last.difficulty, score: Math.round(last.score) };
  if (last.score < DEMOTE_BELOW) {
    return index > 0 ? { level: DIFFICULTIES[index - 1], reason: "demote", ...context } : { level: last.difficulty, reason: "stay", ...context };
  }
  const previous = runs[1];
  const promoted = last.score >= PROMOTE_FROM && previous?.difficulty === last.difficulty && previous.score >= PROMOTE_FROM;
  if (promoted) {
    return index < DIFFICULTIES.length - 1 ? { level: DIFFICULTIES[index + 1], reason: "promote", ...context } : { level: last.difficulty, reason: "top", ...context };
  }
  return { level: last.difficulty, reason: "stay", ...context };
}
