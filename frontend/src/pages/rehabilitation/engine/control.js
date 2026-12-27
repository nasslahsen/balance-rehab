import { clamp } from "../math.js";

// Turns MediaPipe pose landmarks (normalised image coordinates) into what the exercises read:
// the body centre relative to the patient's own start position, the two hands, the squat depth,
// a lifted foot and the stance width.

// Body centre: hip and shoulder midpoint. Scale factors map a normal lean to the field.
export const BODY_SCALE = { ml: 3.4, ap: 3.2 };
// Hands are placed in the image itself, mirrored like the displayed video.
export const HAND_SCALE = 2.1;
// One ankle this much higher than the other (share of the image height) is a lifted foot.
const FOOT_LIFT = 0.045;
// Feet are together when the ankles are closer than this share of the hip width.
const FEET_TOGETHER = 0.75;
// Knee-angle fallback for a side view: a 100 degree bend counts as a 45 % hip drop.
const KNEE_FALLBACK_DEPTH = 0.45;

const VISIBLE = 0.3;

function visible(point) {
  return Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility ?? 1) >= VISIBLE;
}

function midpoint(a, b) {
  return visible(a) && visible(b) ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
}

function jointAngle(a, b, c) {
  if (!visible(a) || !visible(b) || !visible(c)) return null;
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const magnitude = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (!magnitude) return null;
  return Math.acos(clamp((ab.x * cb.x + ab.y * cb.y) / magnitude, -1, 1)) * (180 / Math.PI);
}

function toFieldPoint(landmark) {
  if (!visible(landmark)) return null;
  return { x: clamp((0.5 - landmark.x) * HAND_SCALE, -1, 1), y: clamp((0.5 - landmark.y) * HAND_SCALE, -1, 1) };
}

function measure(pose) {
  const hip = midpoint(pose[23], pose[24]);
  const shoulder = midpoint(pose[11], pose[12]);
  // The lower foot and ankle are the standing ones, so lifting a foot does not move the reference.
  const lowest = (a, b) => [pose[a], pose[b]].filter(visible).reduce((low, point) => (low == null || point.y > low ? point.y : low), null);
  const footY = lowest(31, 32) ?? lowest(27, 28);
  const ankleY = lowest(27, 28);
  if (!hip || !shoulder || footY == null) return null;
  const centre = { x: (hip.x + shoulder.x) / 2, y: (hip.y + shoulder.y) / 2 };
  return { centre, ap: footY - centre.y, legHeight: ankleY == null ? null : ankleY - hip.y };
}

/** The patient's start posture, measured on the first tracked frame of a run. */
export function calibrate(pose) {
  const measured = pose?.length ? measure(pose) : null;
  if (!measured) return null;
  return {
    centreX: measured.centre.x,
    ap: measured.ap,
    legHeight: measured.legHeight,
    shoulders: { left: toFieldPoint(pose[11]), right: toFieldPoint(pose[12]) },
  };
}

/** Control read by the exercises, or null when the body is not tracked. */
export function controlFromLandmarks(pose, calibration) {
  if (!pose?.length || !calibration) return null;
  const measured = measure(pose);
  if (!measured) return null;

  const body = {
    x: clamp((calibration.centreX - measured.centre.x) * BODY_SCALE.ml, -1, 1),
    y: clamp((measured.ap - calibration.ap) * BODY_SCALE.ap, -1, 1),
  };

  // MediaPipe's "left" is the person's left; the index fingertip, else the wrist.
  const hands = { left: toFieldPoint(pose[19]) ?? toFieldPoint(pose[15]), right: toFieldPoint(pose[20]) ?? toFieldPoint(pose[16]) };

  const hipDrop = calibration.legHeight && measured.legHeight != null ? (calibration.legHeight - measured.legHeight) / calibration.legHeight : 0;
  const kneeAngles = [jointAngle(pose[23], pose[25], pose[27]), jointAngle(pose[24], pose[26], pose[28])].filter(Number.isFinite);
  const kneeBend = kneeAngles.length ? clamp((170 - Math.min(...kneeAngles)) / 70, 0, 1) * KNEE_FALLBACK_DEPTH : 0;
  const squatDepth = clamp(Math.max(hipDrop, kneeBend), 0, 1);

  const [leftAnkle, rightAnkle, leftFoot, rightFoot] = [pose[27], pose[28], pose[31], pose[32]];
  const footLifted =
    visible(leftAnkle) && visible(rightAnkle)
      ? Math.abs(leftAnkle.y - rightAnkle.y) > FOOT_LIFT || (visible(leftFoot) && visible(rightFoot) && Math.abs(leftFoot.y - rightFoot.y) > FOOT_LIFT)
      : false;
  const hipWidth = visible(pose[23]) && visible(pose[24]) ? Math.abs(pose[23].x - pose[24].x) : null;
  const feetTogether = hipWidth && visible(leftAnkle) && visible(rightAnkle) ? Math.abs(leftAnkle.x - rightAnkle.x) < hipWidth * FEET_TOGETHER : false;

  return { body, hands, squatDepth, footLifted, feetTogether, shoulders: calibration.shoulders };
}
