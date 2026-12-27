import { clamp } from "../math.js";

// A scripted patient in field coordinates. Given a cue (what the exercise asks for right now),
// it reacts after a short delay and moves there at a limited speed. It sways while standing:
// more with the feet together or on one foot, more when squatting, and much more as it leans
// towards the edge of the field (its limit of stability). Used by the simulation mode, by the
// engaged pose replay and by the tests; the idle cue is a patient who stands still.

export const REST_HANDS = { left: { x: -0.25, y: -0.13 }, right: { x: 0.25, y: -0.13 } };
export const DEFAULT_SHOULDERS = { left: { x: -0.17, y: 0.36 }, right: { x: 0.17, y: 0.36 } };

export const IDLE_CUE = { body: { x: 0, y: 0 }, hands: { left: null, right: null }, squatDepth: 0, footLifted: false, feetTogether: false };

const REACTION_SECONDS = 0.35;
const LAG_SECONDS = 0.2;
const MAX_SPEED = { body: 1, hand: 1.6 };
// Squats follow a minimum-jerk profile at this average speed (share of leg height per second).
const SQUAT_SPEED = 0.25;
const STANCE_SWAY = { normal: 1, feetTogether: 1.5, oneFoot: 1.7 };
const LEAN_SWAY = 0.7;

/** A patient who has stepped aside and keeps moving: the non-engaged case for Controlled stillness. */
export function wanderCue(t) {
  return { ...IDLE_CUE, body: { x: 0.65 + 0.2 * Math.sin(t * 0.9), y: 0.3 * Math.cos(t * 0.7) } };
}

function approach(current, target, factor, maxStep) {
  const dx = (target.x - current.x) * factor;
  const dy = (target.y - current.y) * factor;
  const length = Math.hypot(dx, dy);
  const scale = length > maxStep ? maxStep / length : 1;
  return { x: current.x + dx * scale, y: current.y + dy * scale };
}

/** Natural standing sway: a slow drift plus a faster tremor, about 0.05 field units RMS. */
function standingSway(t) {
  return {
    x: 0.049 * Math.sin(t * 0.37) + 0.028 * Math.sin(t * 0.83 + 1) + 0.011 * Math.sin(t * 4.1),
    y: 0.035 * Math.cos(t * 0.29 + 0.5) + 0.021 * Math.sin(t * 0.71) + 0.008 * Math.cos(t * 3.3),
  };
}

export function createFollower({ reactionSeconds = REACTION_SECONDS } = {}) {
  const pending = [];
  let current = IDLE_CUE;
  let state = { body: { x: 0, y: 0 }, hands: { ...REST_HANDS }, squatDepth: 0, t: null };
  let squat = { from: 0, to: 0, start: 0, duration: 1 };

  const squatAt = (t) => {
    const target = current.squatDepth ?? 0;
    if (Math.abs(target - squat.to) > 1e-6) {
      squat = { from: state.squatDepth, to: target, start: t, duration: Math.max(0.4, Math.abs(target - state.squatDepth) / SQUAT_SPEED) };
    }
    const tau = clamp((t - squat.start) / squat.duration, 0, 1);
    return squat.from + (squat.to - squat.from) * (10 * tau ** 3 - 15 * tau ** 4 + 6 * tau ** 5);
  };

  return {
    step(cue, t) {
      // The patient answers the cue they saw REACTION_SECONDS ago.
      pending.push({ t, cue });
      while (pending.length && pending[0].t <= t - reactionSeconds) current = pending.shift().cue;
      const dt = state.t == null ? 0 : Math.max(0, t - state.t);
      const factor = 1 - Math.exp(-dt / LAG_SECONDS);
      const body = approach(state.body, current.body ?? IDLE_CUE.body, factor, MAX_SPEED.body * dt);
      const hands = {
        left: approach(state.hands.left, current.hands?.left ?? REST_HANDS.left, factor, MAX_SPEED.hand * dt),
        right: approach(state.hands.right, current.hands?.right ?? REST_HANDS.right, factor, MAX_SPEED.hand * dt),
      };
      const squatDepth = squatAt(t);
      state = { body, hands, squatDepth, t };

      const stance = current.footLifted ? "oneFoot" : current.feetTogether ? "feetTogether" : "normal";
      const sway = standingSway(t);
      const lean = Math.min(1, Math.hypot(body.x, body.y));
      const amount = (STANCE_SWAY[stance] * (1 + 2 * squatDepth)) / (1 - LEAN_SWAY * lean);
      return {
        body: { x: clamp(body.x + sway.x * amount, -1, 1), y: clamp(body.y + sway.y * amount, -1, 1) },
        hands: {
          left: { x: hands.left.x + sway.x, y: hands.left.y + sway.y },
          right: { x: hands.right.x + sway.x, y: hands.right.y + sway.y },
        },
        squatDepth: clamp(squatDepth, 0, 1),
        footLifted: Boolean(current.footLifted),
        feetTogether: Boolean(current.feetTogether),
        shoulders: DEFAULT_SHOULDERS,
      };
    },
  };
}
