import { BufferAttribute, BufferGeometry, Group, SphereGeometry, Vector3 } from "three";

import { PLAY, flat, glow, groundDisc, groundRing, halo, solid, starGeometry } from "./kit.js";

// What the two steered courses share: where the field lies on the ground, the strip to follow, the
// point to follow on it, and the stars to pass.

export const METRES = 3.3; // per field unit
export const ground = (point, y = 0) => new Vector3(point.x * METRES, y, -point.y * METRES);
/** A strip of the given half width along a line of ground points. */
export function ribbon(points, half, closed) {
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
export function gates(scene, color, size) {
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
export function guide(scene, color) {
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
export function trailAhead(scene, color) {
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

export const courseSuccess = (before, now) => {
  const passed = now.gates.filter((gate) => gate.state === "passed").at(-1);
  return passed ? { point: ground(passed.point, 0.75), color: PLAY.target } : null;
};
export const courseFrame = [[-0.86, 0.72], [0.86, 0.72], [-0.86, -0.72], [0.86, -0.72]].map(([x, y]) => ground({ x, y }));

