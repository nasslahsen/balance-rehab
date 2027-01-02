import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry, Vector3 } from "three";

import { Dial, PLAY, bush, groundRing, glow, hills, paint, pine, solid, tree, water } from "./kit.js";
import { FLOOR, clouds, crowd, stand, swayDial } from "./stands.js";

// Standing on one leg, as a game: the board stands on a post in a pond, and a crocodile would like
// a shoe. It gets one when both feet stay down for too long.

const POND = -0.62;
const SECONDS_TO_BITE = 2.2;

export function crocodile() {
  const group = new Group();
  const green = paint("#57B65C", { roughness: 0.6 });
  const dark = paint("#3E9A4C", { roughness: 0.6 });
  const cream = paint("#F5E9B8", { roughness: 0.7 });
  const white = paint("#FFFFFF", { roughness: 0.4 });
  // The body lies in the water behind the head.
  group.add(solid(new SphereGeometry(0.34, 30, 22), green, { at: [0, -0.1, -0.55], size: [1, 0.72, 1.7] }));
  group.add(solid(new ConeGeometry(0.17, 0.9, 20), green, { at: [0, -0.08, -1.45], turn: [-Math.PI / 2, 0, 0], size: [1, 1, 0.75] }));
  for (let index = 0; index < 6; index += 1) group.add(solid(new ConeGeometry(0.065, 0.12, 12), dark, { at: [0, 0.16 - Math.abs(index - 1.5) * 0.028, -0.22 - index * 0.19] }));
  const head = new Group();
  const upper = new Group();
  const lower = new Group();
  upper.add(solid(new SphereGeometry(0.24, 28, 20), green, { at: [0, 0.03, 0], size: [1, 0.78, 1] }));
  upper.add(solid(new CapsuleGeometry(0.145, 0.42, 12, 24), green, { at: [0, 0.02, 0.36], turn: [Math.PI / 2, 0, 0], size: [1.08, 1, 0.62] }));
  for (const side of [-1, 1]) {
    upper.add(solid(new SphereGeometry(0.1, 22, 16), green, { at: [side * 0.115, 0.19, 0.03] }), solid(new SphereGeometry(0.077, 22, 16), white, { at: [side * 0.12, 0.215, 0.075] }), solid(new SphereGeometry(0.036, 14, 12), paint("#1D1A22", { roughness: 0.2 }), { at: [side * 0.115, 0.23, 0.14] }));
    upper.add(solid(new SphereGeometry(0.034, 14, 12), dark, { at: [side * 0.06, 0.11, 0.66] }));
    for (let index = 0; index < 5; index += 1) {
      upper.add(solid(new ConeGeometry(0.026, 0.07, 10), white, { at: [side * (0.135 - index * 0.008), -0.085, 0.2 + index * 0.1], turn: [Math.PI, 0, 0] }));
      if (index < 4) lower.add(solid(new ConeGeometry(0.024, 0.065, 10), white, { at: [side * (0.12 - index * 0.008), 0.035, 0.25 + index * 0.1] }));
    }
  }
  lower.add(solid(new CapsuleGeometry(0.14, 0.42, 12, 24), cream, { at: [0, -0.03, 0.33], turn: [Math.PI / 2, 0, 0], size: [1.05, 1, 0.45] }), solid(new SphereGeometry(0.115, 20, 14), paint("#FF7F86"), { at: [0, 0.012, 0.3], size: [0.9, 0.3, 2.1], cast: false }));
  lower.position.set(0, -0.08, 0);
  head.add(upper, lower);
  group.add(head);
  return { group, head, upper, lower };
}

function shoe() {
  const group = new Group();
  group.add(solid(new SphereGeometry(0.083, 30, 20), "#FFFFFF", { size: [0.95, 0.72, 1.5] }), solid(new SphereGeometry(0.083, 30, 20), "#FF7A45", { at: [0, -0.028, 0], size: [0.99, 0.26, 1.55] }));
  return group;
}

