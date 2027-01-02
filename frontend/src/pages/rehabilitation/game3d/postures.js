import { Vector3 } from "three";

import { PLAYER } from "./bodyPose.js";

// Whole postures for the rig. In the standing games the player faces the patient like a mirror and
// copies the body that the camera sees. In the steered games it rides away from the camera, and its
// lean shows where the patient steers.

const LEG = PLAYER.hip - PLAYER.ankle - 0.03;
const FOOT_LIFT = 2.2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const mix = (a, b, share) => a + (b - a) * share;
const v = (x, y, z) => new Vector3(x, y, z);

/** The highest place of the hips from which a foot still reaches the ground. */
function reachable(hipX, hipZ, feet) {
  return Math.min(
    ...feet.map(({ x, y, z, side }) => {
      const dx = hipX + side * 0.088 - x;
      const dz = hipZ - z;
      return y + Math.sqrt(Math.max(0.05, LEG ** 2 - dx ** 2 - dz ** 2)) + 0.05;
    }),
  );
}

/** The mirror of the patient. `time` only adds breathing; `look` is a point to look at, or null. */
export function mirrorPosture(body, { time = 0, look = null, stance = 0.13, active = false } = {}) {
  const breath = Math.sin(time * 1.9) * 0.012;
  const { squat } = body;
  const feet = [
    ["Left", body.feet.right, 1],
    ["Right", body.feet.left, -1],
  ].map(([name, foot, side]) => {
    const spread = foot.x == null ? stance : clamp(Math.abs(foot.x - body.home) * 0.75, 0.085, stance * 1.4);
    const lift = foot.lift > 0.05 ? foot.lift * FOOT_LIFT : 0;
    return { name, side, lift, x: body.home + side * (lift ? spread * 0.8 : spread), y: PLAYER.ankle + lift, z: lift ? 0.1 : 0 };
  });
  const standing = feet.filter((foot) => !foot.lift);
  const onOneFoot = standing.length === 1;
  const hipX = mix(body.home, body.x, 0.9) + (onOneFoot ? standing[0].side * 0.045 : 0);
  const hipZ = -0.3 * squat;
  const hipY = Math.min(PLAYER.hip - squat * (PLAYER.hip - PLAYER.ankle), reachable(hipX, hipZ, standing.length ? standing : feet));
  const legs = Object.fromEntries(
    feet.map((foot) => [foot.name, { ankle: v(foot.x, foot.y, foot.z), pole: v(foot.side * (0.18 + 0.9 * squat), 0, 1), point: foot.lift ? 0.45 : 0, out: 0.14 + 0.5 * squat }]),
  );

  const trunk = { side: body.sideLean, forward: clamp(body.forwardLean + 0.95 * squat, -0.25, 0.75) + breath };
  const shoulderY = hipY + (PLAYER.shoulder - PLAYER.hip) * Math.cos(trunk.forward);
  const arms = Object.fromEntries(
    [
      ["Left", body.hands.right, 1],
      ["Right", body.hands.left, -1],
    ].map(([name, hand, side]) => {
      const point = hand ?? { x: hipX + side * 0.3, y: hipY - 0.06 };
      const raised = clamp((point.y - (shoulderY - 0.36)) / 0.3, 0, 1);
      // Hanging arms hang: close to the body and almost straight.
      const hang = (1 - raised) * (1 - clamp(squat * 4, 0, 1));
      const tip = v(mix(point.x, hipX + side * 0.27, hang), mix(point.y, shoulderY - 0.6, hang) + breath * 0.4, mix(0.07 + 1.2 * squat, 0.2, raised));
      // In a squat the arms go forward, which the flat picture of the camera cannot show.
      const ahead = (1 - raised) * clamp(squat * 4, 0, 1);
      tip.lerp(v(hipX + side * 0.17, shoulderY - 0.14, 0.58), ahead);
      return [
        name,
        {
          tip,
          pole: v(side * mix(0.35, 0.9, raised), mix(-0.2, -0.55, raised), mix(-1, -0.35, raised)),
          palm: v(-side * (1 - raised), -0.25 * (1 - raised) - ahead, raised + 0.1),
          curl: active && raised > 0.5 ? 0.08 : mix(0.38, 0.16, raised),
        },
      ];
    }),
  );
  const head = { side: trunk.side * 0.35, forward: trunk.forward * 0.1, turn: 0 };
  if (look) {
    const eyes = v(hipX, shoulderY + 0.24, 0.05);
    head.turn = clamp(Math.atan2(look.x - eyes.x, 0.75), -0.7, 0.7);
    head.forward = clamp(head.forward - Math.atan2(look.y - eyes.y, 1.1), -0.4, 0.35);
  }
  return { hips: v(hipX, hipY, hipZ), pelvis: { side: trunk.side * 0.45, forward: trunk.forward * 0.5 }, trunk, head, arms, legs };
}

