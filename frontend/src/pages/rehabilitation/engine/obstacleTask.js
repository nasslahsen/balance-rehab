import { mean } from "../math.js";
import { buildSummary, createRecorder } from "./run.js";

// Obstacle avoidance: walls fall towards the player, each with a gap. The player is the body
// centre moved sideways; the whole avatar must fit through the gap when the wall reaches it.
// Gaps alternate sides, and none contains the centre, so standing still hits every wall.

// Field units: the field is 2 wide, from -1 to 1.
export const AVATAR_RADIUS = 0.08;
const FIELD_WIDTH = 2;
const FIRST_WALL_SECONDS = 1;
// Clearance beyond the avatar, so natural sway at the centre never fits through a gap.
const CENTRE_MARGIN = 0.12;
const SPEED_UP_EVERY = 5;
const MIN_FALL_SECONDS = 1.4;

export function createObstacleTask({ difficulty, params, random }) {
  const recorder = createRecorder();
  const gapWidth = params.gap * FIELD_WIDTH;
  const reactions = [];
  const walls = [];
  let side = random() < 0.5 ? -1 : 1;
  let nextAt = FIRST_WALL_SECONDS;
  let hits = 0;
  let misses = 0;
  let combo = 0;
  let count = 0;

  const pace = () => params.speedUp ** Math.floor(hits / SPEED_UP_EVERY);
  const inGap = (x, wall) => x - AVATAR_RADIUS >= wall.gapCentre - gapWidth / 2 && x + AVATAR_RADIUS <= wall.gapCentre + gapWidth / 2;

  const spawn = (t) => {
    // Far enough out that the avatar at the centre cannot fit, close enough to stay on the field.
    const nearest = gapWidth / 2 + AVATAR_RADIUS + CENTRE_MARGIN;
    const farthest = 1 - gapWidth / 2;
    const gapCentre = side * (nearest + random() * Math.max(0, farthest - nearest));
    side = -side;
    count += 1;
    walls.push({ id: count, spawnedAt: t, fall: Math.max(MIN_FALL_SECONDS, params.fall * pace()), gapCentre, gapWidth, state: "falling", trackedSeconds: 0, alignedAt: null });
  };

  const nextWall = () => walls.find((wall) => wall.state === "falling");

  return {
    cue: () => ({ body: { x: nextWall()?.gapCentre ?? 0, y: 0 }, hands: { left: null, right: null }, squatDepth: 0, footLifted: false, feetTogether: false }),
    step(control, t) {
      const dt = recorder.advance(t, Boolean(control));
      if (t >= nextAt) {
        spawn(t);
        nextAt = t + Math.max(MIN_FALL_SECONDS / 2, params.interval * pace());
      }
      const x = control ? control.body.x : null;
      for (const wall of walls) {
        if (wall.state !== "falling") continue;
        if (control) {
          wall.trackedSeconds += dt;
          if (wall.alignedAt == null && inGap(x, wall)) wall.alignedAt = t;
        }
        if (t < wall.spawnedAt + wall.fall) continue;
        if (!control || wall.trackedSeconds < wall.fall / 2) {
          // Walls that pass while the patient is out of view are not scored either way.
          wall.state = "skipped";
        } else if (inGap(x, wall)) {
          wall.state = "passed";
          hits += 1;
          combo += 1;
          reactions.push((wall.alignedAt - wall.spawnedAt) * 1000);
        } else {
          wall.state = "hit";
          misses += 1;
          combo = 0;
        }
      }
      // Walls leave the screen a moment after reaching the player.
      while (walls.length && t > walls[0].spawnedAt + walls[0].fall * 1.4) walls.shift();

      const next = nextWall();
      if (control) {
        recorder.sample(t, { markerX: x, markerY: 0, targetX: next?.gapCentre ?? x, targetY: 0, inTarget: next ? inGap(x, next) : true });
      }
      let feedback = "standInView";
      if (control) feedback = !next || inGap(x, next) ? "stayInGap" : next.gapCentre < x ? "gapLeft" : "gapRight";
      return {
        kind: "obstacle",
        walls: walls.map((wall) => ({ id: wall.id, spawnedAt: wall.spawnedAt, fall: wall.fall, gapCentre: wall.gapCentre, gapWidth: wall.gapWidth, state: wall.state })),
        avatarX: x,
        avatarRadius: AVATAR_RADIUS,
        combo,
        feedback,
      };
    },
    progress: () => ({ hits, misses, combo }),
    finish() {
      return buildSummary("obstacle_avoidance", difficulty, recorder, {
        successRate: hits + misses > 0 ? (hits / (hits + misses)) * 100 : null,
        reactionMs: mean(reactions),
        hits,
        misses,
      });
    },
  };
}
