import { createSmoothness, createSway } from "./indicators.js";
import { buildSummary, countable, createRecorder } from "./run.js";

// Squat training: one repetition is cued every `period` seconds. A repetition is valid when the
// hips drop to the depth line (and stay there `bottomHold` seconds) and the patient then stands
// back up before the next cue. Stability only reads sideways drift: going down is the task.

// Share of the cycle spent going down; the rest is the hold and the way back up.
const DOWN_SHARE = 0.35;
// Back to standing means the hip drop is under this share of the target depth.
const STANDING_SHARE = 0.4;
// The cue aims a little below the line, as a patient would.
const CUE_OVERSHOOT = 1.15;

export function createSquatTask({ difficulty, params }) {
  const recorder = createRecorder();
  const sway = createSway({ axis: "x" });
  const smoothness = createSmoothness();
  let hits = 0;
  let misses = 0;
  let rep = null;

  const phaseAt = (t) => {
    const inCycle = t - Math.floor(t / params.period) * params.period;
    const down = params.period * DOWN_SHARE;
    if (inCycle < down) return "down";
    if (inCycle < down + params.bottomHold) return "hold";
    return "up";
  };

  const closeRep = () => {
    if (!rep) return;
    if (!rep.stoodUp && countable(rep)) misses += 1;
    rep = null;
  };

  return {
    cue: (t) => ({
      body: { x: 0, y: 0 },
      hands: { left: null, right: null },
      squatDepth: phaseAt(t) === "up" ? 0 : params.depth * CUE_OVERSHOOT,
      footLifted: false,
      feetTogether: false,
    }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      const cycle = Math.floor(t / params.period);
      if (rep && rep.cycle !== cycle) closeRep();
      rep ??= { cycle, activeSeconds: 0, trackedSeconds: 0, deepSince: null, reachedAt: null, stoodUp: false };
      rep.activeSeconds += dt;

      const depth = control?.squatDepth ?? null;
      if (control) {
        rep.trackedSeconds += dt;
        if (depth >= params.depth) {
          rep.deepSince ??= t;
          if (rep.reachedAt == null && t - rep.deepSince >= params.bottomHold) rep.reachedAt = t;
        } else {
          rep.deepSince = null;
          if (rep.reachedAt != null && !rep.stoodUp && depth < params.depth * STANDING_SHARE) {
            rep.stoodUp = true;
            hits += 1;
          }
        }
        sway.add(control.body);
        smoothness.add({ x: 0, y: depth }, t);
        recorder.sample(t, { markerX: control.body.x, markerY: -depth, targetX: 0, targetY: -params.depth, inTarget: depth >= params.depth });
      } else {
        smoothness.add(null, t);
      }

      const phase = phaseAt(t);
      let feedback = "standInView";
      if (control) {
        if (rep.reachedAt != null && !rep.stoodUp) feedback = "standUp";
        else if (rep.deepSince != null) feedback = "holdBottom";
        else feedback = phase === "up" ? "standUp" : "squatDown";
      }
      return {
        kind: "squat",
        depth,
        targetDepth: params.depth,
        phase,
        period: params.period,
        bottomHold: params.bottomHold,
        cycleProgress: (t - cycle * params.period) / params.period,
        repDone: Boolean(rep.reachedAt != null && rep.stoodUp),
        holdProgress: rep.deepSince != null && params.bottomHold > 0 ? Math.min(1, (t - rep.deepSince) / params.bottomHold) : null,
        markers: control ? [{ point: control.body, kind: "body" }] : [],
        feedback,
      };
    },
    progress: () => ({ hits, misses }),
    finish() {
      // The repetition under way when the run ends counts only if it is already complete.
      rep = null;
      return buildSummary("squat_trainer", difficulty, recorder, {
        successRate: hits + misses > 0 ? (hits / (hits + misses)) * 100 : null,
        stability: sway.value,
        smoothness: smoothness.value,
        hits,
        misses,
      });
    },
  };
}
