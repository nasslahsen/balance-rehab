import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Object3D, SphereGeometry, TorusGeometry, Vector2 } from "three";

import { Buddy, PEOPLE } from "./buddy.js";
import { METRES, courseFrame, courseSuccess, gates, ground, guide, ribbon } from "./course.js";
import { balanceBoard, flat, glow, paint, solid } from "./kit.js";
import { crowdPosture } from "./postures.js";

// Following a path, as a game: the player rides a giant piping bag and ices a figure eight on a
// cake. The cream stays where the bag has been, so the line shows how steady the steering was.

const DOLLOPS = 620;
const LIFT = 0.62;
const TABLE = -1.5;
const CREAM = "#FF7FA0";

export function candle(color) {
  const group = new Group();
  group.add(solid(new CylinderGeometry(0.06, 0.06, 0.6, 18), "#FFFFFF", { at: [0, 0.3, 0] }));
  for (const y of [0.1, 0.27, 0.44]) group.add(solid(new TorusGeometry(0.061, 0.017, 8, 24), color, { at: [0, y, 0], turn: [Math.PI / 2, 0.3, 0] }));
  const flame = solid(new SphereGeometry(0.055, 16, 14), glow("#FFC21F", 1.2), { at: [0, 0.72, 0], size: [1, 1.8, 1], cast: false });
  group.add(flame);
  return { group, flame };
}

export function strawberry() {
  const group = new Group();
  const shape = [[0, -0.17], [0.07, -0.13], [0.13, -0.02], [0.14, 0.06], [0.09, 0.12], [0, 0.13]].map(([x, y]) => new Vector2(x, y));
  group.add(solid(new LatheGeometry(shape, 28), paint("#FF4D5E", { roughness: 0.35 }), { turn: [Math.PI, 0, 0], at: [0, 0.13, 0] }));
  for (let index = 0; index < 14; index += 1) {
    const angle = index * 2.4;
    const y = 0.06 + (index / 14) * 0.18;
    const radius = 0.137 * Math.sqrt(1 - ((y - 0.08) / 0.24) ** 2);
    group.add(solid(new SphereGeometry(0.011, 8, 6), "#FFE08A", { at: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], cast: false }));
  }
  return group;
}

/** The piping bag below the board, with its metal nozzle. */
function pipingBag(rider, size) {
  const bag = new Group();
  const cloth = [[0.055, 0], [0.12, 0.16], [0.24, 0.36], [0.33, 0.52], [0.36, 0.62], [0.3, 0.68]].map(([x, y]) => new Vector2(x, y));
  bag.add(solid(new LatheGeometry(cloth, 40), paint("#FFFFFF", { side: 2, roughness: 0.6 }), { at: [0, 0.14, 0] }));
  bag.add(solid(new TorusGeometry(0.345, 0.045, 12, 40), paint("#5AB8EC"), { at: [0, 0.78, 0], turn: [Math.PI / 2, 0, 0] }));
  bag.add(solid(new ConeGeometry(0.1, 0.24, 24, 1, true), paint("#C7D0DA", { side: 2, roughness: 0.25, metalness: 0.4 }), { at: [0, 0.12, 0], turn: [Math.PI, 0, 0] }));
  bag.position.y = -LIFT / size + 0.02;
  bag.scale.set(1, LIFT / size / 0.84, 1);
  rider.add(bag);
  return bag;
}

