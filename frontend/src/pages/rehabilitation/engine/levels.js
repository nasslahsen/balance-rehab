// What each difficulty level asks of the patient. Distances are in field units: 1 is the
// distance from the centre to the edge of the field, +x is the patient's right as seen in the
// mirrored image, +y is up (or forward for the body centre).

export const LEVELS = {
  stability_challenge: {
    intro: { radius: 0.36, feetTogether: false },
    standard: { radius: 0.28, feetTogether: true },
    advanced: { radius: 0.2, feetTogether: true },
  },
  weight_shift_trainer: {
    intro: { distance: 0.45, hold: 1, window: 6, radius: 0.16 },
    standard: { distance: 0.6, hold: 1.5, window: 5, radius: 0.16 },
    advanced: { distance: 0.75, hold: 2, window: 4, radius: 0.16 },
  },
  path_following: {
    intro: { corridor: 0.22, width: 0.5, height: 0.3, lap: 24 },
    standard: { corridor: 0.16, width: 0.6, height: 0.4, lap: 18 },
    advanced: { corridor: 0.12, width: 0.7, height: 0.5, lap: 14 },
  },
  balance_maze: {
    intro: { corridor: 0.22, amplitude: 0.5, segment: 4 },
    standard: { corridor: 0.16, amplitude: 0.6, segment: 3 },
    advanced: { corridor: 0.12, amplitude: 0.7, segment: 2.2 },
  },
  reach_touch: {
    intro: { distance: 0.38, timeout: 5, crossEvery: 0, radius: 0.15 },
    standard: { distance: 0.5, timeout: 4, crossEvery: 3, radius: 0.15 },
    advanced: { distance: 0.62, timeout: 3, crossEvery: 2, radius: 0.15 },
  },
  balloon_pop: {
    intro: { lifespan: 4, radius: 0.2, together: 1 },
    standard: { lifespan: 3, radius: 0.16, together: 1 },
    advanced: { lifespan: 2, radius: 0.12, together: 2 },
  },
  squat_trainer: {
    intro: { depth: 0.15, period: 6, bottomHold: 0 },
    standard: { depth: 0.25, period: 5, bottomHold: 0 },
    advanced: { depth: 0.35, period: 5, bottomHold: 1 },
  },
  single_leg_balance: {
    intro: { radius: 0.3, minHold: 5 },
    standard: { radius: 0.24, minHold: 10 },
    advanced: { radius: 0.22, minHold: 12 },
  },
  obstacle_avoidance: {
    // gap: share of the field width; interval: seconds between walls; fall: seconds a wall takes
    // to reach the player; speedUp: fall and interval shrink by this factor every 5 walls passed.
    intro: { gap: 0.4, interval: 3, fall: 3, speedUp: 1 },
    standard: { gap: 0.32, interval: 2.2, fall: 2.6, speedUp: 1 },
    advanced: { gap: 0.26, interval: 1.6, fall: 2.2, speedUp: 0.93 },
  },
};

export function levelParams(exerciseId, difficulty) {
  const levels = LEVELS[exerciseId] ?? LEVELS.stability_challenge;
  return levels[difficulty] ?? levels.standard;
}
