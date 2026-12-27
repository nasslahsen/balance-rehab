import { describe, expect, it } from "vitest";

import { landmarksForControl } from "../../../webcam/poseReplay.js";
import { EXERCISE_IDS } from "../exerciseCatalog.js";
import { calibrate, controlFromLandmarks } from "./control.js";
import { IDLE_CUE, REST_HANDS, createFollower, wanderCue } from "./follower.js";
import { createTask, goalFor } from "./index.js";
import { GATE_CLEARANCE, figureEight, mazeRoute } from "./courseTasks.js";
import { createSmoothness, reactionScore, scoreFrom } from "./indicators.js";
import { LEVELS } from "./levels.js";
import { AVATAR_RADIUS, createObstacleTask } from "./obstacleTask.js";
import { INDICATORS, seededRandom } from "./run.js";

const TICK = 0.1;

/** Plays a whole run with the scripted patient: "engaged" follows the task, "idle" stands still. */
function play(exerciseId, difficulty, script, durationSeconds = 30, seed = 7) {
  const task = createTask({ exerciseId, difficulty, durationSeconds, random: seededRandom(seed) });
  const follower = createFollower();
  for (let step = 0; step * TICK <= durationSeconds; step += 1) {
    const t = step * TICK;
    const cue = script === "engaged" ? task.cue(t) : script === "wander" ? wanderCue(t) : IDLE_CUE;
    task.step(follower.step(cue, t), t);
  }
  return task.finish();
}

// Doing nothing in Controlled stillness is the task itself; its non-engaged case is a patient
// who has stepped aside and keeps moving.
const notEngaged = (exerciseId) => (exerciseId === "stability_challenge" ? "wander" : "idle");

describe("exercise scoring", () => {
  it.each(EXERCISE_IDS)("%s: an engaged run scores high and a non-engaged run near 0", (exerciseId) => {
    const engaged = play(exerciseId, "intro", "engaged");
    const idle = play(exerciseId, "intro", notEngaged(exerciseId));
    expect(engaged.score).toBeGreaterThanOrEqual(75);
    expect(engaged.successRate).toBeGreaterThanOrEqual(90);
    expect(idle.score).toBeLessThanOrEqual(5);
  });

  it.each(EXERCISE_IDS)("%s: the advanced level costs the same engaged patient points", (exerciseId) => {
    expect(play(exerciseId, "advanced", "engaged").score).toBeLessThan(play(exerciseId, "intro", "engaged").score);
  });

  it.each(EXERCISE_IDS)("%s: reports only its own indicators", (exerciseId) => {
    const result = play(exerciseId, "intro", "engaged");
    const spec = INDICATORS[exerciseId];
    expect(result.accuracy != null).toBe(spec.quality.includes("accuracy"));
    expect(result.stability != null).toBe(spec.quality.includes("stability"));
    expect(result.smoothness != null).toBe(spec.quality.includes("smoothness"));
    expect(result.reactionTimeMs != null).toBe(spec.quality.includes("reaction"));
    expect(result.targetsHit != null).toBe(spec.counts);
    expect(result.exits != null).toBe(Boolean(spec.exits));
  });

  it("success sets the score and quality takes away at most 40 %", () => {
    expect(scoreFrom(0, [100, 100])).toBe(0);
    expect(scoreFrom(100, [0])).toBe(60);
    expect(scoreFrom(100, [100, 100])).toBe(100);
    expect(scoreFrom(50, [50])).toBe(40);
    expect(scoreFrom(80, [null, 100])).toBe(80);
    expect(scoreFrom(null, [100])).toBeNull();
  });

  it("scores reaction 100 up to 0.4 s and 0 at the time limit", () => {
    expect(reactionScore(300, 4000)).toBe(100);
    expect(reactionScore(2200, 4000)).toBe(50);
    expect(reactionScore(4000, 4000)).toBe(0);
  });

  it("measures smoothness only while moving, and only after 3 s of movement", () => {
    const smooth = createSmoothness();
    for (let step = 0; step <= 50; step += 1) smooth.add({ x: step * 0.03, y: 0 }, step * TICK);
    expect(smooth.value).toBeCloseTo(100, 0);
    const still = createSmoothness();
    for (let step = 0; step <= 50; step += 1) still.add({ x: 0, y: 0 }, step * TICK);
    expect(still.value).toBeNull();
  });

  it("does not count targets that passed while the patient was out of view", () => {
    const task = createTask({ exerciseId: "weight_shift_trainer", difficulty: "intro", durationSeconds: 30 });
    for (let step = 0; step * TICK <= 30; step += 1) task.step(null, step * TICK);
    const result = task.finish();
    expect(result.targetsMissed ?? 0).toBe(0);
    expect(result.score).toBeNull();
  });
});

