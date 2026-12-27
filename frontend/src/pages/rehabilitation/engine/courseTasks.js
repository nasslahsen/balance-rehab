import { createAccuracy, createSmoothness } from "./indicators.js";
import { buildSummary, createRecorder } from "./run.js";

// Exercises where a guide dot moves along a course and gates sit on it: Path following and
// Balance maze. A gate counts when the marker reaches it between GATE_BEFORE seconds before and
// GATE_AFTER seconds after the guide.

const GATE_BEFORE = 0.5;
const GATE_AFTER = 1;
// Gates sit at least this far outside their own radius from the centre, beyond natural sway.
export const GATE_CLEARANCE = 0.15;
const PATH_POINTS = 96;
const PATH_GATES = [1 / 8, 1 / 4, 3 / 8, 5 / 8, 3 / 4, 7 / 8];

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** A figure-eight through the centre: one lap every `lap` seconds. */
export function figureEight(params) {
  const at = (t) => {
    const u = (2 * Math.PI * t) / params.lap;
    return { x: params.width * Math.sin(u), y: params.height * Math.sin(2 * u) };
  };
  const outline = Array.from({ length: PATH_POINTS + 1 }, (_, index) => at((index / PATH_POINTS) * params.lap));
  const gateTimes = (durationSeconds) => {
    const times = [];
    for (let lap = 0; lap * params.lap < durationSeconds; lap += 1) {
      for (const fraction of PATH_GATES) times.push((lap + fraction) * params.lap);
    }
    return times.filter((time) => time < durationSeconds);
  };
  return { at, outline, gateTimes };
}

/**
 * An angular route from the centre: straight segments that alternate between horizontal and
 * vertical, so every corner is a right-angle turn. No corner coordinate is closer to the centre
 * than the corridor plus GATE_CLEARANCE.
 */
export function mazeRoute(params, durationSeconds, random) {
  const inner = Math.max(0.6 * params.amplitude, params.corridor + GATE_CLEARANCE);
  const values = [-params.amplitude, -inner, inner, params.amplitude];
  const pick = (current) => {
    const options = values.filter((value) => Math.abs(value - current) > 1e-6);
    return options[Math.floor(random() * options.length)];
  };
  const waypoints = [{ x: 0, y: 0 }];
  const count = Math.ceil(durationSeconds / params.segment) + 1;
  for (let index = 1; index <= count; index += 1) {
    const last = waypoints.at(-1);
    waypoints.push(index % 2 ? { x: pick(last.x), y: last.y } : { x: last.x, y: pick(last.y) });
  }
  const at = (t) => {
    const position = Math.min(waypoints.length - 1.000001, t / params.segment);
    const index = Math.floor(position);
    const fraction = position - index;
    const [a, b] = [waypoints[index], waypoints[index + 1]];
    return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
  };
  const gateTimes = () => waypoints.slice(1).map((_, index) => (index + 1) * params.segment).filter((time) => time < durationSeconds);
  return { at, outline: waypoints, gateTimes };
}

function courseTask({ exerciseId, difficulty, params, durationSeconds, course }) {
  const recorder = createRecorder();
  const accuracy = createAccuracy();
  const smoothness = createSmoothness();
  const gates = course.gateTimes(durationSeconds).map((time) => ({ time, point: course.at(time), state: "pending", trackedSeconds: 0 }));
  let hits = 0;
  let misses = 0;

  return {
    cue: (t) => ({ body: course.at(t), hands: { left: null, right: null }, squatDepth: 0, footLifted: false, feetTogether: false }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      const guide = course.at(t);
      for (const gate of gates) {
        if (gate.state !== "pending" || t < gate.time - GATE_BEFORE) continue;
        if (control) gate.trackedSeconds += dt;
        if (control && distance(control.body, gate.point) <= params.corridor) {
          gate.state = "passed";
          hits += 1;
        } else if (t > gate.time + GATE_AFTER) {
          // Gates that went by while the patient was out of view are not scored either way.
          gate.state = gate.trackedSeconds >= (GATE_BEFORE + GATE_AFTER) / 2 ? "missed" : "skipped";
          if (gate.state === "missed") misses += 1;
        }
      }
      if (control) {
        accuracy.add(distance(control.body, guide), Math.hypot(guide.x, guide.y));
        smoothness.add(control.body, t);
        recorder.sample(t, {
          markerX: control.body.x,
          markerY: control.body.y,
          targetX: guide.x,
          targetY: guide.y,
          inTarget: distance(control.body, guide) <= params.corridor,
        });
      } else {
        smoothness.add(null, t);
      }
      return {
        kind: "course",
        outline: course.outline,
        closed: exerciseId === "path_following",
        guide,
        corridor: params.corridor,
        gates: gates.filter((gate) => gate.time - t < 6 && gate.time - t > -1.5).map((gate) => ({ id: gate.time, point: gate.point, state: gate.state })),
        markers: control ? [{ point: control.body, kind: "body" }] : [],
        feedback: control ? "followGuide" : "standInView",
      };
    },
    progress: () => ({ hits, misses }),
    finish() {
      return buildSummary(exerciseId, difficulty, recorder, {
        successRate: hits + misses > 0 ? (hits / (hits + misses)) * 100 : null,
        accuracy: accuracy.value,
        smoothness: smoothness.value,
        hits,
        misses,
      });
    },
  };
}

export function createPathTask({ difficulty, params, durationSeconds }) {
  return courseTask({ exerciseId: "path_following", difficulty, params, durationSeconds, course: figureEight(params) });
}

export function createMazeTask({ difficulty, params, durationSeconds, random }) {
  return courseTask({ exerciseId: "balance_maze", difficulty, params, durationSeconds, course: mazeRoute(params, durationSeconds, random) });
}
