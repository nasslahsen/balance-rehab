import { HAND_SCALE } from "../engine/control.js";

// Reads the 33 pose landmarks as a body in metres, for the 3D player. The player has its own size:
// the distance from shoulders to ankles of the patient, as first seen, becomes that of the player.
// The hands keep the exact place where the exercise engine reads them, so that touching a target
// on the screen is touching it in the engine.

/** Heights of the player's own joints when it stands, in metres (buddy.js). */
export const PLAYER = { shoulder: 1.18, hip: 0.6, ankle: 0.075 };
const SCALE_RANGE = [1.7, 3.2];
const DEFAULT_ASPECT = 4 / 3;

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const visible = (point) => Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility ?? 1) >= 0.3;

/** The standing posture that the player is scaled from; null until shoulders and hips are visible. */
export function restPosture(pose) {
  if (![11, 12, 23, 24].every((index) => visible(pose?.[index]))) return null;
  const shoulders = mid(pose[11], pose[12]);
  const hips = mid(pose[23], pose[24]);
  const torso = Math.max(0.05, hips.y - shoulders.y);
  const ankles = [pose[27], pose[28]].filter(visible).map((point) => point.y);
  const ankleY = ankles.length ? Math.max(...ankles) : hips.y + torso * 1.48;
  const scale = clamp((PLAYER.shoulder - PLAYER.ankle) / Math.max(0.1, ankleY - shoulders.y), ...SCALE_RANGE);
  return { hipX: hips.x, lean: shoulders.x - hips.x, torso, legs: ankleY - hips.y, ankleY, scale };
}

/** Where a point of the exercise field (-1..1, +y up) is in the player's world. */
export function fieldToWorld(point, rest, aspect = DEFAULT_ASPECT) {
  return { x: (point.x / HAND_SCALE) * aspect * rest.scale, y: PLAYER.ankle + (rest.ankleY - 0.5 + point.y / HAND_SCALE) * rest.scale };
}

/**
 * The body now, mirrored like the displayed video: sides are those of the patient, and the
 * patient's left is at negative x. `hands` are fingertips.
 */
export function readBody(pose, rest, aspect = DEFAULT_ASPECT) {
  if (!rest || ![11, 12, 23, 24].every((index) => visible(pose?.[index]))) return null;
  const shoulders = mid(pose[11], pose[12]);
  const hips = mid(pose[23], pose[24]);
  const across = (x) => (0.5 - x) * aspect * rest.scale;
  const up = (y) => PLAYER.ankle + (rest.ankleY - y) * rest.scale;
  const hand = (finger, wrist) => {
    const point = [pose[finger], pose[wrist]].find(visible);
    return point ? { x: across(point.x), y: up(point.y) } : null;
  };
  const ankles = [pose[27], pose[28]].map((point) => (visible(point) ? point : null));
  const ground = Math.max(...ankles.map((point) => point?.y ?? 0)) || rest.ankleY;
  const lift = (point) => (point ? Math.max(0, ground - point.y) * rest.scale : 0);
  const torso = (hips.y - shoulders.y) / rest.torso;
  return {
    x: across(hips.x),
    home: across(rest.hipX),
    // Hips going down, as a share of the leg height; rising on the toes is not drawn.
    squat: clamp((hips.y - (rest.ankleY - rest.legs)) / rest.legs, 0, 0.75),
    sideLean: clamp(Math.atan2((hips.x - shoulders.x + rest.lean) * aspect, Math.max(0.05, hips.y - shoulders.y)), -0.6, 0.6),
    // A lean towards the camera shortens the trunk in the picture, a lean away from it lengthens it.
    forwardLean: clamp((1 - torso) * 1.3, -0.25, 0.6),
    hands: { left: hand(19, 15), right: hand(20, 16) },
    feet: {
      left: { x: ankles[0] ? across(ankles[0].x) : null, lift: lift(ankles[0]) },
      right: { x: ankles[1] ? across(ankles[1].x) : null, lift: lift(ankles[1]) },
    },
  };
}
