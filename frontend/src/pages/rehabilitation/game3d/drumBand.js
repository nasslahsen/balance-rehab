import { BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Buddy, PEOPLE } from "./buddy.js";
import { handSuccess, handTargets, lookAtTarget } from "./handTargets.js";
import { PLAY, flat, glow, groundRing, paint, solid } from "./kit.js";
import { crowdPosture } from "./postures.js";
import { FLOOR, stand } from "./stands.js";

// Reaching, as a game: drums and cymbals appear around the player. Every one that is hit keeps the
// band playing, and another musician jumps in for every second hit.

const NOTES = ["#FF6F91", "#FFC93C", "#5AB8EC", "#62C77A", "#B08CF0"];

export function drum(radius, color) {
  const group = new Group();
  const shell = paint(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.15 });
  const chrome = paint("#FFD45C", { roughness: 0.25, metalness: 0.25 });
  group.add(solid(new CylinderGeometry(radius * 0.95, radius * 0.95, radius * 1.1, 44), shell, { turn: [Math.PI / 2, 0, 0], at: [0, 0, -radius * 0.5] }));
  group.add(solid(new CylinderGeometry(radius * 0.96, radius * 0.96, 0.02, 44), paint("#FFE3BD"), { turn: [Math.PI / 2, 0, 0], at: [0, 0, radius * 0.07] }));
  for (const z of [0.06, -1.05]) group.add(solid(new TorusGeometry(radius * 0.96, radius * 0.075, 12, 48), chrome, { at: [0, 0, radius * z] }));
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    group.add(solid(new CapsuleGeometry(radius * 0.045, radius * 0.8, 6, 10), chrome, { at: [Math.cos(angle) * radius, Math.sin(angle) * radius, -radius * 0.5], turn: [Math.PI / 2, 0, 0] }));
  }
  group.add(solid(new SphereGeometry(radius * 0.42, 28, 14), flat(color), { at: [0, 0, radius * 0.07 + 0.01], size: [1, 1, 0.05], cast: false }));
  return group;
}

export function cymbal(radius) {
  const group = new Group();
  const profile = [[0, 0.24], [0.2, 0.2], [0.27, 0.1], [0.6, 0.05], [1.05, 0]].map(([x, y]) => new Vector2(x * radius, y * radius));
  const brass = paint("#FFC93C", { roughness: 0.22, metalness: 0.3, side: 2, emissive: "#FFB020", emissiveIntensity: 0.25 });
  group.add(solid(new LatheGeometry(profile, 48), brass, { turn: [Math.PI / 2, 0, 0] }));
  for (const share of [0.45, 0.65, 0.85]) group.add(solid(new TorusGeometry(radius * share, 0.0035, 6, 48), "#D99218", { at: [0, 0, radius * (0.085 - share * 0.06) + 0.006], cast: false }));
  return group;
}

function note(color) {
  const group = new Group();
  const ink = glow(color, 0.35);
  group.add(solid(new SphereGeometry(0.07, 18, 14), ink, { size: [1.25, 0.9, 0.7], turn: [0, 0, 0.35] }), solid(new CapsuleGeometry(0.014, 0.25, 6, 10), ink, { at: [0.072, 0.15, 0] }), solid(new CapsuleGeometry(0.02, 0.09, 6, 10), ink, { at: [0.11, 0.25, 0], turn: [0, 0, 0.75] }));
  group.visible = false;
  return group;
}

function guitar(color) {
  const group = new Group();
  const body = paint(color, { roughness: 0.3 });
  group.add(solid(new SphereGeometry(0.17, 26, 18), body, { at: [-0.12, 0, 0], size: [1, 1, 0.3] }), solid(new SphereGeometry(0.13, 26, 18), body, { at: [0.06, 0, 0], size: [1, 1, 0.34] }));
  group.add(solid(new CylinderGeometry(0.045, 0.045, 0.012, 24), "#3A2A20", { at: [0.0, 0, 0.05], turn: [Math.PI / 2, 0, 0] }));
  group.add(solid(new RoundedBoxGeometry(0.46, 0.045, 0.035, 3, 0.012), "#7A4B2B", { at: [0.36, 0, 0.02] }), solid(new RoundedBoxGeometry(0.12, 0.075, 0.035, 3, 0.012), "#7A4B2B", { at: [0.63, 0, 0.02] }));
  return group;
}

