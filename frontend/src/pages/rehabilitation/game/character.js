import { HAND_SCALE } from "../engine/control.js";

// Draws the patient as an illustrated figure from the 33 pose landmarks, so the exercise screens
// look the same with a camera, in the simulation and in the pose replay. The figure keeps its own
// proportions on any screen; its hands are placed exactly where the exercise engine reads them,
// so touching a target on screen is touching it in the engine.

const SKIN = "#E9B48F";
const SKIN_SHADE = "#D69A74";
const HAIR = "#3B2A2F";
const TROUSERS = "#27344F";
const TROUSERS_BACK = "#1F2A42";
const SHOES = "#FFFFFF";
const SHOE_SOLE = "#C9D3E3";

// Limb lengths and widths as shares of the figure's height unit.
const ARM = { upper: 0.115, fore: 0.115 };
const LIMB = { upperArm: 0.044, foreArm: 0.034, thigh: 0.066, shin: 0.05 };
const HEAD = 0.058;
// A lifted foot is drawn higher than it is, so the movement reads from across the room.
const LIFT_EXAGGERATION = 2.4;

// Leaning towards the camera shortens the torso in the picture; the figure keeps most of it.
const TORSO_RANGE = [0.88, 1.08];

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const visible = (point) => Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility ?? 1) >= 0.3;

/** The middle joint of a two-bone limb from `a` to `b`, bent towards `side` (-1 left, +1 right). */
export function bend(a, b, first, second, side) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const reach = first + second;
  if (length >= reach) return { x: a.x + (dx * first) / reach, y: a.y + (dy * first) / reach };
  const along = (first * first - second * second + length * length) / (2 * length);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  const normal = { x: -dy / length, y: dx / length };
  const sign = normal.x * side >= 0 ? 1 : -1;
  return { x: a.x + (dx * along) / length + normal.x * out * sign, y: a.y + (dy * along) / length + normal.y * out * sign };
}

/** The standing posture the figure is scaled from; null until shoulders and hips are visible. */
export function restPosture(pose) {
  if (![11, 12, 23, 24].every((index) => visible(pose?.[index]))) return null;
  const shoulders = mid(pose[11], pose[12]);
  const hips = mid(pose[23], pose[24]);
  const torso = Math.max(0.05, hips.y - shoulders.y);
  const ankles = [pose[27], pose[28]].filter(visible).map((point) => point.y);
  return { x: shoulders.x, y: shoulders.y, torso, ankleY: ankles.length ? Math.max(...ankles) : hips.y + torso * 1.48 };
}

/** Screen positions of every joint, for a stage of `width` x `height` pixels. */
export function figureJoints(pose, rest, { width, height, videoAspect = 4 / 3, exactHands = true }) {
  if (!rest || !restPosture(pose)) return null;
  const size = Math.min(height * 0.9, width * 1.25);
  const unitY = (size * HAND_SCALE) / 2;
  const unitX = unitY * videoAspect;
  const fieldX = (x) => ((1 + (0.5 - x) * HAND_SCALE) / 2) * width;
  const fieldY = (y) => ((1 - (0.5 - y) * HAND_SCALE) / 2) * height;
  const anchor = { x: fieldX(rest.x), y: fieldY(rest.y) };
  const place = (point) => ({ x: anchor.x + (rest.x - point.x) * unitX, y: anchor.y + (point.y - rest.y) * unitY });

  const torso = mid(pose[23], pose[24]).y - mid(pose[11], pose[12]).y;
  const shoulderShift = torso - Math.min(rest.torso * TORSO_RANGE[1], Math.max(rest.torso * TORSO_RANGE[0], torso));
  const ground = place({ x: 0, y: rest.ankleY }).y;
  const legs = [
    [23, 27, 1],
    [24, 28, -1],
  ].map(([hipIndex, ankleIndex, side]) => {
    const hip = place(pose[hipIndex]);
    const seen = visible(pose[ankleIndex]);
    const ankle = seen ? place(pose[ankleIndex]) : { x: hip.x, y: ground };
    const lift = Math.max(0, ground - ankle.y);
    ankle.y = ground - (lift > 0.03 * size ? lift * LIFT_EXAGGERATION : 0);
    const bone = ((rest.ankleY - rest.y - rest.torso) * unitY) / 2;
    // The person's left is on the left of the mirrored picture.
    return { hip, ankle, knee: bend(hip, ankle, bone * 1.01, bone * 1.01, -side), side: -side };
  });

  const arms = [
    [11, 19, 15, "left", -1],
    [12, 20, 16, "right", 1],
  ].map(([shoulderIndex, finger, wrist, name, side]) => {
    const shoulder = place({ x: pose[shoulderIndex].x, y: pose[shoulderIndex].y + shoulderShift });
    const source = visible(pose[finger]) ? pose[finger] : pose[wrist];
    const hand = !visible(source) ? { x: shoulder.x + side * size * 0.04, y: shoulder.y + size * 0.22 } : exactHands ? { x: fieldX(source.x), y: fieldY(source.y) } : place(source);
    return { shoulder, hand, elbow: bend(shoulder, hand, ARM.upper * size, ARM.fore * size, side), name };
  });

  const shoulders = mid(arms[0].shoulder, arms[1].shoulder);
  const hips = mid(legs[0].hip, legs[1].hip);
  return { size, ground, podiumX: anchor.x, legs, arms, shoulders, hips, head: { x: shoulders.x, y: shoulders.y - size * 0.118 } };
}

function limb(context, a, b, width, color) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(a.x, a.y);
  context.lineTo(b.x, b.y);
  context.stroke();
}

