import { CapsuleGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from "three";

import { Buddy, PEOPLE } from "./buddy.js";
import { Dial, PLAY, balanceBoard, cloud, flat, glow, paint, solid } from "./kit.js";
import { crowdPosture } from "./postures.js";

// What several standing games share: the board on its stand, the clouds, the people who watch, and
// the dial that shows the sway.

export const FLOOR = -0.13;

export function stand(scene, color = "#E9EEF2") {
  const board = balanceBoard(0.4);
  board.position.y = -0.002;
  scene.add(board);
  const plinth = solid(new CylinderGeometry(0.78, 0.86, 0.1, 64), color, { at: [0, FLOOR - 0.05, 0] });
  scene.add(plinth);
  return board;
}

export function clouds(scene, random, places, look) {
  const list = places.map(([x, y, z, size]) => {
    const one = cloud(random, look);
    one.position.set(x, y, z);
    one.scale.setScalar(size);
    scene.add(one);
    return { one, x, speed: 0.05 + random() * 0.05, phase: random() * 6 };
  });
  return (time) => list.forEach(({ one, x, speed, phase }) => (one.position.x = x + Math.sin(time * speed + phase) * 0.9));
}

/** People who watch, and jump for joy with every success. Each place: x, z, who. */
export function crowd(scene, places) {
  const people = places.map(([x, z, who]) => {
    const one = new Buddy({ ...PEOPLE[who], seed: who });
    one.object.position.set(x, FLOOR, z);
    one.object.rotation.y = Math.atan2(-x * 0.5, 4);
    scene.add(one.object);
    return one;
  });
  let cheer = 0;
  let before = 0;
  return ({ time, dt, hits }) => {
    if (hits > before) {
      cheer = 1.5;
      people.forEach((one) => one.cheer(1.5));
    }
    before = hits;
    cheer = Math.max(0, cheer - dt);
    people.forEach((one) => one.pose(crowdPosture({ time, seed: one.seed, cheer: Math.min(1, cheer * 4, (1.5 - cheer) * 6 + 0.01) }), dt, time));
  };
}

/** A round dial beside the player: the board from above, with the centre of the body on it. */
export function swayDial(scene) {
  const group = new Group();
  const size = 0.34;
  const face = solid(new CylinderGeometry(size * 1.14, size * 1.14, 0.03, 64), paint("#FFFFFF", { roughness: 0.6 }), { turn: [Math.PI / 2, 0, 0] });
  const plate = solid(new CylinderGeometry(size, size, 0.034, 64), "#2E86BE", { turn: [Math.PI / 2, 0, 0], cast: false });
  const cross = [solid(new CapsuleGeometry(0.0035, size * 1.8, 4, 8), flat("#FFFFFF", 0.3), { at: [0, 0, 0.022], cast: false }), solid(new CapsuleGeometry(0.0035, size * 1.8, 4, 8), flat("#FFFFFF", 0.3), { at: [0, 0, 0.022], turn: [0, 0, Math.PI / 2], cast: false })];
  const zone = new Group();
  const fill = solid(new CylinderGeometry(1, 1, 0.01, 64), flat(PLAY.good, 0.28), { at: [0, 0, 0.02], turn: [Math.PI / 2, 0, 0], cast: false });
  const edge = solid(new TorusGeometry(1, 0.045, 10, 64), glow(PLAY.good, 0.5), { at: [0, 0, 0.022], cast: false });
  zone.add(fill, edge);
  const dot = solid(new SphereGeometry(0.036, 24, 18), glow("#FFFFFF", 0.5), { at: [0, 0, 0.06] });
  const trail = Array.from({ length: 16 }, (_, index) => solid(new SphereGeometry(0.014 * (1 - index / 18), 10, 8), flat("#FFFFFF", 0.55 * (1 - index / 16)), { at: [0, 0, 0.045], cast: false }));
  const hold = new Dial(size * 1.07, PLAY.good, 0.026);
  hold.object.position.z = 0.03;
  group.add(face, plate, ...cross, zone, dot, ...trail, hold.object);
  scene.add(group);
  const past = [];
  const reach = size * 1.25; // field units to the edge of the dial
  return ({ marker, centre, radius, inside, holdProgress, halfWidth, dt }) => {
    const fit = Math.min(1, halfWidth / 1.45);
    group.scale.setScalar(Math.max(0.68, fit));
    group.position.set(Math.min(1.12, halfWidth - 0.45 * Math.max(0.68, fit)), 1.02, 0.1);
    group.rotation.y = -0.22;
    zone.position.set(centre.x * reach, centre.y * reach, 0);
    zone.scale.set(radius * reach, radius * reach, 1);
    const tone = inside ? PLAY.good : PLAY.target;
    fill.material.color.set(tone);
    edge.material.color.set(tone);
    edge.material.emissive.set(tone);
    hold.set(holdProgress ?? 0);
    hold.object.visible = holdProgress != null;
    dot.visible = Boolean(marker);
    trail.forEach((bit) => (bit.visible = Boolean(marker)));
    if (!marker) return;
    const length = Math.min(1, 0.74 / Math.max(0.001, Math.hypot(marker.x, marker.y)));
    dot.position.x = marker.x * length * reach;
    dot.position.y = marker.y * length * reach;
    past.push({ x: dot.position.x, y: dot.position.y, age: 0 });
    past.forEach((point) => (point.age += dt));
    while (past.length && past[0].age > 1.3) past.shift();
    trail.forEach((bit, index) => {
      const point = past[Math.max(0, past.length - 1 - Math.round(((index + 1) / 16) * past.length))];
      if (point) bit.position.set(point.x, point.y, 0.045);
    });
  };
}