describe("difficulty levels", () => {
  // For each setting, whether a higher number makes the task harder.
  const HARDER_WHEN_HIGHER = {
    radius: false,
    distance: true,
    hold: true,
    window: false,
    corridor: false,
    width: true,
    height: true,
    lap: false,
    amplitude: true,
    segment: false,
    timeout: false,
    lifespan: false,
    together: true,
    depth: true,
    period: false,
    bottomHold: true,
    minHold: true,
    gap: false,
    interval: false,
    fall: false,
    speedUp: false,
  };

  it.each(EXERCISE_IDS)("%s: each level asks more than the one below", (exerciseId) => {
    const [intro, standard, advanced] = ["intro", "standard", "advanced"].map((level) => LEVELS[exerciseId][level]);
    const harder = (a, b) =>
      Object.keys(a).some((key) => key in HARDER_WHEN_HIGHER && a[key] !== b[key] && (HARDER_WHEN_HIGHER[key] ? b[key] > a[key] : b[key] < a[key]));
    const neverEasier = (a, b) =>
      Object.keys(a).every((key) => !(key in HARDER_WHEN_HIGHER) || a[key] === b[key] || (HARDER_WHEN_HIGHER[key] ? b[key] > a[key] : b[key] < a[key]));
    expect(harder(intro, standard) || intro.feetTogether !== standard.feetTogether || intro.crossEvery !== standard.crossEvery).toBe(true);
    expect(harder(standard, advanced) || standard.crossEvery !== advanced.crossEvery).toBe(true);
    expect(neverEasier(intro, standard) && neverEasier(standard, advanced)).toBe(true);
  });

  it("states each level's task in the goal sentence values", () => {
    expect(goalFor("weight_shift_trainer", "standard")).toEqual({ key: "weightShift", values: { hold: 1.5, window: 5 } });
    expect(goalFor("stability_challenge", "intro").key).toBe("stillness");
    expect(goalFor("stability_challenge", "advanced").key).toBe("stillnessFeetTogether");
    expect(goalFor("squat_trainer", "advanced")).toEqual({ key: "squatHold", values: { depth: 35, period: 5, hold: 1 } });
  });
});

describe("course gates", () => {
  const LEVEL_NAMES = ["intro", "standard", "advanced"];

  it.each(LEVEL_NAMES)("%s: every maze turn is out of reach of a body swaying at the centre", (difficulty) => {
    const params = LEVELS.balance_maze[difficulty];
    for (let seed = 1; seed <= 20; seed += 1) {
      const turns = mazeRoute(params, 120, seededRandom(seed)).outline.slice(1);
      for (const turn of turns) expect(Math.hypot(turn.x, turn.y)).toBeGreaterThanOrEqual(params.corridor + GATE_CLEARANCE - 1e-9);
    }
  });

  it.each(LEVEL_NAMES)("%s: every figure-eight gate is out of reach of a body swaying at the centre", (difficulty) => {
    const params = LEVELS.path_following[difficulty];
    const course = figureEight(params);
    for (const time of course.gateTimes(params.lap)) expect(Math.hypot(course.at(time).x, course.at(time).y)).toBeGreaterThanOrEqual(params.corridor + GATE_CLEARANCE);
  });
});

