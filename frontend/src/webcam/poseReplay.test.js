import { describe, expect, it } from "vitest";

import { calibrate, controlFromLandmarks } from "../pages/rehabilitation/engine/control.js";
import { wanderCue } from "../pages/rehabilitation/engine/follower.js";
import { createTask } from "../pages/rehabilitation/engine/index.js";
import { seededRandom } from "../pages/rehabilitation/engine/run.js";
import { EXERCISE_IDS } from "../pages/rehabilitation/exerciseCatalog.js";
import { createReplayLandmarker, setReplayCue } from "./poseReplay.js";

const FRAME_MS = 16;
const TICK_MS = 96;
const COUNTDOWN_MS = 3000;

/**
 * The whole browser chain without a browser: the replay draws landmarks every frame, the arena
 * ticks every ~100 ms, publishes the task's cue and reads the landmarks back as control.
 */
function playThroughLandmarks(exerciseId, mode, durationSeconds = 30) {
  const task = createTask({ exerciseId, difficulty: "intro", durationSeconds, random: seededRandom(11) });
  const landmarker = createReplayLandmarker(mode === "idle" ? "idle" : "engaged");
  setReplayCue(null);
  let calibration = null;
  for (let ms = 0; ms <= COUNTDOWN_MS + durationSeconds * 1000; ms += FRAME_MS) {
    const pose = landmarker.detectForVideo(null, ms).poseLandmarks[0];
    if (ms < COUNTDOWN_MS || (ms - COUNTDOWN_MS) % TICK_MS >= FRAME_MS) continue;
    const t = (ms - COUNTDOWN_MS) / 1000;
    setReplayCue(mode === "wander" ? wanderCue(t) : task.cue(t));
    calibration ??= calibrate(pose);
    task.step(controlFromLandmarks(pose, calibration), t);
  }
  setReplayCue(null);
  return task.finish();
}

describe("pose replay", () => {
  it.each(EXERCISE_IDS)("%s: the engaged replay scores high and the idle one near 0, through the landmarks", (exerciseId) => {
    expect(playThroughLandmarks(exerciseId, "engaged").score).toBeGreaterThanOrEqual(75);
    expect(playThroughLandmarks(exerciseId, exerciseId === "stability_challenge" ? "wander" : "idle").score).toBeLessThanOrEqual(5);
  });
});