function trumpet() {
  const group = new Group();
  const brass = paint("#FFC93C", { roughness: 0.2, metalness: 0.35, side: 2 });
  group.add(solid(new CylinderGeometry(0.014, 0.014, 0.42, 14), brass, { turn: [Math.PI / 2, 0, 0], at: [0, 0, 0.2] }), solid(new ConeGeometry(0.095, 0.17, 30, 1, true), brass, { turn: [-Math.PI / 2, 0, 0], at: [0, 0, 0.47] }), solid(new TorusGeometry(0.05, 0.012, 10, 26), brass, { at: [0, -0.055, 0.2], turn: [0, Math.PI / 2, 0], size: [1.6, 1, 1] }));
  for (const z of [0.15, 0.2, 0.25]) group.add(solid(new CapsuleGeometry(0.012, 0.05, 6, 10), "#FFFFFF", { at: [0, 0.035, z] }));
  return group;
}

function keyboard() {
  const group = new Group();
  group.add(solid(new RoundedBoxGeometry(1, 0.08, 0.3, 4, 0.03), "#3E5BD0", { at: [0, 0.64, 0] }), solid(new BoxGeometry(0.92, 0.02, 0.16), "#FFFFFF", { at: [0, 0.69, -0.04] }));
  for (let index = 0; index < 11; index += 1) if (index % 7 !== 2 && index % 7 !== 6) group.add(solid(new BoxGeometry(0.035, 0.025, 0.09), "#22263A", { at: [-0.4 + index * 0.08, 0.705, -0.02], cast: false }));
  for (const side of [-1, 1]) group.add(solid(new CapsuleGeometry(0.022, 0.72, 6, 10), "#FFFFFF", { at: [side * 0.1, 0.3, 0], turn: [0, 0, side * 0.75] }));
  return group;
}

