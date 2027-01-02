import { CapsuleGeometry, ExtrudeGeometry, Group, MathUtils, Path, Shape, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { PLAYER } from "./bodyPose.js";
import { PLAY, balanceBoard, flat, glow, paint, solid, water } from "./kit.js";
import { FLOOR, crowd } from "./stands.js";

// Squats, as a game: foam walls with a hole come from behind, and the player has to be low enough
// to fit through. The hole is cut for the depth of the level.

const LANE = -0.05;
const SPEED = 3.1;
const COLORS = ["#FF6F91", "#FFC93C", "#5AB8EC", "#62C77A", "#B08CF0"];

/** How low the player is drawn, as a share of its leg: its legs are short, so more than measured. */
const crouch = (depth) => Math.min(0.72, depth * 1.75);
const hipsAt = (depth) => PLAYER.hip - crouch(depth) * (PLAYER.hip - PLAYER.ankle);
const trunkAt = (depth) => 0.85 * crouch(depth);
const headTop = (depth) => hipsAt(depth) + (PLAYER.shoulder - PLAYER.hip) * 1.1 * Math.cos(trunkAt(depth)) + 0.53;

export function makeWall(depth) {
  const [half, high] = [1.75, 2.45];
  const shape = new Shape();
  const r = 0.2;
  shape.moveTo(-half, LANE);
  shape.lineTo(-0.56, LANE);
  // The hole: a body with a round head, open at the floor.
  const top = headTop(depth * 0.9) + 0.05;
  const head = 0.37;
  const shoulders = top - head * 1.62;
  shape.lineTo(-0.56, shoulders - 0.16);
  shape.quadraticCurveTo(-0.56, shoulders, -0.3, shoulders + 0.02);
  shape.absarc(0, top - head, head, Math.PI * 1.2, -Math.PI * 0.2, true);
  shape.lineTo(0.3, shoulders + 0.02);
  shape.quadraticCurveTo(0.56, shoulders, 0.56, shoulders - 0.16);
  shape.lineTo(0.56, LANE);
  shape.lineTo(half, LANE);
  shape.lineTo(half, high - r);
  shape.quadraticCurveTo(half, high, half - r, high);
  shape.lineTo(-half + r, high);
  shape.quadraticCurveTo(-half, high, -half, high - r);
  shape.closePath();
  for (const [x, y] of [[-1.3, 1.95], [1.3, 1.95], [-1.3, 0.55], [1.3, 0.55]]) shape.holes.push(new Path().absarc(x, y, 0.13, 0, Math.PI * 2, true));
  const group = new Group();
  const foam = paint(COLORS[0], { roughness: 0.85 });
  group.add(solid(new ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 24 }), foam, { at: [0, 0, -0.1] }));
  return { group, foam };
}

