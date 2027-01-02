import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry, Vector3 } from "three";

import { Buddy, PEOPLE } from "./buddy.js";
import { Dial, PLAY, balanceBoard, cloud, flat, glow, mountain, paint, solid, water } from "./kit.js";
import { crowdPosture } from "./postures.js";

// Weight shift, as a game: the player stands in the middle of an iceberg. A lean tips the ice, and
// the penguins slide to where the weight is; they eat the fish while the patient holds it there.

const METRES = 2.35;
const onIce = (point) => new Vector3(point.x * METRES, 0, -point.y * METRES);
const CLUSTER = [[0, 0], [0.38, 0.14], [-0.36, 0.2], [0.18, -0.38], [-0.24, -0.34]];

export function penguin(size) {
  const group = new Group();
  const body = new Group();
  const navy = paint("#2C3E63", { roughness: 0.5 });
  const white = paint("#FFFFFF", { roughness: 0.6 });
  const orange = paint("#FF9A2E", { roughness: 0.5 });
  body.add(solid(new SphereGeometry(0.2, 32, 24), navy, { at: [0, 0.25, 0], size: [1, 1.25, 0.95] }));
  body.add(solid(new SphereGeometry(0.17, 28, 20), white, { at: [0, 0.22, 0.055], size: [0.95, 1.2, 0.95] }));
  body.add(solid(new SphereGeometry(0.155, 32, 24), navy, { at: [0, 0.52, 0] }));
  for (const side of [-1, 1]) {
    body.add(solid(new SphereGeometry(0.078, 20, 16), white, { at: [side * 0.06, 0.52, 0.098], size: [1, 1.15, 0.72] }));
    body.add(solid(new SphereGeometry(0.026, 14, 12), paint("#1D1A22", { roughness: 0.2 }), { at: [side * 0.062, 0.535, 0.15] }));
    const wing = solid(new SphereGeometry(0.12, 20, 14), navy, { at: [side * 0.2, 0.28, 0], turn: [0, 0, side * 0.45], size: [0.32, 1.15, 0.7] });
    body.add(wing);
    body.add(solid(new SphereGeometry(0.075, 18, 12), orange, { at: [side * 0.085, 0.015, 0.06], size: [0.95, 0.35, 1.35] }));
  }
  body.add(solid(new ConeGeometry(0.036, 0.1, 16), orange, { at: [0, 0.475, 0.18], turn: [Math.PI / 2, 0, 0] }));
  group.add(body);
  group.scale.setScalar(size);
  return { group, body };
}

function fish(color) {
  const group = new Group();
  const skin = paint(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.15 });
  group.add(solid(new SphereGeometry(0.13, 26, 18), skin, { size: [1.5, 0.8, 0.5] }));
  group.add(solid(new ConeGeometry(0.1, 0.15, 4), skin, { at: [-0.235, 0, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.3] }));
  for (const side of [-1, 1]) group.add(solid(new SphereGeometry(0.022, 12, 10), "#1D1A22", { at: [0.12, 0.025, side * 0.052] }));
  return group;
}

export function iceShape(radius, top, depth) {
  const group = new Group();
  const geometry = new CylinderGeometry(radius, radius * 0.72, depth, 26, 3);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    const angle = Math.atan2(position.getZ(index), position.getX(index));
    const wave = 1 + 0.045 * Math.sin(angle * 3 + 1) + 0.03 * Math.sin(angle * 5);
    position.setX(index, position.getX(index) * wave);
    position.setZ(index, position.getZ(index) * wave);
  }
  geometry.computeVertexNormals();
  group.add(solid(geometry, paint("#8FDCF7", { roughness: 0.35 }), { at: [0, -depth / 2 - 0.03, 0] }));
  const snow = solid(geometry.clone(), paint(top, { roughness: 0.9 }), { at: [0, -0.06, 0], size: [1.012, 0.12 / depth, 1.012] });
  group.add(snow);
  return group;
}

