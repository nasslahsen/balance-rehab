import { Activity, ArrowRightLeft, BrainCircuit, Footprints, Gauge, Hand, Route, ShieldAlert, Target } from "lucide-react";

import { COLORS } from "../../clinical/palette.js";

// Ids are stored in the database; `level` is the difficulty the library suggests for each exercise,
// `from` and `to` the gradient behind its icon.
const EXERCISES = {
  stability_challenge: { icon: Gauge, color: COLORS.teal, from: "#FF8D7A", to: "#E2395A", level: "intro" },
  weight_shift_trainer: { icon: ArrowRightLeft, color: COLORS.orange, from: "#8FE6FA", to: "#1795C9", level: "standard" },
  path_following: { icon: Route, color: COLORS.blue, from: "#FFE98A", to: "#FFAE1F", level: "standard" },
  balance_maze: { icon: Activity, color: COLORS.red, from: "#7FF0CB", to: "#11A07C", level: "advanced" },
  reach_touch: { icon: Hand, color: COLORS.green, from: "#C79BFF", to: "#7A35D6", level: "standard" },
  balloon_pop: { icon: Target, color: COLORS.red, from: "#CFF27A", to: "#5DB52B", level: "standard" },
  squat_trainer: { icon: BrainCircuit, color: COLORS.blue, from: "#8F7BFF", to: "#4433B8", level: "standard" },
  single_leg_balance: { icon: Footprints, color: COLORS.teal, from: "#FF9CC8", to: "#C9287F", level: "advanced" },
  obstacle_avoidance: { icon: ShieldAlert, color: COLORS.orange, from: "#8FD0FF", to: "#2A62DE", level: "advanced" },
};

export const EXERCISE_IDS = Object.keys(EXERCISES);
export const DIFFICULTIES = ["intro", "standard", "advanced"];
export const DURATIONS_SECONDS = [30, 45, 60, 90, 120];

// Below this much tracked time a run is reported as "not recorded" instead of scored.
export const MIN_TRACKED_SECONDS = 3;

export function exerciseMeta(exerciseId) {
  return EXERCISES[exerciseId] ?? EXERCISES.stability_challenge;
}
