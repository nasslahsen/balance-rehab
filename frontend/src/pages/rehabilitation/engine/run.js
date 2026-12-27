import { round1, round2 } from "../math.js";
import { reactionScore, scoreFrom } from "./indicators.js";
import { levelParams } from "./levels.js";

// Bookkeeping shared by every exercise task, and the indicators each exercise reports.

const SAMPLE_SECONDS = 0.1;

/**
 * `unit` names what Success counts (a locale key); `quality` lists the indicators averaged into
 * Quality; `counts` is true when Success is made of discrete targets (hits and misses), false
 * when it is time held; `exits` reports zone exits.
 */
export const INDICATORS = {
  stability_challenge: { unit: "insideTime", quality: ["stability"], counts: false, exits: true },
  weight_shift_trainer: { unit: "targetsHeld", quality: ["accuracy", "reaction"], counts: true },
  path_following: { unit: "gatesPassed", quality: ["accuracy", "smoothness"], counts: true },
  balance_maze: { unit: "turnsPassed", quality: ["accuracy", "smoothness"], counts: true },
  reach_touch: { unit: "targetsTouched", quality: ["reaction", "stability"], counts: true },
  balloon_pop: { unit: "balloonsPopped", quality: ["reaction", "stability"], counts: true },
  squat_trainer: { unit: "squatsToDepth", quality: ["stability", "smoothness"], counts: true },
  single_leg_balance: { unit: "oneFootTime", quality: ["stability"], counts: false, exits: true },
  obstacle_avoidance: { unit: "wallsPassed", quality: ["reaction"], counts: true },
};

export function indicatorsFor(exerciseId) {
  return INDICATORS[exerciseId] ?? INDICATORS.stability_challenge;
}

/** Time limit a reaction is scored against, in ms. */
export function reactionLimitMs(exerciseId, difficulty) {
  const params = levelParams(exerciseId, difficulty);
  const seconds = { weight_shift_trainer: params.window, reach_touch: params.timeout, balloon_pop: params.lifespan, obstacle_avoidance: params.fall }[exerciseId];
  return seconds ? seconds * 1000 : null;
}

/** Elapsed and tracked time, and the samples kept for the trajectory chart. */
export function createRecorder() {
  let last = null;
  let lastSampleAt = -Infinity;
  let trackedSeconds = 0;
  const samples = [];
  return {
    advance(t, tracked) {
      const dt = last == null ? 0 : Math.max(0, t - last);
      last = t;
      if (tracked) trackedSeconds += dt;
      return dt;
    },
    sample(t, fields) {
      if (t - lastSampleAt < SAMPLE_SECONDS - 1e-6) return;
      lastSampleAt = t;
      const rounded = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, typeof value === "number" ? round2(value) : value]));
      samples.push({ t: round2(t), ...rounded });
    },
    get trackedSeconds() {
      return trackedSeconds;
    },
    samples,
  };
}

/**
 * The run result in the shape of a rehabilitation session. `values` holds every indicator the
 * task computed; only the ones the exercise reports are kept.
 */
export function buildSummary(exerciseId, difficulty, recorder, values) {
  const spec = indicatorsFor(exerciseId);
  const reaction = spec.quality.includes("reaction") ? values.reactionMs : null;
  const quality = {
    accuracy: spec.quality.includes("accuracy") ? values.accuracy : null,
    stability: spec.quality.includes("stability") ? values.stability : null,
    smoothness: spec.quality.includes("smoothness") ? values.smoothness : null,
  };
  const reactionPart = reaction == null ? null : reactionScore(reaction, reactionLimitMs(exerciseId, difficulty));
  const qualities = spec.quality.map((name) => (name === "reaction" ? reactionPart : quality[name]));
  const measured = values.successRate != null && recorder.trackedSeconds > 0;
  return {
    score: measured ? scoreFrom(values.successRate, qualities) : null,
    successRate: measured ? round1(values.successRate) : null,
    accuracy: measured ? round1(quality.accuracy) : null,
    stability: measured ? round1(quality.stability) : null,
    smoothness: measured ? round1(quality.smoothness) : null,
    reactionTimeMs: measured && reaction != null ? Math.round(reaction) : null,
    exits: measured && spec.exits ? values.exits ?? 0 : null,
    targetsHit: measured && spec.counts ? values.hits : null,
    targetsMissed: measured && spec.counts ? values.misses : null,
    heldSeconds: spec.counts ? null : round1(values.heldSeconds ?? 0),
    samples: recorder.samples,
    trackedSeconds: round1(recorder.trackedSeconds),
  };
}

/** Seeded random numbers, so a run's layout can be replayed in tests. */
export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A discrete task unit (target, gate, rep, wall) counts only if the patient was tracked for at least half of it. */
export function countable(unit) {
  return unit.trackedSeconds >= unit.activeSeconds / 2;
}