/** Someone watching: shifts from foot to foot, and jumps with both arms up while `cheer` (0..1) lasts. */
export function crowdPosture({ time = 0, seed = 0, cheer = 0 }) {
  const beat = time * 1.3 + seed * 2.1;
  const sway = Math.sin(beat) * 0.03;
  const jump = cheer * Math.abs(Math.sin(time * 9 + seed)) * 0.16;
  const wave = Math.sin(time * 13 + seed * 3) * 0.06 * cheer;
  const hips = v(sway, PLAYER.hip - 0.012 + jump, 0);
  const sides = [
    ["Left", 1],
    ["Right", -1],
  ];
  return {
    hips,
    trunk: { side: sway * 1.5, forward: 0.02 * Math.sin(beat * 1.7) },
    head: { side: Math.sin(beat * 0.9) * 0.07, forward: -0.06 * cheer, turn: Math.sin(beat * 0.6) * 0.12 },
    arms: Object.fromEntries(
      sides.map(([name, sign]) => [name, { tip: v(hips.x + sign * mix(0.27, 0.42, cheer) + wave, mix(hips.y - 0.02, hips.y + 0.98, cheer), mix(0.06, 0.12, cheer)), pole: v(sign, -0.3, -0.3) }]),
    ),
    legs: Object.fromEntries(sides.map(([name, sign]) => [name, { ankle: v(sign * 0.11, PLAYER.ankle + jump, 0), pole: v(sign * 0.2, 0, 1), out: 0.2, point: jump * 2 }])),
  };
}

/**
 * Riding the board. `lean` and `ahead` (-1..1) are the patient's lean sideways (+ to the right of
 * the screen, the player's own -x) and forward; `hold` gives both hands a place, as on a paddle.
 */
export function riderPosture({ lean = 0, ahead = 0, speed = 0, time = 0, hold = null }) {
  const side = -lean;
  const bendKnees = 0.05 + 0.04 * Math.min(1, Math.abs(speed)) + 0.01 * Math.sin(time * 2.1);
  const hips = v(side * 0.09, PLAYER.hip - 0.01 - bendKnees, -0.05 + ahead * 0.06);
  const feet = [
    ["Left", 1],
    ["Right", -1],
  ];
  const legs = Object.fromEntries(feet.map(([name, sign]) => [name, { ankle: v(sign * 0.17, PLAYER.ankle, 0), pole: v(sign * 0.35, 0, 1), out: 0.3 }]));
  const trunk = { side: side * 0.3, forward: 0.16 + ahead * 0.24, turn: side * 0.22 };
  const arms = Object.fromEntries(
    feet.map(([name, sign]) => {
      // The arm on the outside of the lean goes up, like a surfer's.
      const counter = clamp(-sign * side, -1, 1);
      const tip = hold?.[name] ?? v(hips.x + side * 0.16 + sign * (0.5 + 0.04 * counter), PLAYER.shoulder - 0.22 + 0.2 * counter + 0.03 * Math.sin(time * 1.7 + sign), 0.16 + ahead * 0.1);
      return [name, { tip, pole: hold ? v(sign, -0.6, -0.4) : v(sign * 0.2, -0.7, -0.7), palm: hold ? v(0, -0.3, -1) : v(0, -1, 0.15), curl: hold ? 1.05 : 0.18 }];
    }),
  );
  return { hips, pelvis: { side: side * 0.1, forward: 0.1 }, trunk, head: { side: side * 0.1, forward: 0.06 + ahead * 0.08, turn: side * 0.35 }, arms, legs };
}
