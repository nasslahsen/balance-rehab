import { mean } from "../math.js";
import { DEFAULT_SHOULDERS } from "./follower.js";
import { createAccuracy, createSway } from "./indicators.js";
import { buildSummary, countable, createRecorder } from "./run.js";

// Exercises made of discrete targets: Weight shift, Reach & touch and Balloon pop.

const SHIFT_DIRECTIONS = [
  { x: -1, y: 0, cue: "leanLeft" },
  { x: 1, y: 0, cue: "leanRight" },
  { x: 0, y: 1, cue: "leanForward" },
  { x: 0, y: -1, cue: "leanBackward" },
];
// Return to this distance of the centre before the next target; after this long it appears anyway.
const CENTRE_RADIUS = 0.16;
const RETURN_LIMIT_SECONDS = 3;
// Pause between a hand target ending and the next one.
const NEXT_TARGET_SECONDS = 0.5;
// Balloons drift up by this much per second.
const BALLOON_RISE = 0.05;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function newUnit(fields) {
  return { ...fields, activeSeconds: 0, trackedSeconds: 0, reachedAt: null };
}

function tally(unit, dt, tracked) {
  unit.activeSeconds += dt;
  if (tracked) unit.trackedSeconds += dt;
}

/** Lean to each target in turn, hold it, then come back to the centre. */
export function createWeightShiftTask({ difficulty, params }) {
  const recorder = createRecorder();
  const accuracy = createAccuracy();
  const reactions = [];
  let hits = 0;
  let misses = 0;
  let index = 0;
  let target = null;
  let returning = null;

  const show = (t) => {
    const direction = SHIFT_DIRECTIONS[index % SHIFT_DIRECTIONS.length];
    index += 1;
    target = newUnit({ point: { x: direction.x * params.distance, y: direction.y * params.distance }, cue: direction.cue, shownAt: t, insideSince: null });
  };

  return {
    cue: () => ({ body: target ? target.point : { x: 0, y: 0 }, hands: { left: null, right: null }, squatDepth: 0, footLifted: false, feetTogether: false }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      if (!target && !returning) show(t);

      if (returning) {
        returning.seconds += dt;
        if ((control && distance(control.body, { x: 0, y: 0 }) <= CENTRE_RADIUS) || returning.seconds >= RETURN_LIMIT_SECONDS) {
          returning = null;
          show(t);
        }
      } else {
        tally(target, dt, Boolean(control));
        if (control) {
          accuracy.add(distance(control.body, target.point), params.distance);
          const inside = distance(control.body, target.point) <= params.radius;
          if (inside) {
            target.insideSince ??= t;
            if (target.reachedAt == null) {
              target.reachedAt = t;
              reactions.push((t - target.shownAt) * 1000);
            }
          } else {
            target.insideSince = null;
          }
          if (inside && t - target.insideSince >= params.hold) {
            hits += 1;
            target = null;
            returning = { seconds: 0 };
          }
        }
        if (target && t - target.shownAt >= params.window) {
          if (countable(target)) misses += 1;
          target = null;
          returning = { seconds: 0 };
        }
      }

      const marker = control?.body ?? null;
      const point = target?.point ?? { x: 0, y: 0 };
      if (marker) recorder.sample(t, { markerX: marker.x, markerY: marker.y, targetX: point.x, targetY: point.y, inTarget: Boolean(target?.insideSince != null) });
      let feedback = "standInView";
      if (control) feedback = returning ? "returnCenter" : target.insideSince != null ? "holdTarget" : target.cue;
      return {
        kind: "targets",
        targets: [
          {
            id: target ? `shift-${index}` : "centre",
            point,
            radius: target ? params.radius : CENTRE_RADIUS,
            hand: null,
            centre: !target,
            progress: target?.insideSince != null ? Math.min(1, (t - target.insideSince) / params.hold) : 0,
          },
        ],
        markers: marker ? [{ point: marker, kind: "body" }] : [],
        feedback,
      };
    },
    progress: () => ({ hits, misses }),
    finish() {
      return buildSummary("weight_shift_trainer", difficulty, recorder, {
        successRate: hits + misses > 0 ? (hits / (hits + misses)) * 100 : null,
        accuracy: accuracy.value,
        reactionMs: mean(reactions),
        hits,
        misses,
      });
    },
  };
}

