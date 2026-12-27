import { clamp, mean } from "../math.js";

// The indicators shared by all exercises. Each has one meaning everywhere (see the review's
// "How this score is computed" panel); an exercise only reports the ones it trains.

// Success sets the score; the quality of execution can take away up to 40 % of it.
const SUCCESS_SHARE = 0.6;
const QUALITY_SHARE = 0.4;
// Stability is 0 when the body centre drifts this far (RMS), a quarter of the way to the edge.
const STABILITY_LIMIT = 0.25;
// Reaction scores 100 at or below this time, about a visual reaction plus the start of a movement.
const REACTION_CEILING_MS = 400;
// Smoothness needs this much movement, and only counts samples moving faster than MOVING_SPEED.
const MIN_MOVING_SECONDS = 3;
const MOVING_SPEED = 0.05;
const SPEED_GAP_SECONDS = 0.35;

export function scoreFrom(successRate, qualities) {
  if (successRate == null) return null;
  const quality = mean(qualities) ?? 0;
  return Math.round(clamp(successRate * (SUCCESS_SHARE + (QUALITY_SHARE * quality) / 100), 0, 100));
}

export function reactionScore(reactionMs, limitMs) {
  if (reactionMs == null) return null;
  return clamp(100 * (1 - (reactionMs - REACTION_CEILING_MS) / Math.max(1, limitMs - REACTION_CEILING_MS)), 0, 100);
}

/** RMS distance of the body centre from its own mean position, as 0-100. */
export function createSway({ axis = "xy" } = {}) {
  const points = [];
  return {
    add(point) {
      if (point) points.push(axis === "x" ? { x: point.x, y: 0 } : point);
    },
    get value() {
      if (points.length < 3) return null;
      const centre = { x: mean(points.map((point) => point.x)), y: mean(points.map((point) => point.y)) };
      const rms = Math.sqrt(mean(points.map((point) => (point.x - centre.x) ** 2 + (point.y - centre.y) ** 2)));
      return clamp(100 * (1 - rms / STABILITY_LIMIT), 0, 100);
    },
  };
}

/** Evenness of the marker speed while it moves: 100 minus the speed's coefficient of variation. */
export function createSmoothness() {
  const speeds = [];
  let previous = null;
  let movingSeconds = 0;
  return {
    add(point, t) {
      if (!point) {
        previous = null;
        return;
      }
      if (previous && t > previous.t) {
        const dt = t - previous.t;
        if (dt <= SPEED_GAP_SECONDS) {
          const speed = Math.hypot(point.x - previous.x, point.y - previous.y) / dt;
          if (speed > MOVING_SPEED) {
            speeds.push(speed);
            movingSeconds += dt;
          }
        }
      }
      previous = { ...point, t };
    },
    get value() {
      if (movingSeconds < MIN_MOVING_SECONDS || speeds.length < 3) return null;
      const average = mean(speeds);
      const deviation = Math.sqrt(mean(speeds.map((speed) => (speed - average) ** 2)));
      return clamp(100 * (1 - deviation / average), 0, 100);
    },
  };
}

/** Closeness to a moving target, against the error of a body that stays where it started. */
export function createAccuracy() {
  let error = 0;
  let reference = 0;
  return {
    add(errorDistance, referenceDistance) {
      error += errorDistance;
      reference += referenceDistance;
    },
    get value() {
      return reference > 0 ? clamp(100 * (1 - error / reference), 0, 100) : null;
    },
  };
}