function disc(context, x, y, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function drawPodium(context, joints, { top, side }) {
  const { size, ground, podiumX: x } = joints;
  const y = ground + size * 0.035;
  const rx = size * 0.25;
  const ry = size * 0.042;
  const depth = size * 0.035;
  context.fillStyle = side;
  context.beginPath();
  context.ellipse(x, y + depth, rx, ry, 0, 0, Math.PI);
  context.lineTo(x - rx, y);
  context.ellipse(x, y, rx, ry, 0, Math.PI, 0, true);
  context.closePath();
  context.fill();
  context.fillStyle = top;
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(20, 30, 60, 0.16)";
  context.beginPath();
  context.ellipse(joints.hips.x, y, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2);
  context.fill();
}

/** Draws the figure. `hands` colours the wristbands: { left, right }. */
export function drawFigure(context, joints, { shirt, shirtShade, hands, podium }) {
  const { size, legs, arms, shoulders, hips, head } = joints;
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  if (podium) drawPodium(context, joints, podium);

  legs.forEach((leg, index) => {
    const color = index ? TROUSERS : TROUSERS_BACK;
    // Shoe first, so the trouser leg falls over it.
    context.fillStyle = SHOE_SOLE;
    context.beginPath();
    context.ellipse(leg.ankle.x + leg.side * size * 0.014, leg.ankle.y + size * 0.026, size * 0.04, size * 0.02, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = SHOES;
    context.beginPath();
    context.ellipse(leg.ankle.x + leg.side * size * 0.014, leg.ankle.y + size * 0.018, size * 0.038, size * 0.02, 0, 0, Math.PI * 2);
    context.fill();
    limb(context, leg.hip, leg.knee, LIMB.thigh * size, color);
    limb(context, leg.knee, { x: leg.ankle.x, y: leg.ankle.y - size * 0.006 }, LIMB.shin * size, color);
  });

  // Neck, then the shirt as one rounded shape from the shoulders to the hips.
  limb(context, { x: shoulders.x, y: shoulders.y }, { x: head.x, y: head.y }, size * 0.042, SKIN_SHADE);
  const [left, right] = arms;
  const waist = size * 0.074;
  const gradient = context.createLinearGradient(left.shoulder.x, 0, right.shoulder.x, 0);
  gradient.addColorStop(0, shirt);
  gradient.addColorStop(1, shirtShade);
  context.fillStyle = gradient;
  context.strokeStyle = gradient;
  context.lineWidth = size * 0.045;
  context.beginPath();
  context.moveTo(left.shoulder.x, left.shoulder.y + size * 0.012);
  context.quadraticCurveTo(shoulders.x, shoulders.y - size * 0.012, right.shoulder.x, right.shoulder.y + size * 0.012);
  context.lineTo(hips.x + waist, hips.y);
  context.lineTo(hips.x - waist, hips.y);
  context.closePath();
  context.fill();
  context.stroke();

  // Head: ears, hair behind, face, fringe, a quiet smile.
  const r = HEAD * size;
  disc(context, head.x, head.y - r * 0.2, r * 1.1, HAIR);
  disc(context, head.x - r * 0.96, head.y + r * 0.12, r * 0.2, SKIN_SHADE);
  disc(context, head.x + r * 0.96, head.y + r * 0.12, r * 0.2, SKIN_SHADE);
  context.fillStyle = SKIN;
  context.beginPath();
  context.ellipse(head.x, head.y + r * 0.1, r * 0.92, r, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = HAIR;
  context.beginPath();
  context.moveTo(head.x - r * 0.98, head.y - r * 0.05);
  context.quadraticCurveTo(head.x - r * 0.9, head.y - r * 1.25, head.x + r * 0.1, head.y - r * 1.2);
  context.quadraticCurveTo(head.x + r * 1.02, head.y - r * 1.1, head.x + r * 0.96, head.y - r * 0.05);
  context.quadraticCurveTo(head.x + r * 0.6, head.y - r * 0.62, head.x - r * 0.1, head.y - r * 0.58);
  context.quadraticCurveTo(head.x - r * 0.7, head.y - r * 0.5, head.x - r * 0.98, head.y - r * 0.05);
  context.fill();
  disc(context, head.x - r * 0.33, head.y + r * 0.12, r * 0.085, HAIR);
  disc(context, head.x + r * 0.33, head.y + r * 0.12, r * 0.085, HAIR);
  context.strokeStyle = HAIR;
  context.lineWidth = r * 0.09;
  context.beginPath();
  context.arc(head.x, head.y + r * 0.34, r * 0.3, Math.PI * 0.18, Math.PI * 0.82);
  context.stroke();

  for (const arm of arms) {
    const shade = arm.name === "left" ? shirt : shirtShade;
    limb(context, arm.elbow, arm.hand, LIMB.foreArm * size, SKIN);
    limb(context, arm.shoulder, arm.elbow, LIMB.upperArm * size, shade);
    if (hands) {
      const band = { x: arm.hand.x + (arm.elbow.x - arm.hand.x) * 0.24, y: arm.hand.y + (arm.elbow.y - arm.hand.y) * 0.24 };
      disc(context, arm.hand.x, arm.hand.y, size * 0.034, "#FFFFFF");
      limb(context, band, arm.hand, size * 0.04, hands[arm.name]);
      disc(context, arm.hand.x, arm.hand.y, size * 0.027, hands[arm.name]);
    } else {
      disc(context, arm.hand.x, arm.hand.y, size * 0.022, SKIN);
    }
  }
  context.restore();
}
