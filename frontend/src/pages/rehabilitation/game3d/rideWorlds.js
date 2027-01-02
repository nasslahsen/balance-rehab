import { Buddy, PEOPLE } from "./buddy.js";
import { crowdPosture } from "./postures.js";
import { BufferAttribute, BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Object3D, Color, SphereGeometry, TorusGeometry, Vector3 } from "three";

import { Dial, PLAY, balanceBoard, bush, cloud, flat, glow, groundDisc, groundRing, halo, hills, leafy, mountain, paint, pine, solid, starGeometry, tree, water } from "./kit.js";

// The four steered games. The player rides the board, seen from behind, over a ground on which the
// field of the exercise lies flat: a lean to the side steers sideways, a lean forward goes ahead.

const METRES = 3.3; // per field unit
export const ground = (point, y = 0) => new Vector3(point.x * METRES, y, -point.y * METRES);
const RIVER = { across: 3, along: 4.1, line: -0.72, top: 1.05 };

/** The board flies on a soft light. */
function flyingBoard(rider, color) {
  const board = balanceBoard(0.4);
  const beam = halo(color, 1.7, 0.75);
  beam.position.y = -0.22;
  rider.add(board, beam);
}

/** A strip of the given half width along a line of ground points. */
function ribbon(points, half, closed) {
  const positions = [];
  const index = [];
  const count = points.length;
  points.forEach((point, i) => {
    const before = points[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
    const after = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
    const along = after.clone().sub(before).normalize();
    positions.push(point.x - along.z * half, point.y, point.z + along.x * half, point.x + along.z * half, point.y, point.z - along.x * half);
  });
  const last = closed ? count : count - 1;
  for (let i = 0; i < last; i += 1) {
    const a = i * 2;
    const b = ((i + 1) % count) * 2;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Stars to collect: they turn, and go green and up when passed. */
function gates(scene, color, size) {
  const shown = new Map();
  const shape = starGeometry(size, size * 0.3);
  return (view, time, dt) => {
    const live = new Set();
    for (const gate of view.gates) {
      live.add(gate.id);
      let item = shown.get(gate.id);
      if (!item) {
        const star = solid(shape, glow(color, 0.55));
        const light = halo(color, size * 4.2, 0.55);
        const spot = groundRing(size * 0.95, size * 1.15, flat("#FFFFFF", 0.7));
        item = { group: new Group(), star, light, spot, age: 0, passed: 0 };
        item.group.add(star, light, spot);
        item.group.position.copy(ground(gate.point, 0.02));
        scene.add(item.group);
        shown.set(gate.id, item);
      }
      item.age += dt;
      if (gate.state !== "pending") {
        item.passed += dt;
        const tone = { passed: PLAY.good, missed: PLAY.miss, skipped: PLAY.neutral }[gate.state];
        item.star.material.color.set(tone);
        item.star.material.emissive.set(tone);
        item.light.visible = gate.state === "passed";
      }
      const shrink = Math.max(0, 1 - item.passed * 1.1);
      item.star.position.y = size * 1.5 + Math.sin(time * 2 + gate.id) * 0.04 + (gate.state === "passed" ? item.passed * 1.4 : 0);
      item.light.position.y = item.star.position.y;
      item.star.rotation.y = time * (gate.state === "passed" ? 7 : 1.4);
      item.group.scale.setScalar(Math.min(1, item.age / 0.35) * shrink + 0.001);
    }
    for (const [id, item] of shown) {
      if (live.has(id)) continue;
      scene.remove(item.group);
      shown.delete(id);
    }
  };
}

/** The point to follow: a bright ball in a ring as wide as the distance that still counts. */
function guide(scene, color) {
  const group = new Group();
  const ball = solid(new SphereGeometry(0.1, 24, 18), glow(color, 0.9), { at: [0, 0.16, 0] });
  const light = halo(color, 1, 0.8);
  light.position.y = 0.16;
  const ring = groundRing(0.93, 1, flat(color, 0.95));
  const fill = groundDisc(0.93, flat(color, 0.16));
  ring.position.y = 0.03;
  fill.position.y = 0.025;
  group.add(ball, light, ring, fill);
  scene.add(group);
  return ({ view, dt, time, rider }) => {
    const goal = ground(view.guide);
    if (!group.userData.ready) group.position.copy(goal);
    group.userData.ready = true;
    group.position.lerp(goal, 1 - Math.exp(-dt / 0.09));
    const size = view.corridor * METRES;
    ring.scale.setScalar(size);
    fill.scale.setScalar(size);
    const good = rider && group.position.distanceTo(rider) <= size;
    for (const part of [ring, fill]) part.material.color.set(good ? PLAY.good : color);
    ball.position.y = 0.16 + Math.sin(time * 4) * 0.02;
  };
}

/** Dots on the ground from the guide through the next stars, so that the next turn is never a surprise. */
function trailAhead(scene, color) {
  const dots = Array.from({ length: 44 }, () => solid(new SphereGeometry(0.045, 12, 8), glow(color, 0.5), { size: [1, 0.35, 1], cast: false }));
  scene.add(...dots);
  return (view) => {
    const stops = [view.guide, ...view.gates.filter((gate) => gate.state === "pending").map((gate) => gate.point)].map((point) => ground(point, -0.1));
    let used = 0;
    let carry = 0.2;
    for (let index = 1; index < stops.length; index += 1) {
      const length = stops[index].distanceTo(stops[index - 1]);
      for (; carry < length && used < dots.length; carry += 0.2) {
        dots[used].position.lerpVectors(stops[index - 1], stops[index], carry / length);
        dots[used].visible = true;
        used += 1;
      }
      carry -= length;
    }
    for (; used < dots.length; used += 1) dots[used].visible = false;
  };
}

const courseSuccess = (before, now) => {
  const passed = now.gates.filter((gate) => gate.state === "passed").at(-1);
  return passed ? { point: ground(passed.point, 0.75), color: PLAY.target } : null;
};
const courseFrame = [[-0.86, 0.72], [0.86, 0.72], [-0.86, -0.72], [0.86, -0.72]].map(([x, y]) => ground({ x, y }));

export const RIDE_WORLDS = {
  weight_shift_trainer: {
    sky: [[0, "#0F9DBF"], [0.4, "#62CFDA"], [0.75, "#D9F3F2"], [1, "#FFFFFF"]],
    fog: ["#DDF4F6", 13, 46],
    light: { sun: "#FFF3DA", strength: 2.5, sky: "#E6FAFF", ground: "#BFE3EA", at: [-3, 7, 3] },
    shirt: "#FF8A4C",
    pitch: 0.55,
    size: 0.78,
    frame: [[-0.95, 0.9], [0.95, 0.9], [-0.95, -0.9], [0.95, -0.9]].map(([x, y]) => ground({ x, y })),
    place: (view) => view.markers[0]?.point,
    success: (before) => (before?.targets?.[0] ? { point: ground(before.targets[0].point, 1.1), color: PLAY.target } : null),
    build({ scene, random, rider }) {
      flyingBoard(rider, "#FFE07A");
      // A sea of clouds far below.
      for (let index = 0; index < 70; index += 1) {
        const one = cloud(random, { shade: "#9CD3E6" });
        const far = random();
        one.position.set((random() - 0.5) * (18 + far * 34), -7 - random() * 2, 1 - far * 38);
        one.scale.set(1 + random() * 1.3, 0.8 + random() * 0.5, 1 + random() * 0.6).multiplyScalar(1 + far * 0.8);
        one.rotation.y = (random() - 0.5) * 0.8;
        scene.add(one);
      }
      for (const [x, y, z, size] of [[-6.4, -1.6, -5.5, 1.3], [6.8, -1.3, -6.5, 1.5], [0.6, -1.9, -12, 1.7], [-10.5, -1.4, -13, 1.6], [11, -1.8, -14, 1.7]]) {
        const island = new Group();
        island.add(solid(new SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), "#6CCB78", { size: [1, 0.26, 1] }));
        island.add(solid(new ConeGeometry(1, 1.35, 11, 4), paint("#A9795A", { flatShading: true }), { at: [0, -0.66, 0], turn: [Math.PI, 0, 0] }));
        for (const [tx, tz, scale] of [[-0.3, 0.1, 0.42], [0.35, -0.2, 0.34], [0.1, 0.42, 0.28]]) {
          const one = scale > 0.3 ? tree(random) : pine(random);
          one.position.set(tx, 0.16, tz);
          one.scale.setScalar(scale);
          island.add(one);
        }
        island.position.set(x, y, z);
        island.scale.setScalar(size);
        island.userData.y = y;
        scene.add(island);
      }
      const pads = new Map();
      const makePad = (target) => {
        const pad = new Group();
        const radius = target.radius * METRES;
        const tone = target.centre ? "#FFFFFF" : PLAY.target;
        const base = solid(new CylinderGeometry(radius, radius * 0.86, 0.1, 56), paint("#FFFFFF", { transparent: true, opacity: 0.88 }), { at: [0, -0.3, 0] });
        const rim = solid(new TorusGeometry(radius, 0.045, 12, 72), glow(tone, 0.5), { at: [0, -0.24, 0], turn: [Math.PI / 2, 0, 0] });
        const dial = new Dial(radius * 1.13, PLAY.good, 0.05);
        dial.object.rotation.x = -Math.PI / 2;
        dial.object.position.y = -0.22;
        dial.object.visible = !target.centre;
        pad.add(base, rim, dial.object);
        let star = null;
        if (!target.centre) {
          star = solid(starGeometry(0.24, 0.08), glow(tone, 0.55));
          const light = halo(tone, 1.5, 0.6);
          light.position.y = 0.3;
          pad.add(star, light);
        }
        pad.position.copy(ground(target.point));
        scene.add(pad);
        return { pad, rim, dial, star, age: 0 };
      };
      return ({ view, time, dt }) => {
        const live = new Set();
        for (const target of view?.targets ?? []) {
          live.add(target.id);
          if (!pads.has(target.id)) pads.set(target.id, makePad(target));
          const item = pads.get(target.id);
          item.age += dt;
          const grow = Math.min(1, item.age / 0.3);
          item.pad.scale.setScalar(1 - (1 - grow) ** 3);
          item.dial.set(target.progress);
          if (item.star) {
            item.star.position.y = 0.32 + Math.sin(time * 2.2) * 0.05;
            item.star.rotation.y = time * 1.5;
            item.star.visible = target.progress < 0.05;
          }
        }
        for (const [id, item] of pads) {
          if (live.has(id)) continue;
          scene.remove(item.pad);
          pads.delete(id);
        }
      };
    },
  },

  path_following: {
    sky: [[0, "#0B1040"], [0.4, "#2B2A80"], [0.72, "#7A3F9D"], [1, "#F07C8A"]],
    fog: ["#4A3590", 14, 46],
    light: { sun: "#D9D4FF", strength: 2.6, sky: "#C2BEFF", ground: "#6A4AA8", at: [3, 7, 2] },
    shirt: "#FFC845",
    leggings: "#3A3F86",
    pitch: 0.44,
    size: 0.72,
    frame: courseFrame,
    place: (view) => view.markers[0]?.point,
    success: courseSuccess,
    build({ scene, random, rider }) {
      flyingBoard(rider, "#FFD76A");
      const lake = water({ width: 70, depth: 60, deep: "#2A2878", light: "#4A40B8", flow: [0.04, 0.05], scale: 0.8 });
      lake.position.set(0, -0.75, -12);
      scene.add(lake);
      const moon = solid(new SphereGeometry(1.5, 36, 24), flat("#FFF1C9"), { at: [7.5, 2.4, -26], cast: false });
      moon.material.fog = false;
      const shine = halo("#FFE9B0", 9, 0.6);
      shine.position.set(7.5, 2.4, -25.5);
      scene.add(moon, shine);
      for (const [x, z, radius, height] of [[-12, -15, 5, 5], [-6, -18, 4.5, 3.6], [0.5, -20, 5, 3], [7.5, -18, 4.6, 3.8], [14, -15, 5.4, 5]]) {
        const one = mountain(random, { radius, height, low: "#2A1E66", high: "#7B5BC4", snow: "#CDBBFF" });
        one.position.set(x, height / 2 - 1.1, z);
        scene.add(one);
      }
      for (let index = 0; index < 16; index += 1) {
        const one = pine(random, { leaf: "#3A4FA0", shade: "#1D2361" });
        const side = index % 2 ? 1 : -1;
        one.position.set(side * (4.6 + random() * 3.5), -0.8, 2 - random() * 11);
        scene.add(solid(new SphereGeometry(0.9, 20, 10), "#2C2A78", { at: [one.position.x, -0.85, one.position.z], size: [1, 0.22, 1] }), one);
      }
      const stars = new InstancedMesh(new SphereGeometry(0.035, 8, 6), flat("#FFFFFF"), 220);
      stars.material.fog = false;
      const dummy = new Object3D();
      for (let index = 0; index < 220; index += 1) {
        dummy.position.set((random() - 0.5) * 44, 0.5 + random() * 11, -27 + random() * 2);
        dummy.scale.setScalar(0.6 + random() * 1.5);
        dummy.updateMatrix();
        stars.setMatrixAt(index, dummy.matrix);
      }
      scene.add(stars);
      const lanterns = Array.from({ length: 11 }, (_, index) => {
        const lamp = new Group();
        lamp.add(solid(new CylinderGeometry(0.11, 0.08, 0.2, 14), glow("#FFB45E", 0.9), { cast: false }), halo("#FFA94D", 0.9, 0.6));
        lamp.position.set((index % 2 ? 1 : -1) * (3.5 + random() * 4), 0.3 + random() * 2.2, 1 - random() * 12);
        lamp.userData.y = lamp.position.y;
        scene.add(lamp);
        return lamp;
      });
      let road = null;
      const star = gates(scene, "#63E0FF", 0.24);
      const follow = guide(scene, "#FFD23F");
      return (state) => {
        const { view, time, dt } = state;
        lake.time.value = time;
        lanterns.forEach((lamp, index) => (lamp.position.y = lamp.userData.y + Math.sin(time * 0.5 + index) * 0.12));
        if (view?.kind !== "course") return;
        if (!road) {
          road = new Group();
          const line = view.outline.slice(0, -1).map((point) => ground(point));
          const half = view.corridor * METRES;
          const lay = (width, y, material) => {
            const strip = solid(ribbon(line, width, true), material, { cast: false });
            strip.position.y = y;
            road.add(strip);
          };
          lay(half + 0.07, -0.07, glow("#C9C2FF", 0.75));
          lay(half, -0.055, paint("#5A4FC4", { roughness: 0.5, emissive: "#4338B0", emissiveIntensity: 0.55 }));
          for (let index = 0; index < line.length; index += 2) road.add(solid(new SphereGeometry(0.03, 10, 8), flat("#FFFFFF", 0.9), { at: [line[index].x, -0.035, line[index].z], size: [1, 0.3, 1], cast: false }));
          scene.add(road);
        }
        star(view, time, dt);
        follow(state);
      };
    },
  },

  balance_maze: {
    sky: [[0, "#63C6F0"], [0.6, "#CDEFFA"], [1, "#EAF9D9"]],
    fog: ["#DDF3DC", 15, 44],
    light: { sun: "#FFF1CF", strength: 2.6, sky: "#E8F8FF", ground: "#8CC97A", at: [-3.2, 7, 2.6] },
    shirt: "#FF6B6B",
    pitch: 0.84,
    size: 0.66,
    frame: courseFrame,
    place: (view) => view.markers[0]?.point,
    success: courseSuccess,
    build({ scene, random, rider }) {
      rider.add(balanceBoard(0.4));
      scene.add(solid(new CylinderGeometry(40, 40, 0.1, 64), "#79C96C", { at: [0, -0.2, -14], cast: false }));
      for (let index = 0; index < 22; index += 1) {
        const one = index % 3 ? tree(random) : pine(random, { leaf: "#4FA96F", shade: "#2A7B57" });
        const side = index % 2 ? 1 : -1;
        one.position.set(index < 12 ? side * (4.9 + random() * 4) : (random() - 0.5) * 16, -0.15, index < 12 ? 3 - random() * 8 : -5.5 - random() * 6);
        scene.add(one);
      }
      scene.add(hills({ z: -20, height: 1.2, rise: 1, color: "#6BBF7C", top: "#B5E6A5", seed: 6 }));
      let built = false;
      const star = gates(scene, "#FFA928", 0.2);
      const follow = guide(scene, "#FFC21F");
      const ahead = trailAhead(scene, "#F08A24");

      const build = (view) => {
        built = true;
        const half = view.corridor * METRES;
        const segments = [];
        const seen = new Set();
        for (let index = 1; index < view.outline.length; index += 1) {
          const [a, b] = [view.outline[index - 1], view.outline[index]];
          const key = [a, b].map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).sort().join("|");
          if (seen.has(key)) continue;
          seen.add(key);
          segments.push([a, b]);
        }
        const sand = paint("#E4C084", { roughness: 1 });
        const edge = paint("#C99F5C", { roughness: 1 });
        for (const [a, b] of segments) {
          const [from, to] = [ground(a), ground(b)];
          for (const [material, width, y] of [[edge, half + 0.05, -0.14], [sand, half, -0.13]]) {
            scene.add(solid(ribbon([from.clone().setY(y), to.clone().setY(y)], width, false), material, { cast: false }));
            for (const end of [from, to]) {
              const corner = groundDisc(width, material);
              corner.position.set(end.x, y, end.z);
              scene.add(corner);
            }
          }
        }
        const apart = (x, y) =>
          Math.min(
            ...segments.map(([a, b]) => {
              const [dx, dy] = [b.x - a.x, b.y - a.y];
              const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
              return Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
            }),
          );
        const step = 0.062;
        const places = [];
        for (let x = -1.02; x <= 1.02; x += step) for (let y = -0.9; y <= 0.9; y += step) if (apart(x, y) > view.corridor + 0.04) places.push([x + (random() - 0.5) * 0.012, y + (random() - 0.5) * 0.012]);
        const hedge = new InstancedMesh(leafy(0.165, random, 4, 0.22), paint("#FFFFFF", { roughness: 1 }), places.length * 2);
        hedge.castShadow = hedge.receiveShadow = true;
        const dummy = new Object3D();
        const greens = ["#3C9F5E", "#4BB36B", "#348F56", "#5CC079"].map((tone) => new Color(tone));
        places.forEach(([x, y], index) => {
          const at = ground({ x, y });
          for (const level of [0, 1]) {
            dummy.position.set(at.x, -0.06 + level * 0.15, at.z);
            dummy.scale.setScalar(0.92 + random() * 0.22);
            dummy.rotation.set(random() * 3, random() * 3, 0);
            dummy.updateMatrix();
            hedge.setMatrixAt(index * 2 + level, dummy.matrix);
            hedge.setColorAt(index * 2 + level, greens[Math.floor(random() * 4)].clone().multiplyScalar(level ? 1.08 : 0.8));
          }
          if (random() < 0.07) {
            const bloom = ["#FFFFFF", "#FF9DB5", "#FFD45C"][Math.floor(random() * 3)];
            scene.add(solid(new SphereGeometry(0.055, 10, 8), paint(bloom), { at: [at.x, 0.235, at.z + 0.04], size: [1, 0.6, 1] }));
          }
        });
        scene.add(hedge);
      };
      return (state) => {
        if (state.view?.kind !== "course") return;
        if (!built) build(state.view);
        star(state.view, state.time, state.dt);
        ahead(state.view);
        follow(state);
      };
    },
  },

  obstacle_avoidance: {
    sky: [[0, "#3FB4EE"], [0.5, "#BDE9FB"], [0.8, "#FFF6DC"]],
    fog: ["#CFEFF8", 11, 34],
    light: { sun: "#FFF6E6", strength: 2.2, sky: "#F0F9FF", ground: "#BFE6F2", at: [-3.4, 6, 4.5] },
    shirt: "#FF7A45",
    pitch: 0.4,
    size: 0.95,
    look: new Vector3(0, 0.3, -0.5),
    frame: [[-3.1, 0, 4.4], [3.1, 0, 4.4], [-2.2, 2, 3], [2.2, 2, 3], [-4, 1, -4.5], [4, 1, -4.5]].map((point) => new Vector3(...point)),
    place: (view) => (view.avatarX == null ? null : { x: view.avatarX, y: 0 }),
    toWorld: (point) => new Vector3(point.x * RIVER.across, 0, -RIVER.line * RIVER.along),
    success: (before, now) => ({ point: new Vector3((now.avatarX ?? 0) * RIVER.across, 1.95, -RIVER.line * RIVER.along), color: null }),
    build({ scene, random, rider, player }) {
      const hull = new Group();
      const outline = new SphereGeometry(1, 48, 24);
      hull.add(solid(outline, "#FFFFFF", { at: [0, -0.05, 0.05], size: [0.34, 0.06, 1.45] }), solid(outline, "#FF7A45", { at: [0, -0.045, 0.05], size: [0.27, 0.062, 1.3] }), solid(outline, "#FFF3DC", { at: [0, -0.04, 0], size: [0.21, 0.064, 0.72] }));
      rider.add(hull);
      const paddle = new Group();
      paddle.add(solid(new CylinderGeometry(0.014, 0.014, 1.9, 12), "#F2F4F7", { turn: [0, 0, Math.PI / 2] }));
      for (const side of [-1, 1]) paddle.add(solid(new SphereGeometry(0.2, 20, 12), "#FFC93C", { at: [side * 1.02, 0, 0], size: [1.05, 0.52, 0.1] }));
      player.object.add(paddle);

      const river = water({ width: 7.6, depth: 46, deep: "#37B8EE", light: "#E4FAFF", flow: [0, 0.9], scale: 0.9 });
      river.position.set(0, -0.11, -14);
      scene.add(river);
      const moving = [];
      const fans = [];
      for (const side of [-1, 1]) {
        scene.add(solid(new CapsuleGeometry(1.1, 44, 10, 30), "#F4DDA4", { at: [side * 4.35, -0.72, -14], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.85], cast: false }));
        scene.add(solid(new CapsuleGeometry(6, 44, 12, 40), "#5FC06F", { at: [side * 10.4, -5.2, -14], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.93], cast: false }));
        for (let index = 0; index < 13; index += 1) {
          const one = [tree, pine, bush][index % 3](random);
          one.position.set(side * (5.1 + random() * 2.6), index % 3 === 2 ? 0.25 : 0.05, 4 - index * 2.05 - random());
          one.scale.multiplyScalar(0.9 + random() * 0.4);
          scene.add(one);
          moving.push(one);
        }
        // People on the beach cheer the player on.
        for (let index = 0; index < 4; index += 1) {
          const who = 1 + ((index * 2 + (side > 0 ? 1 : 0)) % (PEOPLE.length - 1));
          const fan = new Buddy({ ...PEOPLE[who], seed: who + index });
          fan.object.position.set(side * (4.05 + (index % 2) * 0.35), 0.1, 1.5 - index * 6.75);
          fan.object.rotation.y = -side * 0.75;
          scene.add(fan.object);
          moving.push(fan.object);
          fans.push(fan);
        }
        for (let index = 0; index < 7; index += 1) {
          const rock = solid(new SphereGeometry(0.2 + random() * 0.16, 9, 6), paint("#9AA6AE", { flatShading: true }), { at: [side * (3.5 + random() * 0.3), -0.02, 3 - index * 3.4], size: [1.3, 0.8, 1] });
          scene.add(rock);
          moving.push(rock);
        }
      }
      for (const [x, height] of [[-9, 4.4], [-3.6, 3.4], [3, 4], [9, 4.8]]) {
        const one = mountain(random, { radius: 4.4, height, low: "#5B9CA8", high: "#B7DDE0", snow: "#FFFFFF" });
        one.position.set(x, height / 2 - 0.4, -28);
        one.material.fog = true;
        scene.add(one);
      }
      const drift = [[-5, 4.6, -24, 1.3], [5.5, 5.4, -26, 1.6], [0.4, 6.6, -28, 1.4]].map(([x, y, z, size]) => {
        const one = cloud(random);
        one.position.set(x, y, z);
        one.scale.setScalar(size);
        scene.add(one);
        return { one, x };
      });

      const wood = paint("#B87544", { roughness: 0.9 });
      const walls = new Map();
      const makeWall = (wall) => {
        const group = new Group();
        const parts = [];
        const open = wall.gapWidth / 2;
        for (const [from, to] of [[-1.16, wall.gapCentre - open], [wall.gapCentre + open, 1.16]]) {
          const length = (to - from) * RIVER.across;
          if (length <= 0.05) continue;
          const middle = ((from + to) / 2) * RIVER.across;
          const material = wood.clone();
          parts.push(material);
          group.add(solid(new CapsuleGeometry(0.17, Math.max(0.01, length - 0.34), 10, 22), material, { at: [middle, 0.05, 0], turn: [0, 0, Math.PI / 2] }));
          const bands = Math.max(1, Math.round(length / 0.8));
          for (let index = 0; index < bands; index += 1) group.add(solid(new CylinderGeometry(0.182, 0.182, 0.1, 24), "#FFD23F", { at: [middle + ((index + 0.5) / bands - 0.5) * length, 0.05, 0], turn: [0, 0, Math.PI / 2] }));
        }
        // Two buoys mark the gap.
        for (const side of [-1, 1]) {
          const buoy = new Group();
          buoy.add(solid(new SphereGeometry(0.17, 24, 18), "#FF4D5E", { at: [0, 0.1, 0] }), solid(new CylinderGeometry(0.025, 0.025, 0.5, 10), "#FFFFFF", { at: [0, 0.45, 0] }), solid(new ConeGeometry(0.11, 0.24, 3), glow(PLAY.good, 0.45), { at: [side * 0.1, 0.6, 0], turn: [0, 0, (-side * Math.PI) / 2], size: [1, 1, 0.2] }));
          buoy.position.set((wall.gapCentre + side * open) * RIVER.across, 0, 0);
          group.add(buoy);
        }
        scene.add(group);
        return { group, parts };
      };
      let tilt = 0;
      let cheer = 0;
      let before = 0;
      return ({ view, elapsed, time, dt, steer, hits }) => {
        if (hits > before) {
          cheer = 1.5;
          fans.forEach((fan) => fan.cheer(1.5));
        }
        before = hits;
        cheer = Math.max(0, cheer - dt);
        fans.forEach((fan) => fan.pose(crowdPosture({ time, seed: fan.seed, cheer: Math.max(0.0, Math.min(1, cheer * 4)) }), dt, time));
        river.time.value = time;
        drift.forEach(({ one, x }, index) => (one.position.x = x + Math.sin(time * 0.05 + index) * 0.8));
        // The banks go by with the water.
        for (const one of moving) {
          one.position.z += dt * 0.9;
          if (one.position.z > 6) one.position.z -= 27;
        }
        hull.rotation.set(Math.sin(time * 1.4) * 0.02, 0, 0);
        hull.position.y = Math.sin(time * 1.4) * 0.01;
        tilt += (Math.max(-1, Math.min(1, steer.speed * 1.6)) - tilt) * Math.min(1, dt * 4);
        const stroke = Math.sin(time * 2.4);
        paddle.position.set(0, 0.82, 0.34);
        paddle.rotation.set(0, stroke * 0.25, stroke * 0.34 + tilt * 0.3);
        const live = new Set();
        for (const wall of view?.walls ?? []) {
          live.add(wall.id);
          if (!walls.has(wall.id)) walls.set(wall.id, makeWall(wall));
          const { group, parts } = walls.get(wall.id);
          const y = RIVER.top - ((elapsed - wall.spawnedAt) / wall.fall) * (RIVER.top - RIVER.line);
          group.position.set(0, Math.sin(time * 1.8 + wall.id) * 0.015 - 0.5 * Math.max(0, 0.15 - (elapsed - wall.spawnedAt)) * 4, -y * RIVER.along);
          const tone = { falling: "#B87544", passed: PLAY.good, hit: PLAY.miss, skipped: PLAY.neutral }[wall.state];
          parts.forEach((material) => material.color.set(tone));
        }
        for (const [id, { group }] of walls) {
          if (live.has(id)) continue;
          scene.remove(group);
          walls.delete(id);
        }
      };
    },
    // Both hands stay on the paddle.
    hold: (player) => {
      const paddle = player.object.children.at(-1);
      paddle.updateMatrix();
      return { Left: new Vector3(0.3, 0.02, 0).applyMatrix4(paddle.matrix), Right: new Vector3(-0.3, 0.02, 0).applyMatrix4(paddle.matrix) };
    },
  },
};