function handTask({ exerciseId, difficulty, params, random, makeTargets, lifeSeconds, cueFor }) {
  const recorder = createRecorder();
  const sway = createSway();
  const reactions = [];
  let hits = 0;
  let misses = 0;
  let wrongHand = false;
  let active = [];
  let nextAt = 0;
  let count = 0;
  let shoulders = null;

  const handPoint = (control, hand) => control.hands?.[hand] ?? null;

  return {
    cue: () => {
      const hands = { left: null, right: null };
      for (const target of active) {
        const hand = target.hand ?? (target.point.x < 0 ? "left" : "right");
        hands[hand] = target.point;
      }
      return { body: { x: 0, y: 0 }, hands, squatDepth: 0, footLifted: false, feetTogether: false };
    },
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      shoulders ??= control?.shoulders?.left && control?.shoulders?.right ? control.shoulders : null;
      if (!active.length && t >= nextAt) {
        active = makeTargets({ count, shoulders: shoulders ?? DEFAULT_SHOULDERS, random }).map((target) => newUnit({ ...target, shownAt: t }));
        count += active.length;
      }

      wrongHand = false;
      const remaining = [];
      for (const target of active) {
        tally(target, dt, Boolean(control));
        target.point = target.rise ? { x: target.point.x, y: target.point.y + target.rise * dt } : target.point;
        const allowed = target.hand ? [target.hand] : ["left", "right"];
        const touchedBy = control ? ["left", "right"].find((hand) => handPoint(control, hand) && distance(handPoint(control, hand), target.point) <= params.radius) : null;
        if (touchedBy && allowed.includes(touchedBy)) {
          hits += 1;
          reactions.push((t - target.shownAt) * 1000);
          continue;
        }
        if (touchedBy) wrongHand = true;
        if (t - target.shownAt >= lifeSeconds) {
          if (countable(target)) misses += 1;
          continue;
        }
        remaining.push(target);
      }
      if (active.length && !remaining.length) nextAt = t + NEXT_TARGET_SECONDS;
      active = remaining;

      if (control) {
        sway.add(control.body);
        const first = active[0];
        const hand = first ? first.hand ?? (first.point.x < 0 ? "left" : "right") : null;
        const marker = first && handPoint(control, hand) ? handPoint(control, hand) : control.body;
        recorder.sample(t, {
          markerX: marker.x,
          markerY: marker.y,
          targetX: first?.point.x ?? marker.x,
          targetY: first?.point.y ?? marker.y,
          inTarget: false,
        });
      }

      return {
        kind: "targets",
        targets: active.map((target) => ({
          id: target.id,
          point: target.point,
          radius: params.radius,
          hand: target.hand,
          progress: 1 - Math.min(1, (t - target.shownAt) / lifeSeconds),
          countdown: true,
        })),
        markers: control
          ? [
              { point: handPoint(control, "left"), kind: "left" },
              { point: handPoint(control, "right"), kind: "right" },
            ].filter((marker) => marker.point)
          : [],
        feedback: control ? (wrongHand ? "wrongHand" : cueFor(active)) : "standInView",
      };
    },
    progress: () => ({ hits, misses }),
    finish() {
      return buildSummary(exerciseId, difficulty, recorder, {
        successRate: hits + misses > 0 ? (hits / (hits + misses)) * 100 : null,
        reactionMs: mean(reactions),
        stability: sway.value,
        hits,
        misses,
      });
    },
  };
}

function aroundShoulder(shoulder, side, distanceFromShoulder, angle, inward) {
  // side is -1 for the left shoulder, +1 for the right; outward points away from the body.
  const direction = inward ? -side : side;
  return { x: shoulder.x + direction * distanceFromShoulder * Math.cos(angle), y: shoulder.y + distanceFromShoulder * Math.sin(angle) };
}

/**
 * Touch each target before its time runs out. Targets alternate sides; every `crossEvery`-th one
 * sits across the midline and names the hand that must cross to it.
 */
export function createReachTask({ difficulty, params, random }) {
  return handTask({
    exerciseId: "reach_touch",
    difficulty,
    params,
    random,
    lifeSeconds: params.timeout,
    makeTargets: ({ count, shoulders, random: rand }) => {
      const sideName = count % 2 ? "right" : "left";
      const side = sideName === "left" ? -1 : 1;
      const cross = params.crossEvery > 0 && count % params.crossEvery === params.crossEvery - 1;
      const angle = ((10 + rand() * 60) * Math.PI) / 180;
      const point = aroundShoulder(shoulders[sideName], side, params.distance, angle, cross);
      return [{ id: `reach-${count}`, point, hand: cross ? sideName : null }];
    },
    cueFor: (active) => {
      const hand = active[0]?.hand;
      if (!active.length) return "getReady";
      return hand === "left" ? "touchWithLeft" : hand === "right" ? "touchWithRight" : "touchTarget";
    },
  });
}

/** Pop each balloon with the hand of its colour before it bursts on its own. */
export function createBalloonTask({ difficulty, params, random }) {
  return handTask({
    exerciseId: "balloon_pop",
    difficulty,
    params,
    random,
    lifeSeconds: params.lifespan,
    makeTargets: ({ count, shoulders, random: rand }) => {
      const hands = params.together > 1 ? ["left", "right"] : [rand() < 0.5 ? "left" : "right"];
      return hands.map((hand, offset) => {
        const side = hand === "left" ? -1 : 1;
        const angle = ((rand() * 70) * Math.PI) / 180;
        const point = aroundShoulder(shoulders[hand], side, 0.3 + rand() * 0.15, angle, false);
        return { id: `balloon-${count + offset}`, point, hand, rise: BALLOON_RISE };
      });
    },
    cueFor: (active) => {
      if (!active.length) return "getReady";
      if (active.length > 1) return "popBoth";
      return active[0].hand === "left" ? "popWithLeft" : "popWithRight";
    },
  });
}
