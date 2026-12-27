import { createMazeTask, createPathTask } from "./courseTasks.js";
import { createSingleLegTask, createStillnessTask } from "./holdTasks.js";
import { levelParams } from "./levels.js";
import { createObstacleTask } from "./obstacleTask.js";
import { createSquatTask } from "./squatTask.js";
import { createBalloonTask, createReachTask, createWeightShiftTask } from "./targetTasks.js";

export { indicatorsFor, reactionLimitMs } from "./run.js";
export { levelParams } from "./levels.js";

const FACTORIES = {
  stability_challenge: createStillnessTask,
  weight_shift_trainer: createWeightShiftTask,
  path_following: createPathTask,
  balance_maze: createMazeTask,
  reach_touch: createReachTask,
  balloon_pop: createBalloonTask,
  squat_trainer: createSquatTask,
  single_leg_balance: createSingleLegTask,
  obstacle_avoidance: createObstacleTask,
};

/**
 * One run of an exercise. `step(control, t)` advances it to `t` seconds with the latest control
 * (null when the patient is not tracked) and returns what to draw; `cue(t)` is what the exercise
 * asks for at `t`; `finish()` returns the indicators.
 */
export function createTask({ exerciseId, difficulty, durationSeconds, random = Math.random }) {
  const factory = FACTORIES[exerciseId] ?? FACTORIES.stability_challenge;
  return factory({ difficulty, params: levelParams(exerciseId, difficulty), durationSeconds, random });
}

/** Locale key and values of the sentence that tells the patient what this level asks. */
export function goalFor(exerciseId, difficulty) {
  const p = levelParams(exerciseId, difficulty);
  const percent = (value) => Math.round(value * 100);
  switch (exerciseId) {
    case "stability_challenge":
      return { key: p.feetTogether ? "stillnessFeetTogether" : "stillness", values: {} };
    case "weight_shift_trainer":
      return { key: "weightShift", values: { hold: p.hold, window: p.window } };
    case "path_following":
      return { key: "path", values: { lap: p.lap } };
    case "balance_maze":
      return { key: "maze", values: { segment: p.segment } };
    case "reach_touch":
      return { key: p.crossEvery ? "reachCross" : "reach", values: { timeout: p.timeout, every: p.crossEvery } };
    case "balloon_pop":
      return { key: p.together > 1 ? "balloonTwo" : "balloon", values: { lifespan: p.lifespan } };
    case "squat_trainer":
      return { key: p.bottomHold ? "squatHold" : "squat", values: { depth: percent(p.depth), period: p.period, hold: p.bottomHold } };
    case "single_leg_balance":
      return { key: "singleLeg", values: { hold: p.minHold } };
    case "obstacle_avoidance":
      return { key: p.speedUp < 1 ? "obstacleFaster" : "obstacle", values: { interval: p.interval, gap: percent(p.gap) } };
    default:
      return { key: "stillness", values: {} };
  }
}
