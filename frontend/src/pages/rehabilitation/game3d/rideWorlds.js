import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, Vector3 } from "three";

import { Buddy, PEOPLE } from "./buddy.js";
import { CAKE_ICING } from "./cakeIcing.js";
import { METRES, courseFrame, courseSuccess, ground, guide, ribbon, trailAhead } from "./course.js";
import { PLAY, balanceBoard, bush, cloud, glow, groundDisc, mountain, paint, pine, solid, tree, water } from "./kit.js";
import { PENGUIN_ICEBERG } from "./penguinIceberg.js";
import { createHosting } from "./host.js";
import { crowdPosture } from "./postures.js";
import { Tabby } from "./tabby.js";
import { CRUMB, ROOM_LIGHT, cookies, livingRoom, messyRoom, vacuum } from "./robotVacuum.js";

// The four steered games. The player rides, seen from behind, over a ground on which the field of
// the exercise lies flat: a lean to the side steers sideways, a lean forward goes ahead.

const RIVER = { across: 3, along: 4.1, line: -0.72, top: 1.05 };

export const RIDE_WORLDS = {
  weight_shift_trainer: PENGUIN_ICEBERG,

  path_following: CAKE_ICING,

  balance_maze: {
    sky: [[0, "#BFE6F5"], [1, "#F3E3CC"]],
    light: ROOM_LIGHT,
    shirt: "#FF7A45",
    pitch: 0.66,
    size: 0.72,
    frame: courseFrame,
    place: (view) => view.markers[0]?.point,
    success: courseSuccess,
    build({ scene, random, rider }) {
      const ride = vacuum(rider, balanceBoard(0.4));
      livingRoom(scene);
      let built = false;
      const snacks = cookies(scene, 0.19, ground);
      const follow = guide(scene, "#FFC21F");
      const ahead = trailAhead(scene, CRUMB);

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
        const sand = paint("#8ED3F4", { roughness: 1 });
        const edge = paint("#FFFFFF", { roughness: 1 });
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
        const step = 0.108;
        const places = [];
        for (let x = -1.1; x <= 1.1; x += step) for (let y = -0.86; y <= 0.86; y += step) if (apart(x, y) > view.corridor + 0.05 && random() < 0.94) places.push(ground({ x: x + (random() - 0.5) * 0.02, y: y + (random() - 0.5) * 0.02 }));
        messyRoom({ scene, random, places });
      };
      return (state) => {
        if (state.view?.kind !== "course") return;
        if (!built) build(state.view);
        ride(state);
        snacks(state.view, state.time, state.dt);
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
      // Silver is the lookout, at the back of the boat.
      const lookout = new Tabby();
      lookout.object.position.set(0, -0.02, 0.72);
      lookout.object.scale.setScalar(0.62);
      lookout.object.rotation.y = -0.35;
      rider.add(lookout.object);
      const hosting = createHosting("sailor");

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
        lookout.pose({ ...hosting({ hits, elapsed, dt }), hop: 0 }, time);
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
