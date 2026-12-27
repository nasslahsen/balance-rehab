import { gameLabel } from "../../i18n/clinicalValues.js";
import { formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { goalFor, indicatorsFor, levelParams } from "./engine/index.js";

const MISSING = "–";

export function exerciseText(t, exerciseId) {
  return { title: gameLabel(t, exerciseId), ...t.rehabExercises.exercises[exerciseId] };
}

function withUnit(template, value, digits = 0) {
  return value == null ? MISSING : interpolate(template, { value: formatNumber(value, digits) });
}

export const formatPercent = (copy, value) => withUnit(copy.units.percent, value);
export const formatSeconds = (copy, value) => withUnit(copy.units.seconds, value);
export const formatMilliseconds = (copy, value) => withUnit(copy.units.milliseconds, value);

export function formatDuration(copy, seconds) {
  return seconds >= 120 && seconds % 60 === 0 ? withUnit(copy.units.minutes, seconds / 60) : formatSeconds(copy, seconds);
}

export function formatElapsed(copy, elapsed, total) {
  return interpolate(copy.training.elapsedOfTotal, { elapsed: formatNumber(Math.floor(elapsed), 0), total: formatNumber(total, 0) });
}

function formatValues(values) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === "number" ? formatNumber(value, Number.isInteger(value) ? 0 : 1) : value]));
}

/** The sentence telling the patient what this exercise asks at this level. */
export function goalText(copy, exerciseId, difficulty) {
  const goal = goalFor(exerciseId, difficulty);
  return interpolate(copy.goals[goal.key], formatValues(goal.values));
}

/** One sentence on what the run achieved, from its Success counts or held time. */
export function successSentence(copy, result) {
  const spec = indicatorsFor(result.gameType);
  const template = copy.review.successSentence[spec.unit];
  if (spec.counts) {
    if (result.targetsHit == null) return null;
    return interpolate(template, formatValues({ hits: result.targetsHit, total: result.targetsHit + result.targetsMissed }));
  }
  if (result.heldSeconds == null) return null;
  return interpolate(
    template,
    formatValues({
      held: Math.round(result.heldSeconds),
      tracked: Math.round(result.trackedSeconds ?? result.durationSeconds),
      minHold: levelParams(result.gameType, result.difficulty).minHold ?? 0,
    }),
  );
}

/** Live count of what the run achieved: done and missed, or seconds held. */
export function liveCountText(copy, exerciseId, progress) {
  if (indicatorsFor(exerciseId).counts) {
    return [interpolate(copy.training.liveDone, { hits: formatNumber(progress.hits ?? 0, 0) }), interpolate(copy.training.liveMissed, { misses: formatNumber(progress.misses ?? 0, 0) })];
  }
  return [interpolate(copy.training.liveHeld, { held: formatNumber(Math.floor(progress.heldSeconds ?? 0), 0) })];
}