describe("obstacle walls", () => {
  function walls(difficulty, seconds = 60, seed = 3) {
    const task = createObstacleTask({ difficulty, params: LEVELS.obstacle_avoidance[difficulty], random: seededRandom(seed) });
    const seen = new Map();
    for (let step = 0; step * TICK <= seconds; step += 1) {
      for (const wall of task.step(null, step * TICK).walls) seen.set(wall.id, wall);
    }
    return [...seen.values()];
  }

  it.each(["intro", "standard", "advanced"])("%s: no gap lets an avatar at the centre through", (difficulty) => {
    for (const wall of walls(difficulty)) {
      expect(Math.abs(wall.gapCentre) - wall.gapWidth / 2).toBeGreaterThan(AVATAR_RADIUS + 0.1);
      expect(Math.abs(wall.gapCentre) + wall.gapWidth / 2).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("alternates the gap between the left and right sides", () => {
    const sides = walls("standard").map((wall) => Math.sign(wall.gapCentre));
    expect(sides.length).toBeGreaterThan(10);
    sides.slice(1).forEach((side, index) => expect(side).toBe(-sides[index]));
  });

  it("counts a wall as passed only when the whole avatar fits through the gap", () => {
    const params = { gap: 0.4, interval: 100, fall: 1, speedUp: 1 };
    const run = (offset) => {
      const task = createObstacleTask({ difficulty: "intro", params, random: () => 0.99 });
      let gapEdge = null;
      for (let step = 0; step * TICK <= 2.5; step += 1) {
        const t = step * TICK;
        const wall = task.step(gapEdge == null ? { body: { x: 0, y: 0 } } : { body: { x: gapEdge + offset, y: 0 } }, t).walls[0];
        if (wall) gapEdge = wall.gapCentre - Math.sign(wall.gapCentre) * (wall.gapWidth / 2);
      }
      return task.progress();
    };
    // Gaps start on the right (random 0.99 picks +1); the inner edge is the gap's left edge.
    expect(run(AVATAR_RADIUS + 0.01)).toMatchObject({ hits: 1, misses: 0 });
    expect(run(AVATAR_RADIUS / 2)).toMatchObject({ hits: 0, misses: 1 });
  });
});

describe("pose control", () => {
  const rest = { body: { x: 0, y: 0 }, hands: REST_HANDS, squatDepth: 0, footLifted: false, feetTogether: false };
  const calibration = calibrate(landmarksForControl(rest));

  it("reads back the body, hands, stance and lifted foot the replay draws", () => {
    const pose = landmarksForControl({ ...rest, body: { x: 0.4, y: -0.3 }, hands: { left: { x: -0.6, y: 0.5 }, right: REST_HANDS.right }, footLifted: true });
    const control = controlFromLandmarks(pose, calibration);
    expect(control.body.x).toBeCloseTo(0.4, 2);
    expect(control.body.y).toBeCloseTo(-0.3, 2);
    expect(control.hands.left.x).toBeCloseTo(-0.6, 2);
    expect(control.hands.left.y).toBeCloseTo(0.5, 2);
    expect(control.footLifted).toBe(true);
    expect(control.feetTogether).toBe(false);
    expect(controlFromLandmarks(landmarksForControl({ ...rest, feetTogether: true }), calibration).feetTogether).toBe(true);
  });

  it("registers squat depth from a front view, where the knee angle barely changes", () => {
    const control = controlFromLandmarks(landmarksForControl({ ...rest, squatDepth: 0.3 }), calibration);
    expect(control.squatDepth).toBeCloseTo(0.3, 2);
    expect(controlFromLandmarks(landmarksForControl(rest), calibration).squatDepth).toBeCloseTo(0, 2);
  });

  it("falls back to the knee angle for a side view", () => {
    const pose = landmarksForControl(rest).map((point) => ({ ...point }));
    // Knees pushed forward (sideways in the image) bend the hip-knee-ankle angle to about 100 degrees.
    for (const [knee, hip] of [[25, 23], [26, 24]]) pose[knee] = { ...pose[knee], x: pose[hip].x + 0.16 };
    expect(controlFromLandmarks(pose, calibration).squatDepth).toBeGreaterThan(0.3);
  });

  it("is untracked without a visible trunk", () => {
    const pose = landmarksForControl(rest).map((point, index) => (index === 23 ? { ...point, visibility: 0.1 } : point));
    expect(controlFromLandmarks(pose, calibration)).toBeNull();
  });
});
