import { createSway } from "./indicators.js";
import { buildSummary, createRecorder } from "./run.js";

// Exercises scored on time held: Controlled stillness and Single-leg balance.

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function directionCue(offset) {
  if (Math.abs(offset.x) >= Math.abs(offset.y)) return offset.x > 0 ? "shiftLeft" : "shiftRight";
  return offset.y > 0 ? "shiftBackward" : "shiftForward";
}

/** Keep the body centre inside a circle, in the required stance, for the whole run. */
export function createStillnessTask({ difficulty, params }) {
  const recorder = createRecorder();
  const sway = createSway();
  const centre = { x: 0, y: 0 };
  let insideSeconds = 0;
  let exits = 0;
  let wasInside = false;

  return {
    cue: () => ({ body: centre, hands: { left: null, right: null }, squatDepth: 0, footLifted: false, feetTogether: params.feetTogether }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      if (!control) return { kind: "zone", centre, radius: params.radius, marker: null, inside: false, feedback: "standInView" };
      const stanceOk = !params.feetTogether || control.feetTogether;
      const inside = stanceOk && distance(control.body, centre) <= params.radius;
      if (inside) insideSeconds += dt;
      if (wasInside && !inside) exits += 1;
      wasInside = inside;
      sway.add(control.body);
      recorder.sample(t, { markerX: control.body.x, markerY: control.body.y, targetX: 0, targetY: 0, inTarget: inside });
      let feedback = "holdSteady";
      if (!stanceOk) feedback = "feetTogether";
      else if (!inside) feedback = directionCue(control.body);
      return { kind: "zone", centre, radius: params.radius, marker: control.body, inside, feedback };
    },
    progress: () => ({ heldSeconds: insideSeconds, trackedSeconds: recorder.trackedSeconds, exits }),
    finish() {
      const tracked = recorder.trackedSeconds;
      return {
        ...buildSummary("stability_challenge", difficulty, recorder, {
          successRate: tracked > 0 ? (insideSeconds / tracked) * 100 : null,
          stability: sway.value,
          exits,
          heldSeconds: insideSeconds,
        }),
        zoneRadius: params.radius,
      };
    },
  };
}

/**
 * Lift one foot and stay steady over the standing leg. A hold starts when a foot lifts, centred
 * on the body position at that moment, and ends when the foot comes down or the body leaves the
 * zone. Only holds lasting at least `minHold` seconds count.
 */
export function createSingleLegTask({ difficulty, params }) {
  const recorder = createRecorder();
  const sway = createSway();
  let hold = null;
  let countedSeconds = 0;
  let exits = 0;

  const closeHold = () => {
    if (!hold) return;
    if (hold.seconds >= params.minHold) countedSeconds += hold.seconds;
    hold = null;
  };

  return {
    cue: () => ({ body: { x: 0, y: 0 }, hands: { left: null, right: null }, squatDepth: 0, footLifted: true, feetTogether: false }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      if (!control) {
        closeHold();
        return { kind: "zone", centre: { x: 0, y: 0 }, radius: params.radius, marker: null, inside: false, holdProgress: 0, feedback: "standInView" };
      }
      if (hold) {
        const inside = control.footLifted && distance(control.body, hold.centre) <= params.radius;
        if (inside) {
          hold.seconds += dt;
          sway.add({ x: control.body.x - hold.centre.x, y: control.body.y - hold.centre.y });
        } else {
          exits += 1;
          closeHold();
        }
      }
      if (!hold && control.footLifted) hold = { centre: { ...control.body }, seconds: 0 };

      const centre = hold?.centre ?? { x: 0, y: 0 };
      const inside = Boolean(hold);
      recorder.sample(t, { markerX: control.body.x, markerY: control.body.y, targetX: centre.x, targetY: centre.y, inTarget: inside });
      let feedback = "liftOneFoot";
      if (hold) feedback = distance(control.body, centre) > params.radius * 0.7 ? "singleLegCenter" : "singleLegHold";
      return {
        kind: "zone",
        centre,
        radius: params.radius,
        marker: control.body,
        inside,
        holdProgress: hold ? Math.min(1, hold.seconds / params.minHold) : 0,
        feedback,
      };
    },
    progress: () => ({
      heldSeconds: countedSeconds + (hold && hold.seconds >= params.minHold ? hold.seconds : 0),
      trackedSeconds: recorder.trackedSeconds,
      exits,
    }),
    finish() {
      closeHold();
      const tracked = recorder.trackedSeconds;
      return {
        ...buildSummary("single_leg_balance", difficulty, recorder, {
          successRate: tracked > 0 ? Math.min(100, (countedSeconds / tracked) * 100) : null,
          stability: sway.value,
          exits,
          heldSeconds: countedSeconds,
        }),
        zoneRadius: params.radius,
      };
    },
  };
}
