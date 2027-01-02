import { BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, LatheGeometry, MathUtils, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";

import { Buddy, PEOPLE } from "./buddy.js";
import { groundRing, hills, paint, solid, water } from "./kit.js";
import { crowdPosture } from "./postures.js";
import { FLOOR, clouds, crowd, stand, swayDial } from "./stands.js";

// Standing still, as a game: the player carries a plate on the head, and the cook throws one more
// pancake on it for every few seconds of steady standing. The tower leans with the sway of the
// body; after a longer sway the top pancake slides off.

const SECONDS_PER_PANCAKE = 2.4;
const SECONDS_TO_LOSE = 1.2;
const FLIGHT = 0.85;
export const THICK = 0.05;
const MOST = 16;
const COOK = new Vector3(-1.5, FLOOR, -0.95);

export function pancake(random) {
  const radius = 0.235 + random() * 0.025;
  const rim = THICK / 2;
  const side = [[0, -rim], [radius - rim, -rim], [radius - rim * 0.3, -rim * 0.7], [radius, 0], [radius - rim * 0.3, rim * 0.7], [radius - rim, rim], [0, rim]].map(([x, y]) => new Vector2(x, y));
  const one = new Group();
  one.add(solid(new LatheGeometry(side, 44), paint("#F7CE7E", { roughness: 0.8 })));
  for (const y of [-1, 1]) one.add(solid(new CylinderGeometry(radius * 0.87, radius * 0.87, 0.004, 44), paint("#D98F3F", { roughness: 0.75 }), { at: [0, y * rim, 0], cast: false }));
  return one;
}

/** Butter and syrup, always on the top pancake. */
export function topping() {
  const group = new Group();
  const syrup = paint("#A8501C", { roughness: 0.12 });
  group.add(solid(new SphereGeometry(0.16, 36, 12), syrup, { size: [1, 0.07, 0.92] }));
  for (const [angle, length] of [[0.2, 0.05], [1.3, 0.09], [2.5, 0.06], [3.7, 0.1], [5, 0.07]]) {
    group.add(solid(new SphereGeometry(0.05, 20, 12), syrup, { at: [Math.sin(angle) * 0.17, 0, Math.cos(angle) * 0.17], turn: [0, angle, 0], size: [0.8, 0.16, 2] }));
    group.add(solid(new CapsuleGeometry(0.02, length, 8, 14), syrup, { at: [Math.sin(angle) * 0.247, -0.01 - length / 2, Math.cos(angle) * 0.247] }));
  }
  group.add(solid(new BoxGeometry(0.085, 0.045, 0.085), paint("#FFF0A3", { roughness: 0.35 }), { at: [0, 0.03, 0], turn: [0, 0.5, 0] }));
  return group;
}

function parasol(color) {
  const group = new Group();
  group.add(solid(new CylinderGeometry(0.03, 0.03, 2.1, 14), "#FFFFFF", { at: [0, 1.05, 0] }));
  for (let index = 0; index < 8; index += 1) group.add(solid(new ConeGeometry(1, 0.42, 8, 1, true, (index / 8) * Math.PI * 2, Math.PI / 4), paint(index % 2 ? "#FFFFFF" : color, { side: 2, roughness: 0.8 }), { at: [0, 2.15, 0] }));
  group.add(solid(new SphereGeometry(0.05, 16, 12), color, { at: [0, 2.38, 0] }));
  group.add(solid(new CylinderGeometry(0.45, 0.45, 0.05, 40), "#FFFFFF", { at: [0, 0.68, 0] }), solid(new CylinderGeometry(0.22, 0.26, 0.05, 30), "#FFFFFF", { at: [0, 0.02, 0] }));
  return group;
}

export const PANCAKE_TOWER = {
  sky: [[0, "#58B9F5"], [0.5, "#B4E4FF"], [0.78, "#FFF3DC"]],
  fog: ["#E4F5FF", 12, 46],
  light: { sun: "#FFF4E0", strength: 2.1, sky: "#F2FAFF", ground: "#FFE3C4", at: [2.4, 4.4, 4] },
  shirt: "#FF7A45",
  tail: "low",
  pitch: 0.1,
  host: { wear: "cook" },
  // The tower needs room above the head.
  frame: [[-1.2, 0.1], [1.2, 0.1], [0, -0.2], [-0.5, 2.55], [0.5, 2.55]].map(([x, y]) => new Vector3(x, y, 0)),
  /** The arms go out like those of a tightrope walker, and work against the sway. */
  adapt(posture, { view }) {
    const sway = MathUtils.clamp(view?.marker?.x ?? 0, -1, 1);
    for (const [name, side] of [["Left", 1], ["Right", -1]]) {
      posture.arms[name].tip.set(posture.hips.x + side * 0.56, posture.hips.y + 0.33 - side * sway * 0.4, 0.1);
      posture.arms[name].pole.set(side * 0.2, -1, -0.3);
    }
    posture.head.side *= 0.4;
    posture.focus = Boolean(view?.marker) && !view.inside;
  },
  build({ scene, random, player }) {
    const board = stand(scene, "#FFFFFF");
    // A terrace by the sea.
    for (let x = -7; x <= 7; x += 1) for (let z = -5; z <= 3; z += 1) scene.add(solid(new BoxGeometry(0.99, 0.06, 0.99), (x + z) % 2 ? "#FFFFFF" : "#BFE7F8", { at: [x, FLOOR - 0.13, z - 0.3], cast: false }));
    scene.add(groundRing(0.98, 1.06, paint("#FF7A45")));
    scene.children.at(-1).position.y = FLOOR - 0.09;
    const sea = water({ width: 70, depth: 30, deep: "#3DBBE8", light: "#E4FAFF", flow: [0.04, 0.03], scale: 0.7 });
    sea.position.set(0, FLOOR - 0.5, -21);
    scene.add(sea);
    scene.add(hills({ z: -34, height: 0.9, rise: 1.5, color: "#8FD8A0", top: "#C9F2C4", seed: 2 }));
    for (let x = -7.5; x <= 7.5; x += 0.75) scene.add(solid(new CapsuleGeometry(0.055, 0.55, 8, 14), "#FFFFFF", { at: [x, 0.2, -5.9] }));
    scene.add(solid(new CapsuleGeometry(0.06, 15.5, 8, 14), "#FFFFFF", { at: [0, 0.55, -5.9], turn: [0, 0, Math.PI / 2] }));
    for (const [x, z, color] of [[-3.5, -4.3, "#FF7A6B"], [3.3, -3.9, "#FFC93C"]]) {
      const one = parasol(color);
      one.position.set(x, FLOOR - 0.1, z);
      one.scale.setScalar(1.15);
      scene.add(one);
    }
    const drift = clouds(scene, random, [[-5, 3.4, -14, 1], [4.6, 3.9, -16, 1.2], [0.4, 5.2, -20, 1.5]]);
    const watch = crowd(scene, [[1.75, -2.7, 7], [2.75, -3, 6], [-2.9, -3.1, 4], [3.9, -2.8, 8]]);

    // The cook at the griddle.
    const cook = new Buddy({ ...PEOPLE[2], shirt: "#FFFFFF", accent: "#FF7A45", hat: true, seed: 2 });
    cook.object.position.copy(COOK);
    cook.object.rotation.y = 0.45;
    const pan = new Group();
    pan.add(solid(new CylinderGeometry(0.17, 0.14, 0.035, 36), paint("#3A4150", { roughness: 0.4 }), { at: [0, 0.03, 0.33] }), solid(new CapsuleGeometry(0.018, 0.2, 6, 12), paint("#3A4150"), { at: [0, 0.02, 0.12], turn: [Math.PI / 2, 0, 0] }));
    cook.limbs.Left.hand.add(pan);
    scene.add(cook.object);
    const counter = new Group();
    counter.add(solid(new BoxGeometry(0.95, 0.5, 0.4), "#FF7A45", { at: [0, 0.25, 0] }), solid(new BoxGeometry(1.05, 0.05, 0.5), "#FFFFFF", { at: [0, 0.52, 0] }));
    for (let index = 0; index < 4; index += 1) {
      const ready = pancake(random);
      ready.position.set(-0.27, 0.57 + index * THICK, 0.02);
      ready.scale.setScalar(0.75);
      ready.scale.y = 1;
      counter.add(ready);
    }
    counter.position.set(COOK.x + 0.18, FLOOR - 0.08, COOK.z + 0.42);
    counter.rotation.y = 0.45;
    scene.add(counter);

    const plate = new Group();
    plate.position.set(0, 0.292, -0.01);
    plate.add(solid(new CylinderGeometry(0.3, 0.17, 0.03, 48), paint("#FFFFFF", { roughness: 0.25 })), solid(new TorusGeometry(0.296, 0.012, 10, 56), paint("#5AB8EC", { roughness: 0.3 }), { at: [0, 0.015, 0], turn: [Math.PI / 2, 0, 0] }));
    player.head.add(plate);
    const cap = topping();
    plate.add(cap);
    const tower = [pancake(random), pancake(random)];
    tower.forEach((one) => plate.add(one));
    const flying = [];
    const falling = [];

    const dial = swayDial(scene);
    const smooth = { x: 0, y: 0 };
    const lean = { x: 0, z: 0, speedX: 0, speedZ: 0 };
    let steady = 0;
    let unsteady = 0;
    let toss = 1;
    let land = 1;
    let eaten = 0;
    const placeOf = (index) => {
      const bendy = 0.0016 * (index + 1) ** 1.75;
      return new Vector3(lean.x * bendy, 0.018 + THICK * (index + 0.5), lean.z * bendy);
    };
    return (state) => {
      const { view, time, dt, halfWidth } = state;
      const zone = view?.kind === "zone" ? view : { centre: { x: 0, y: 0 }, radius: 0.25, marker: null, inside: false };
      const share = 1 - Math.exp(-dt / 0.08);
      smooth.x += ((zone.marker?.x ?? 0) - smooth.x) * share;
      smooth.y += ((zone.marker?.y ?? 0) - smooth.y) * share;
      board.plate.rotation.set(-smooth.y * 0.22, 0, -smooth.x * 0.22);
      dial({ ...zone, marker: zone.marker ? smooth : null, halfWidth, dt });

      // The tower is a soft spring that follows the sway.
      for (const [axis, speed, pull] of [["x", "speedX", smooth.x * 9], ["z", "speedZ", -smooth.y * 7]]) {
        lean[speed] += ((pull - lean[axis]) * 55 - lean[speed] * 4.5) * Math.min(dt, 0.04);
        lean[axis] += lean[speed] * Math.min(dt, 0.04);
      }

      if (zone.marker && zone.inside) {
        steady += dt;
        unsteady = 0;
      } else if (zone.marker) unsteady += dt;
      if (steady > SECONDS_PER_PANCAKE && tower.length + flying.length < MOST) {
        steady = 0;
        toss = 0;
        const one = pancake(random);
        one.position.copy(COOK).add(new Vector3(0.45, 1.05, 0.5));
        scene.add(one);
        flying.push({ one, from: one.position.clone(), age: 0 });
      }
      if (unsteady > SECONDS_TO_LOSE && tower.length > 1) {
        unsteady = 0;
        const one = tower.pop();
        scene.attach(one);
        falling.push({ one, speed: new Vector3(Math.sign(lean.x || 1) * 1.1, 0.7, 0.5), age: 0 });
      }
      for (const item of [...flying]) {
        item.age += dt;
        const t = Math.min(1, item.age / FLIGHT);
        const goal = plate.localToWorld(placeOf(tower.length));
        item.one.position.lerpVectors(item.from, goal, t);
        item.one.position.y += 4 * t * (1 - t) * Math.max(0.45, goal.y - item.from.y);
        item.one.rotation.set(t * Math.PI * 2, 0, 0);
        if (t < 1) continue;
        flying.splice(flying.indexOf(item), 1);
        item.one.rotation.set(0, 0, 0);
        plate.add(item.one);
        tower.push(item.one);
        land = 0;
        eaten += 1;
        player.cheer(0.9);
      }
      for (const item of [...falling]) {
        item.age += dt;
        item.speed.y -= 6 * dt;
        item.one.position.addScaledVector(item.speed, dt);
        item.one.rotation.z -= dt * 4;
        if (item.one.position.y > FLOOR - 1.5) continue;
        scene.remove(item.one);
        falling.splice(falling.indexOf(item), 1);
      }
      land += dt;
      const squash = 1 - 0.28 * Math.exp(-land * 9) * Math.cos(land * 26);
      tower.forEach((one, index) => {
        const at = placeOf(index);
        one.position.set(at.x, at.y * (0.9 + 0.1 * squash), at.z);
        one.scale.y = squash;
        one.rotation.z = -lean.x * 0.0028 * (index + 1) ** 0.75 * 1.75;
        one.rotation.x = lean.z * 0.0028 * (index + 1) ** 0.75 * 1.75;
      });
      const top = tower.at(-1);
      cap.position.copy(top.position).add(new Vector3(0, (THICK / 2) * squash + 0.004, 0));
      cap.rotation.copy(top.rotation);

      toss += dt;
      const pose = crowdPosture({ time, seed: 2 });
      const swing = Math.sin(Math.min(1, toss / 0.5) * Math.PI);
      pose.arms.Left.tip.set(0.3, 0.72 + swing * 0.42, 0.32);
      pose.arms.Right.tip.set(-0.32, 0.56, 0.2);
      cook.pose(pose, dt, time);
      sea.time.value = time;
      drift(time);
      watch({ time, dt, hits: eaten });
    };
  },
};