export const PENGUIN_ICEBERG = {
  sky: [[0, "#4DB4F2"], [0.55, "#B5E5FF"], [0.9, "#F2FBFF"]],
  fog: ["#DDF3FF", 14, 46],
  light: { sun: "#FFF6E6", strength: 2.1, sky: "#EFF9FF", ground: "#CDEBFA", at: [-3, 6, 4] },
  shirt: "#FF7A45",
  pitch: 0.34,
  host: { wear: "winter", floor: 0.4, leg: 2.4 },
  size: 0.86,
  look: new Vector3(0, 0.2, 0),
  frame: [[-2.7, 0, 0], [2.7, 0, 0], [0, -0.1, 2.6], [-1, 2.2, -1], [1, 2.2, -1]].map((point) => new Vector3(...point)),
  place: (view) => view.markers[0]?.point,
  // The player stays in the middle: only the lean shows.
  toWorld: () => new Vector3(),
  success: (before) => (before?.targets?.[0] ? { point: onIce(before.targets[0].point).setY(1), color: PLAY.target } : null),
  build({ scene, random, rider }) {
    rider.add(balanceBoard(0.4));
    const sea = water({ width: 80, depth: 60, deep: "#2FB3E6", light: "#E4FAFF", flow: [0.03, 0.04], scale: 0.6 });
    sea.position.set(0, -0.75, -16);
    scene.add(sea);
    const berg = new Group();
    berg.add(iceShape(2.75, "#DCEFF8", 1.3));
    for (const [x, z, size, turn] of [[-1.4, 0.9, 0.55, 0.4], [1.1, 1.5, 0.4, 1.2], [1.5, -1.1, 0.5, 2], [-0.8, -1.8, 0.45, 0.1]]) berg.add(solid(new SphereGeometry(size, 30, 12), paint("#BFE4F5", { roughness: 0.3 }), { at: [x, -0.006, z], turn: [0, turn, 0], size: [1.3, 0.018, 0.62], cast: false }));
    scene.add(berg);
    for (const [x, z, radius, height] of [[-9, -17, 3.6, 4.2], [-3.4, -21, 3.4, 3], [4, -20, 3.8, 3.8], [10.5, -17, 4, 4.6]]) {
      const one = mountain(random, { radius, height, low: "#8CCDEB", high: "#DDF4FF", snow: "#FFFFFF" });
      one.position.set(x, height / 2 - 1, z);
      scene.add(one);
    }
    const floats = [];
    const fans = [];
    for (const [x, z, radius, who] of [[-4.9, -3.6, 1.05, [1, 3]], [4.9, -3.7, 1.05, [7, 6]], [-5.6, 1.2, 0.7, []], [5.7, 1.4, 0.75, []], [0.4, -6.6, 0.95, [9]]]) {
      const floe = iceShape(radius, "#E3F2F9", 0.6);
      floe.position.set(x, -0.5, z);
      who.forEach((id, index) => {
        const fan = new Buddy({ ...PEOPLE[id], seed: id });
        fan.object.position.set((index - (who.length - 1) / 2) * 0.85, 0.01, 0);
        fan.object.rotation.y = Math.atan2(-x, -z + 5) * 0.8;
        floe.add(fan.object);
        fans.push(fan);
      });
      if (!who.length) {
        const lone = penguin(1.1);
        lone.group.rotation.y = Math.atan2(-x, 5);
        floe.add(lone.group);
      }
      scene.add(floe);
      floats.push(floe);
    }
    // An igloo at the back of the ice.
    const igloo = new Group();
    igloo.add(solid(new SphereGeometry(0.72, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), paint("#F4FBFF")), solid(new CapsuleGeometry(0.3, 0.3, 10, 24), paint("#FFFFFF"), { at: [0, 0.1, 0.62], turn: [Math.PI / 2, 0, 0] }), solid(new SphereGeometry(0.215, 24, 16), flat("#3C6E93"), { at: [0, 0.12, 1.0], size: [1, 1, 0.4], cast: false }));
    for (const y of [0.22, 0.44]) igloo.add(solid(new TorusGeometry(Math.sqrt(0.72 ** 2 - y ** 2) + 0.002, 0.008, 8, 48), "#BFE3F4", { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], cast: false }));
    igloo.position.set(-7.2, -0.35, -7.6);
    const shelf = iceShape(1.7, "#FFFFFF", 0.7);
    shelf.position.set(-7.2, -0.35, -7.2);
    scene.add(shelf, igloo);
    const puffs = [[-6, 4.6, -18, 1.4], [5.5, 5, -19, 1.6]].map(([x, y, z, size]) => {
      const one = cloud(random);
      one.position.set(x, y, z);
      one.scale.setScalar(size);
      scene.add(one);
      return { one, x };
    });

    const colony = CLUSTER.map(([x, z], index) => {
      const one = penguin(index === 0 ? 1.15 : 0.85 + random() * 0.2);
      berg.add(one.group);
      return { ...one, offset: new Vector3(x, 0, z), at: new Vector3(x, 0, z), speed: new Vector3(), facing: 0, slide: 0, lag: 0.06 + index * 0.035 };
    });
    const meals = new Map();
    const makeMeal = (target) => {
      const group = new Group();
      const radius = target.radius * METRES;
      const tone = target.centre ? "#5AB8EC" : PLAY.target;
      const pad = solid(new CylinderGeometry(radius, radius, 0.02, 56), paint(tone, { transparent: true, opacity: 0.4 }), { at: [0, 0.012, 0], cast: false });
      const rim = solid(new TorusGeometry(radius, 0.04, 12, 72), glow(tone, 0.35), { at: [0, 0.03, 0], turn: [Math.PI / 2, 0, 0], cast: false });
      const dial = new Dial(radius * 1.12, PLAY.good, 0.06);
      dial.object.rotation.x = -Math.PI / 2;
      dial.object.position.y = 0.04;
      dial.object.visible = !target.centre;
      group.add(pad, rim, dial.object);
      const food = target.centre ? [] : ["#FF7A6B", "#FF9A2E", "#FF6F91", "#FFB648"].map((color, index) => {
        const one = fish(color);
        const angle = index * 1.6 + 0.4;
        one.position.set(Math.sin(angle) * radius * 0.5, 0.11, Math.cos(angle) * radius * 0.5);
        one.rotation.set(0, angle, 0.1);
        one.userData.y = 0.11;
        group.add(one);
        return one;
      });
      group.position.copy(onIce(target.point));
      berg.add(group);
      return { group, dial, food, age: 0 };
    };

    const tilt = { x: 0, y: 0 };
    let cheer = 0;
    let before = 0;
    return ({ view, time, dt, steer, hits }) => {
      if (hits > before) {
        cheer = 1.5;
        fans.forEach((fan) => fan.cheer(1.5));
      }
      before = hits;
      cheer = Math.max(0, cheer - dt);
      fans.forEach((fan) => fan.pose(crowdPosture({ time, seed: fan.seed, cheer: Math.min(1, cheer * 4) }), dt, time));
      sea.time.value = time;
      puffs.forEach(({ one, x }, index) => (one.position.x = x + Math.sin(time * 0.06 + index) * 0.8));
      floats.forEach((floe, index) => {
        floe.position.y = -0.5 + Math.sin(time * 0.9 + index * 1.7) * 0.04;
        floe.rotation.z = Math.sin(time * 0.7 + index) * 0.03;
      });
      const share = 1 - Math.exp(-dt / 0.15);
      tilt.x += (steer.x - tilt.x) * share;
      tilt.y += (steer.y - tilt.y) * share;
      berg.rotation.set(-tilt.y * 0.17, 0, -tilt.x * 0.17);
      rider.position.y = 0.05;

      // Near the middle the penguins stand around the player.
      const spot = onIce(steer);
      const spread = Math.max(0, 1 - spot.length() / 1.3);
      for (const bird of colony) {
        const outward = bird.offset.clone();
        if (outward.lengthSq() < 0.01) outward.set(0, 0, 0.4);
        const goal = spot.clone().add(bird.offset).lerp(spot.clone().add(outward.setLength(0.95)), spread);
        const last = bird.at.clone();
        bird.at.lerp(goal, 1 - Math.exp(-dt / (0.1 + bird.lag)));
        bird.speed.lerp(bird.at.clone().sub(last).divideScalar(dt), 1 - Math.exp(-dt / 0.12));
        const fast = bird.speed.length();
        if (fast > 0.25) {
          const wanted = Math.atan2(bird.speed.x, bird.speed.z);
          bird.facing += Math.atan2(Math.sin(wanted - bird.facing), Math.cos(wanted - bird.facing)) * Math.min(1, dt * 9);
        } else bird.facing += Math.atan2(Math.sin(-bird.facing), Math.cos(-bird.facing)) * Math.min(1, dt * 2.5);
        bird.slide += (Math.min(1, Math.max(0, (fast - 0.7) * 1.5)) - bird.slide) * Math.min(1, dt * 7);
        const hop = Math.abs(Math.sin(time * 7 + bird.lag * 60)) * (cheer > 0 ? 0.12 : 0) * (1 - bird.slide);
        bird.group.position.set(bird.at.x, hop + 0.12 * bird.slide, bird.at.z);
        bird.group.rotation.set(0, bird.facing, 0);
        // On the belly when it slides, rocking from foot to foot otherwise.
        bird.body.rotation.set(bird.slide * 1.35, 0, Math.sin(time * 6 + bird.lag * 50) * 0.09 * (1 - bird.slide));
      }

      const live = new Set();
      for (const target of view?.targets ?? []) {
        live.add(target.id);
        if (!meals.has(target.id)) meals.set(target.id, makeMeal(target));
        const meal = meals.get(target.id);
        meal.age += dt;
        meal.group.scale.setScalar(1 - (1 - Math.min(1, meal.age / 0.3)) ** 3);
        meal.dial.set(target.progress);
        meal.food.forEach((one, index) => {
          one.scale.setScalar(Math.max(0.001, 1 - Math.max(0, target.progress * 4.4 - index)));
          one.position.y = one.userData.y + Math.abs(Math.sin(time * 5 + index * 2)) * 0.07;
        });
      }
      for (const [id, { group }] of meals) {
        if (live.has(id)) continue;
        berg.remove(group);
        meals.delete(id);
      }
    };
  },
};
