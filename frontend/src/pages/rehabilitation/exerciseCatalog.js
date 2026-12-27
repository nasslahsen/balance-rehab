import { Activity, ArrowRightLeft, BrainCircuit, Footprints, Gauge, Hand, Route, ShieldAlert, Target } from "lucide-react";

import { COLORS } from "../../clinical/palette.js";

// Ids are stored in the database; `level` is the difficulty the library suggests for each exercise,
// `from` and `to` the gradient of its tile, taken from its illustrated world.
const EXERCISES = {
  stability_challenge: { icon: Gauge, color: COLORS.teal, from: "#7B7CF0", to: "#E0709B", level: "intro" },
  weight_shift_trainer: { icon: ArrowRightLeft, color: COLORS.orange, from: "#12A5BE", to: "#1C8F86", level: "standard" },
  path_following: { icon: Route, color: COLORS.blue, from: "#2B2A80", to: "#9A4BA8", level: "standard" },
  balance_maze: { icon: Activity, color: COLORS.red, from: "#23A06B", to: "#0E6E55", level: "advanced" },
  reach_touch: { icon: Hand, color: COLORS.green, from: "#5BB85C", to: "#2F8A4C", level: "standard" },
  balloon_pop: { icon: Target, color: COLORS.red, from: "#3B8DF2", to: "#1D5FCB", level: "standard" },
  squat_trainer: { icon: BrainCircuit, color: COLORS.blue, from: "#F47B4F", to: "#D13F5E", level: "standard" },
  single_leg_balance: { icon: Footprints, color: COLORS.teal, from: "#2FA68E", to: "#1B7C74", level: "advanced" },
  obstacle_avoidance: { icon: ShieldAlert, color: COLORS.orange, from: "#1C9FD1", to: "#0B64AE", level: "advanced" },
};

export const EXERCISE_IDS = Object.keys(EXERCISES);
export const DIFFICULTIES = ["intro", "standard", "advanced"];
export const DURATIONS_SECONDS = [30, 45, 60, 90, 120];

// Below this much tracked time a run is reported as "not recorded" instead of scored.
export const MIN_TRACKED_SECONDS = 3;

export function exerciseMeta(exerciseId) {
  return EXERCISES[exerciseId] ?? EXERCISES.stability_challenge;
}