export const HUNGRY_CROCODILE = {
  sky: [[0, "#43B4F0"], [0.55, "#AEE4FB"], [0.85, "#F3FBE9"]],
  fog: ["#DDF5EE", 10, 40],
  light: { sun: "#FFF5E0", strength: 2.1, sky: "#F2FBFF", ground: "#C6EBCB", at: [2.2, 4.4, 4] },
  shirt: "#FF7A45",
  pitch: 0.2,
  host: { wear: "explorer", floor: -0.75 },
  frame: [[-1.25, -0.2], [1.25, -0.2], [0, -0.75], [-0.5, 1.98], [0.5, 1.98]].map(([x, y]) => new Vector3(x, y, 0)),
  adapt(posture, { view, body }) {
    const lifted = body.feet.left.lift > 0.05 || body.feet.right.lift > 0.05;
    const sway = view?.marker?.x ?? 0;
    for (const [name, side] of [["Left", 1], ["Right", -1]]) {
      const foot = posture.legs[name].ankle;
      if (foot.y > 0.12) foot.y = Math.max(foot.y, 0.3);
      if (lifted) posture.arms[name].tip.set(posture.hips.x + side * 0.54, posture.hips.y + 0.36 - side * sway * 0.35, 0.1);
    }
  },
  build({ scene, random, player }) {
    const board = stand(scene, "#FFFFFF");
    // The stand of the other games becomes a post in the pond.
    const plinth = scene.children.at(-1);
    plinth.scale.set(0.56, 1, 0.56);
    scene.add(solid(new CylinderGeometry(0.3, 0.34, 1.4, 32), "#C58B5A", { at: [0, FLOOR - 0.8, 0] }));
    for (const y of [-0.3, -0.46]) scene.add(solid(new TorusGeometry(0.315, 0.025, 10, 40), "#F2E3C2", { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }));
    const pond = water({ width: 34, depth: 15, deep: "#35B5DF", light: "#DFF8FF", flow: [0.03, 0.03], scale: 0.9 });
    pond.position.set(0, POND, 0);
    scene.add(pond);
    scene.add(solid(new CylinderGeometry(26, 26, 0.5, 90), "#7ED67A", { at: [0, FLOOR - 0.42, -30.2], cast: false }), solid(new CylinderGeometry(26.4, 26.4, 0.4, 90), "#F4DDA4", { at: [0, FLOOR - 0.49, -30.1], cast: false }));
    scene.add(hills({ z: -15, height: 1, rise: 0.6, color: "#7ED67A", top: "#B4EE9F", seed: 3 }), hills({ z: -21, height: 2.2, rise: 1, color: "#9BE3A6", top: "#CFF5CC", seed: 8 }));
    for (let index = 0; index < 14; index += 1) {
      const side = index % 2 ? 1 : -1;
      const one = [tree, bush, pine][index % 3](random);
      one.position.set(side * (2.9 + random() * 5.5), FLOOR - 0.1, -6.4 - random() * 4);
      scene.add(one);
    }
    for (const [x, z, size, bloom] of [[-1.9, -1.2, 0.5, true], [2.3, -1.9, 0.6, false], [-3.2, -2.9, 0.6, false], [1.7, 1.1, 0.36, true], [3.6, -3.3, 0.55, true]]) {
      const pad = solid(new CylinderGeometry(size, size, 0.03, 40, 1, false, 0.3, Math.PI * 2 - 0.55), "#58C06C", { at: [x, POND + 0.03, z], turn: [0, x, 0] });
      scene.add(pad);
      if (bloom) for (let index = 0; index < 8; index += 1) scene.add(solid(new SphereGeometry(0.1, 14, 10), "#FF9DB5", { at: [x + Math.sin(index * 0.785) * 0.09, POND + 0.12, z + Math.cos(index * 0.785) * 0.09], turn: [Math.cos(index * 0.785) * 0.7, 0, -Math.sin(index * 0.785) * 0.7], size: [0.5, 1, 0.5] }));
    }
    const drift = clouds(scene, random, [[-5, 3.2, -13, 1], [4.8, 3.7, -15, 1.2]]);
    const watch = crowd(scene, [[-2.5, -4.9, 2], [-1.4, -5.1, 8], [1.5, -5.1, 6], [2.6, -4.9, 9], [3.7, -5, 3]]);

    const croc = crocodile();
    croc.group.position.set(0.95, POND + 0.12, 0.55);
    scene.add(croc.group);
    const ripple = groundRing(0.94, 1, paint("#FFFFFF", { transparent: true, opacity: 0.6 }));
    scene.add(ripple);
    const loot = shoe();
    loot.position.set(0, 0.06, 0.5);
    loot.rotation.y = 1.2;
    loot.visible = false;
    croc.lower.add(loot);

    const ring = new Dial(0.5, PLAY.good, 0.03);
    ring.object.rotation.x = -Math.PI / 2;
    ring.object.position.y = 0.02;
    const edge = solid(new TorusGeometry(0.47, 0.014, 10, 64), glow(PLAY.target, 0.6), { at: [0, 0.01, 0], turn: [Math.PI / 2, 0, 0], cast: false });
    scene.add(ring.object, edge);
    const dial = swayDial(scene);
    const smooth = { x: 0, y: 0 };
    let side = 1;
    let down = 0;
    let taken = null;
    let lunge = 0;
    let holds = 0;
    let full = false;
    return ({ view, body, time, dt, halfWidth }) => {
      const zone = view?.kind === "zone" ? view : { centre: { x: 0, y: 0 }, radius: 0.25, marker: null, inside: false };
      const share = 1 - Math.exp(-dt / 0.08);
      smooth.x += ((zone.marker?.x ?? 0) - smooth.x) * share;
      smooth.y += ((zone.marker?.y ?? 0) - smooth.y) * share;
      board.plate.rotation.set(-smooth.y * 0.22, 0, -smooth.x * 0.22);
      dial({ ...zone, marker: zone.marker ? smooth : null, halfWidth, dt });
      const tone = zone.inside ? PLAY.good : PLAY.target;
      edge.material.color.set(tone);
      edge.material.emissive.set(tone);
      ring.set(zone.holdProgress ?? 0);
      pond.time.value = time;
      drift(time);
      const done = (zone.holdProgress ?? 0) >= 1;
      if (done && !full) {
        holds += 1;
        player.cheer(1.3);
      }
      full = done;
      watch({ time, dt, hits: holds });

      // The patient's left foot is the one at the left of the picture.
      const lifted = body && (body.feet.left.lift > 0.05 ? -1 : body.feet.right.lift > 0.05 ? 1 : 0);
      if (lifted) side = lifted;
      down = view && body && !lifted ? down + dt : 0;
      const name = side > 0 ? "Left" : "Right";
      if (down > SECONDS_TO_BITE && !taken) {
        taken = name;
        lunge = 1;
        player.limbs[name].boot.visible = false;
      } else if (lifted && taken) {
        player.limbs[taken].boot.visible = true;
        taken = null;
      }
      loot.visible = Boolean(taken);
      lunge = Math.max(0, lunge - dt * 1.6);
      const near = lifted ? 1 : 0.55;
      const goal = new Vector3(side * (1.02 - 0.12 * near - 0.3 * lunge), POND + 0.13 + 0.05 * Math.sin(time * 1.6) + 0.22 * near + 0.1 * lunge, 0.62 - 0.1 * near);
      croc.group.position.lerp(goal, 1 - Math.exp(-dt / 0.28));
      const wanted = Math.atan2(side * 0.12 - croc.group.position.x, 0.02 - croc.group.position.z + 0.35);
      croc.group.rotation.y += Math.atan2(Math.sin(wanted - croc.group.rotation.y), Math.cos(wanted - croc.group.rotation.y)) * Math.min(1, dt * 5);
      croc.group.rotation.x = -0.14 * near;
      // It snaps at the lifted foot, and never reaches it.
      const snap = taken ? 0.18 : lifted ? 0.12 + 0.5 * Math.abs(Math.sin(time * 3.1)) ** 1.6 : 0.1;
      croc.upper.rotation.x = -snap;
      croc.lower.rotation.x = snap * 0.35;
      const spread = (time * 0.55) % 1;
      ripple.position.set(croc.group.position.x, POND + 0.02, croc.group.position.z - 0.2);
      ripple.scale.setScalar(0.4 + spread * 0.55);
      ripple.material.opacity = 0.6 * (1 - spread);
    };
  },
};