export const CAKE_ICING = {
  sky: [[0, "#FFD3C4"], [0.6, "#FFE9D6"], [1, "#FFF6EA"]],
  fog: ["#FFE9D6", 16, 50],
  light: { sun: "#FFF4E2", strength: 2, sky: "#FFF8F0", ground: "#FFDCC8", at: [3, 7, 3.4] },
  shirt: "#FF7A45",
  pitch: 0.52,
  host: { wear: "baker", floor: -0.1, leg: 3 },
  size: 0.72,
  frame: [...courseFrame, ground({ x: -0.3, y: 0.5 }, 2), ground({ x: 0.3, y: 0.5 }, 2)],
  place: (view) => view.markers[0]?.point,
  toWorld: (point) => ground(point, LIFT - 0.1),
  success: courseSuccess,
  build({ scene, random, rider }) {
    rider.add(balanceBoard(0.4));
    pipingBag(rider, 0.72);
    // The table and its cloth.
    scene.add(solid(new CylinderGeometry(9.5, 9.5, 0.3, 90), "#FFF9F2", { at: [0, TABLE - 0.15, 0], cast: false }));
    for (let index = 0; index < 48; index += 1) {
      const angle = (index / 48) * Math.PI * 2;
      scene.add(solid(new SphereGeometry(0.62, 18, 12), index % 2 ? "#FFB7A6" : "#FFFFFF", { at: [Math.sin(angle) * 9.4, TABLE - 0.12, Math.cos(angle) * 9.4], size: [1, 0.22, 1], cast: false }));
    }
    // The cake on its plate.
    const wide = [1, 1, 0.84];
    scene.add(solid(new CylinderGeometry(4.5, 3.9, 0.14, 80), paint("#5AB8EC", { roughness: 0.3 }), { at: [0, TABLE + 0.08, 0], size: wide }));
    const layer = (radius, height, y, color) => scene.add(solid(new CylinderGeometry(radius, radius, height, 90), paint(color, { roughness: 0.9 }), { at: [0, y, 0], size: wide }));
    layer(3.72, 0.5, TABLE + 0.38, "#F2C078");
    layer(3.74, 0.14, TABLE + 0.68, "#FF8FA8");
    layer(3.72, 0.5, TABLE + 0.98, "#F2C078");
    const icing = paint("#FFE8CF", { roughness: 0.6 });
    scene.add(solid(new CylinderGeometry(3.8, 3.8, 0.2, 90), icing, { at: [0, -0.22, 0], size: wide }), solid(new TorusGeometry(3.78, 0.1, 14, 90), icing, { at: [0, -0.21, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.84, 1] }));
    for (let index = 0; index < 34; index += 1) {
      const angle = (index / 34) * Math.PI * 2;
      const length = 0.16 + random() * 0.4;
      scene.add(solid(new CapsuleGeometry(0.17, length, 8, 16), icing, { at: [Math.sin(angle) * 3.76, -0.24 - length / 2, Math.cos(angle) * 3.76 * 0.84] }));
    }
    const flames = [];
    for (let index = 0; index < 22; index += 1) {
      const angle = (index / 22) * Math.PI * 2 + 0.14;
      const spot = [Math.sin(angle) * 3.4, -0.12, Math.cos(angle) * 3.4 * 0.84];
      const back = Math.cos(angle) < -0.25;
      if (back && index % 2) {
        const one = candle(["#5AB8EC", "#FFC93C", "#62C77A"][index % 3]);
        one.group.position.set(...spot);
        scene.add(one.group);
        flames.push(one.flame);
      } else {
        const one = strawberry();
        one.position.set(...spot);
        one.rotation.y = random() * 6;
        scene.add(solid(new SphereGeometry(0.19, 18, 12), "#FFFFFF", { at: [spot[0], -0.11, spot[2]], size: [1, 0.3, 1] }), one);
      }
    }
    // Little bakers around the cake.
    const fans = [[-3.9, -3.9, 7], [-1.7, -4.9, 5], [1.5, -5, 9], [3.9, -4, 2], [-5.2, -1, 6], [5.2, -1.2, 8]].map(([x, z, who]) => {
      const fan = new Buddy({ ...PEOPLE[who], hat: who < 7, seed: who + x });
      fan.object.position.set(x, TABLE, z);
      fan.object.scale.setScalar(1.25);
      fan.object.rotation.y = Math.atan2(-x, -z + 2);
      scene.add(fan.object);
      return fan;
    });

    const cream = new InstancedMesh(new SphereGeometry(0.135, 16, 12), paint(CREAM, { roughness: 0.35 }), DOLLOPS);
    cream.castShadow = cream.receiveShadow = true;
    cream.frustumCulled = false;
    cream.count = 0;
    scene.add(cream);
    const dummy = new Object3D();
    let laid = 0;
    let last = null;
    const pipe = (at) => {
      dummy.position.set(at.x, -0.07, at.z);
      dummy.rotation.y = laid * 0.9;
      const swell = 1 + 0.16 * Math.sin(laid * 1.3);
      dummy.scale.set(swell, 0.8, swell);
      dummy.updateMatrix();
      cream.setMatrixAt(laid % DOLLOPS, dummy.matrix);
      laid += 1;
      cream.count = Math.min(DOLLOPS, laid);
      cream.instanceMatrix.needsUpdate = true;
    };

    let road = null;
    const star = gates(scene, "#FFB020", 0.22);
    const follow = guide(scene, "#36B8F0");
    let cheer = 0;
    let before = 0;
    return (state) => {
      const { view, time, dt, hits } = state;
      if (hits > before) {
        cheer = 1.5;
        fans.forEach((fan) => fan.cheer(1.5));
      }
      before = hits;
      cheer = Math.max(0, cheer - dt);
      fans.forEach((fan) => fan.pose(crowdPosture({ time, seed: fan.seed, cheer: Math.min(1, cheer * 4) }), dt, time));
      flames.forEach((flame, index) => flame.scale.set(1, 1.8 + 0.25 * Math.sin(time * 11 + index * 2), 1));
      if (view?.kind !== "course") return;
      if (!road) {
        road = new Group();
        const line = view.outline.slice(0, -1).map((point) => ground(point));
        const strip = solid(ribbon(line, view.corridor * METRES, true), paint("#FFB9C6", { roughness: 0.8 }), { cast: false });
        strip.position.y = -0.085;
        road.add(strip);
        for (let index = 0; index < line.length; index += 2) road.add(solid(new SphereGeometry(0.032, 10, 8), flat("#FFFFFF", 0.95), { at: [line[index].x, -0.07, line[index].z], size: [1, 0.3, 1], cast: false }));
        scene.add(road);
      }
      star(view, time, dt);
      follow(state);
      const at = state.rider;
      if (!last) last = at.clone();
      const gap = Math.hypot(at.x - last.x, at.z - last.z);
      const count = Math.min(12, Math.floor(gap / 0.085));
      const from = last.clone();
      for (let index = 1; index <= count; index += 1) pipe(from.clone().lerp(at, index / count));
      if (count) last.copy(at);
    };
  },
};