export const FOAM_WALLS = {
  sky: [[0, "#4A7DF0"], [0.6, "#8FC4FF"], [1, "#D8F0FF"]],
  fog: ["#A9D4FF", 12, 36],
  light: { sun: "#FFF6E8", strength: 2.1, sky: "#F2F8FF", ground: "#BFE4F5", at: [2, 4.6, 4] },
  shirt: "#FF7A45",
  tail: "low",
  pitch: 0.13,
  host: { wear: "gym" },
  frame: [[-1.35, 0.1], [1.35, 0.1], [0, -0.25], [-0.5, 2.15], [0.5, 2.15]].map(([x, y]) => new Vector3(x, y, 0)),
  success: (before, now, { posture }) => ({ point: new Vector3((posture?.hips.x ?? 0) + 0.75, 1.5, 0.5), color: PLAY.good }),
  adapt(posture, { body, dent = 0 }) {
    const { squat } = body;
    posture.hips.y = Math.min(posture.hips.y, hipsAt(squat));
    posture.trunk.forward = Math.max(posture.trunk.forward, trunkAt(squat)) - dent * 0.5;
    const shoulder = posture.hips.y + 0.5;
    const ahead = MathUtils.clamp(squat * 7, 0, 1);
    for (const [name, side] of [["Left", 1], ["Right", -1]]) {
      posture.arms[name].tip.lerp(new Vector3(posture.hips.x + side * 0.2, shoulder, 0.5), ahead);
      posture.legs[name].pole.set(side * (0.18 + 0.9 * squat), 0, 1);
    }
  },
  build({ scene, player }) {
    const pool = water({ width: 60, depth: 50, deep: "#2FB8EC", light: "#E4FAFF", flow: [0.03, 0.05], scale: 0.9 });
    pool.position.set(0, -0.55, -14);
    scene.add(pool);
    // The lane through the pool.
    scene.add(solid(new RoundedBoxGeometry(3.7, 0.5, 20, 5, 0.12), paint("#FFFFFF"), { at: [0, LANE - 0.25, -7.6] }));
    for (const side of [-1, 1]) scene.add(solid(new CapsuleGeometry(0.1, 19.6, 8, 20), "#FF7A45", { at: [side * 1.85, LANE - 0.02, -7.6], turn: [Math.PI / 2, 0, 0] }));
    for (let index = 0; index < 9; index += 1) for (const side of [-1, 1]) scene.add(solid(new CapsuleGeometry(0.035, 0.34, 6, 10), flat("#8FD6F7"), { at: [side * 0.14, LANE + 0.004, -1.4 - index * 1.3], turn: [Math.PI / 2, 0, side * 0.75], size: [1, 1, 0.08], cast: false }));
    const board = balanceBoard(0.4);
    board.position.y = 0;
    scene.add(board);
    // The studio: a gate at the back, and the stands on both sides.
    const gate = new Group();
    gate.add(solid(new TorusGeometry(2.6, 0.3, 20, 60, Math.PI), "#FFC93C", { at: [0, 0, 0] }), solid(new TorusGeometry(3.15, 0.26, 20, 60, Math.PI), "#FF6F91", { at: [0, 0, -0.1] }));
    for (let index = 0; index <= 12; index += 1) {
      const angle = (index / 12) * Math.PI;
      gate.add(solid(new SphereGeometry(0.09, 14, 12), glow("#FFF6D0", 1.2), { at: [Math.cos(angle) * 2.6, Math.sin(angle) * 2.6, 0.29], cast: false }));
    }
    gate.position.set(0, -0.3, -13);
    scene.add(gate);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row += 1) scene.add(solid(new RoundedBoxGeometry(7, 0.55, 1.1, 4, 0.1), paint(["#FFFFFF", "#DCEFFF", "#C4E2FB"][row]), { at: [side * 6.1, -0.35 + row * 0.5, -5.2 - row * 1.1] }));
    }
    const watch = crowd(scene, [[-3.3, -4.9, 1], [-4.5, -4.9, 8], [3.3, -4.9, 4], [4.5, -4.9, 5], [-3.8, -6, 7], [3.9, -6, 9]]);
    for (const child of scene.children) if (child.children.length > 8 && child.position.z < -4.5 && Math.abs(child.position.x) > 3) child.position.y = child.position.z < -5.5 ? 0.42 : -0.08;

    let wall = null;
    let round = -1;
    let bonk = null;
    const drops = Array.from({ length: 26 }, (_, index) => {
      const drop = solid(new SphereGeometry(0.05 + (index % 4) * 0.014, 12, 10), paint("#8FDDF9", { roughness: 0.2 }), { cast: false });
      drop.visible = false;
      scene.add(drop);
      const angle = index * 2.4;
      return { drop, speed: new Vector3(Math.cos(angle) * (0.8 + (index % 5) * 0.25), 2.2 + (index % 7) * 0.28, 0.4 + Math.sin(angle) * 0.9) };
    });
    return (state) => {
      const { view, time, dt, elapsed, hits, body } = state;
      pool.time.value = time;
      watch({ time, dt, hits });
      if (view?.kind !== "squat") return;
      if (!wall) {
        wall = makeWall(view.targetDepth);
        scene.add(wall.group);
      }
      const { period, bottomHold } = view;
      const pass = 0.35 * period + bottomHold * 0.5 - 0.1;
      // Seconds until the wall that is under way reaches the player.
      let left = pass - (elapsed % period);
      let number = Math.floor(elapsed / period);
      if (left < -0.9) {
        left += period;
        number += 1;
      }
      if (number !== round) {
        round = number;
        bonk = null;
        wall.foam.color.set(COLORS[number % COLORS.length]);
        wall.group.rotation.set(0, 0, 0);
      }
      const far = left * SPEED;
      wall.group.visible = far < 12.4;
      wall.group.position.set(0, 0, -far);
      if (left <= 0.03 && bonk === null) {
        const low = (body?.squat ?? 0) >= view.targetDepth * 0.85;
        bonk = low ? false : 0;
        if (low) player.cheer(0.8);
      }
      if (typeof bonk === "number") {
        // Too tall: the soft wall bounces off and the pool splashes.
        bonk += dt;
        wall.group.position.z = -0.28 - Math.min(1, bonk * 2) * 0.5;
        wall.group.rotation.x = -0.5 * Math.sin(Math.min(1, bonk * 1.3) * Math.PI * 0.5);
        wall.group.position.y = -Math.max(0, bonk - 0.45) * 5;
      } else if (left < 0) wall.group.position.y = -Math.max(0, -left - 0.22) * 6;
      if (left > 0) wall.group.position.y = -Math.max(0, far - 11) * 2;
      const splash = typeof bonk === "number" ? bonk : bonk === false && left < -0.3 ? -left - 0.3 : null;
      drops.forEach(({ drop, speed }) => {
        drop.visible = splash !== null && splash < 1;
        if (drop.visible) drop.position.set(speed.x * (0.9 + splash), FLOOR - 0.35 + speed.y * splash - 3.6 * splash ** 2, 0.5 + speed.z * splash);
      });
    };
  },
};