export const DRUM_BAND = {
  sky: [[0, "#5B4BD6"], [0.5, "#9A6BE8"], [0.85, "#FF9DB5"]],
  fog: ["#C58BE0", 12, 40],
  light: { sun: "#FFF4E6", strength: 2, sky: "#F6F0FF", ground: "#FFD3DF", at: [2, 4.6, 4] },
  shirt: "#FF7A45",
  success: handSuccess,
  look: lookAtTarget,
  host: { wear: "drummer", floor: -0.21 },
  build({ scene }) {
    stand(scene, "#FFFFFF");
    // The stage: boards, a round wall of light and curtains.
    scene.add(solid(new CylinderGeometry(5.4, 5.6, 0.5, 90), "#F7C98B", { at: [0, FLOOR - 0.34, -1.6], cast: false }));
    scene.add(groundRing(5.1, 5.32, paint("#FF7A45")));
    scene.children.at(-1).position.set(0, FLOOR - 0.08, -1.6);
    scene.add(solid(new CylinderGeometry(30, 30, 0.2, 60), "#8F6BE0", { at: [0, FLOOR - 0.75, -6], cast: false }));
    const lights = [];
    for (let ring = 0; ring < 4; ring += 1) {
      scene.add(solid(new TorusGeometry(1.5 + ring * 0.95, 0.24, 18, 70, Math.PI), paint(["#FFC93C", "#FF8A5C", "#FF6F91", "#B08CF0"][ring]), { at: [0, FLOOR - 0.1, -5.6 - ring * 0.25] }));
      for (let index = 0; index <= 8 + ring * 3; index += 1) {
        const angle = (index / (8 + ring * 3)) * Math.PI;
        const bulb = solid(new SphereGeometry(0.06, 12, 10), glow("#FFF8DC", 1), { at: [Math.cos(angle) * (1.5 + ring * 0.95), FLOOR - 0.1 + Math.sin(angle) * (1.5 + ring * 0.95), -5.35 - ring * 0.25], cast: false });
        scene.add(bulb);
        lights.push({ bulb, phase: ring * 1.2 + index * 0.7 });
      }
    }
    for (const side of [-1, 1]) for (let index = 0; index < 7; index += 1) scene.add(solid(new CapsuleGeometry(0.34, 6, 10, 20), paint(index % 2 ? "#F0506E" : "#FF6F86", { roughness: 0.9 }), { at: [side * (4.7 + index * 0.52), 2.1, -4.6 + index * 0.25] }));

    const play = {
      guitar: (pose, time) => {
        pose.arms.Left.tip.set(0.42, 0.78, 0.26);
        pose.arms.Right.tip.set(-0.14, 0.62 + Math.sin(time * 16) * 0.05, 0.32);
      },
      trumpet: (pose, time) => {
        pose.arms.Left.tip.set(0.07, 1.14 + Math.sin(time * 8) * 0.02, 0.42);
        pose.arms.Right.tip.set(-0.07, 1.12 + Math.sin(time * 8) * 0.02, 0.5);
      },
      keys: (pose, time) => {
        pose.arms.Left.tip.set(0.24 + Math.sin(time * 5) * 0.07, 0.76 + Math.abs(Math.sin(time * 9)) * 0.05, 0.42);
        pose.arms.Right.tip.set(-0.24 + Math.cos(time * 4) * 0.07, 0.76 + Math.abs(Math.cos(time * 9)) * 0.05, 0.42);
      },
      shaker: (pose, time) => {
        pose.arms.Left.tip.set(0.36, 1 + Math.sin(time * 15) * 0.1, 0.3);
        pose.arms.Right.tip.set(-0.36, 1 + Math.cos(time * 15) * 0.1, 0.3);
      },
    };
    const band = [[-2.1, -2.5, 9, "keys"], [2.1, -2.5, 4, "guitar"], [-1.15, -3.4, 7, "trumpet"], [1.2, -3.4, 5, "shaker"], [-3.2, -3.1, 1, "guitar"]].map(([x, z, who, kind], index) => {
      const one = new Buddy({ ...PEOPLE[who], seed: who });
      one.object.position.set(x, FLOOR - 0.08, z);
      one.object.rotation.y = -x * 0.1;
      if (kind === "guitar") {
        const made = guitar(index === 1 ? "#FF5D73" : "#36B8F0");
        made.position.set(-0.02, 0.22, 0.2);
        made.rotation.set(0, 0, 0.32);
        one.body.add(made);
      } else if (kind === "trumpet") {
        const made = trumpet();
        made.position.set(0, -0.11, 0.24);
        one.head.add(made);
      } else if (kind === "keys") {
        const made = keyboard();
        made.position.z = 0.46;
        one.object.add(made);
      } else for (const name of ["Left", "Right"]) one.limbs[name].hand.add(solid(new SphereGeometry(0.075, 20, 14), "#FFC93C", { at: [0, 0.12, 0.05], size: [0.9, 1.25, 0.9] }));
      scene.add(one.object);
      return { one, kind, joins: index < 2 ? 0 : (index - 1) * 2, here: index < 2 ? 1 : 0, z };
    });
    const notes = Array.from({ length: 12 }, (_, index) => {
      const one = note(NOTES[index % 5]);
      scene.add(one);
      return { one, age: 9, from: new Vector3(), drift: 0 };
    });
    let next = 0;
    let before = 0;
    let beat = 0;
    const targets = handTargets({
      scene,
      ring: 1.35,
      spin: false,
      make: (target, radius) => {
        const number = Number(String(target.id).split("-").at(-1)) || 0;
        const made = number % 3 === 2 ? cymbal(radius * 1.05) : drum(radius * 0.95, target.hand ? PLAY[target.hand] : NOTES[number % 5]);
        // A crossing target shows which hand it is for.
        if (target.hand) made.add(solid(new TorusGeometry(radius * 1.12, 0.022, 10, 56), glow(PLAY[target.hand], 0.6), { cast: false }));
        return made;
      },
    });
    return (state) => {
      const { time, dt, hits } = state;
      if (hits > before) beat = 1.6;
      beat = Math.max(0, beat - dt);
      lights.forEach(({ bulb, phase }) => (bulb.material.emissiveIntensity = 0.5 + 0.9 * Math.max(0, Math.sin(time * 5 - phase))));
      for (const player of band) {
        player.here += ((hits >= player.joins ? 1 : 0) - player.here) * Math.min(1, dt * 4);
        player.one.object.visible = player.here > 0.02;
        player.one.object.scale.setScalar(Math.max(0.01, player.here));
        if (hits > before) player.one.cheer(1.4);
        const pose = crowdPosture({ time, seed: player.one.seed });
        // Everyone moves on the beat.
        const bounce = Math.abs(Math.sin(time * 4.4)) * (0.02 + 0.035 * Math.min(1, beat));
        pose.hips.y += bounce - 0.03;
        pose.head.side = Math.sin(time * 4.4) * 0.14;
        play[player.kind](pose, time);
        player.one.pose(pose, dt, time);
      }
      if (hits > before) {
        for (let index = 0; index < 4; index += 1) {
          const item = notes[next % notes.length];
          next += 1;
          item.age = -index * 0.12;
          item.from.set((index % 2 ? 1 : -1) * (1.3 + (index % 3) * 0.5), 1.5, -1.6);
          item.drift = (index - 1.5) * 0.25;
        }
      }
      before = hits;
      for (const item of notes) {
        item.age += dt;
        const share = item.age / 1.8;
        item.one.visible = share > 0 && share < 1;
        if (!item.one.visible) continue;
        item.one.position.copy(item.from).add(new Vector3(item.drift * share + Math.sin(item.age * 5) * 0.08, share * 1.1, 0));
        item.one.scale.setScalar(Math.min(1, share * 8, (1 - share) * 4) * 1.35);
        item.one.rotation.z = Math.sin(item.age * 4) * 0.2;
      }
      targets.update(state);
    };
  },
};
