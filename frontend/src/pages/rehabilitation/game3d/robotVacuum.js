import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, Group, InstancedMesh, Object3D, SphereGeometry, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { flat, glow, paint, solid } from "./kit.js";
import { Tabby } from "./tabby.js";

// The maze, as a game: the balance board has become a robot vacuum. The player and the cat ride it
// between the toys of a messy living room, and it eats the crumbs and the cookies.

const COOKIE = "#D99A4E";

function cookie(radius) {
  const group = new Group();
  group.add(solid(new CylinderGeometry(radius, radius * 0.94, radius * 0.3, 36), paint(COOKIE, { emissive: COOKIE, emissiveIntensity: 0.2 })));
  for (let index = 0; index < 8; index += 1) group.add(solid(new SphereGeometry(radius * 0.13, 12, 10), "#5B3320", { at: [Math.sin(index * 2.4) * radius * (0.25 + (index % 3) * 0.24), radius * 0.15, Math.cos(index * 2.4) * radius * (0.25 + (index % 3) * 0.24)] }));
  return group;
}

/** The pieces of the room around the course. `layout` has the course in ground points. */
export function messyRoom({ scene, random, places }) {
  const step = [new RoundedBoxGeometry(0.27, 0.27, 0.27, 3, 0.045), new SphereGeometry(0.15, 22, 16), new RoundedBoxGeometry(0.34, 0.09, 0.25, 2, 0.02), new CylinderGeometry(0.13, 0.13, 0.2, 24)];
  const colors = ["#FF7A6B", "#FFC93C", "#5AB8EC", "#62C77A", "#B69CF0", "#FFFFFF"].map((tone) => new Color(tone));
  const sorted = step.map(() => []);
  places.forEach((place) => sorted[[0, 0, 0, 1, 2, 3][Math.floor(random() * 6)]].push(place));
  const dummy = new Object3D();
  const heights = [0.135, 0.15, 0.045, 0.1];
  sorted.forEach((list, kind) => {
    const mesh = new InstancedMesh(step[kind], paint("#FFFFFF", { roughness: 0.55 }), Math.max(1, list.length * 2));
    mesh.castShadow = mesh.receiveShadow = true;
    let used = 0;
    for (const at of list) {
      const stacked = kind === 2 || (kind === 0 && random() < 0.35) ? 2 : 1;
      const turn = (random() - 0.5) * 1.1;
      for (let level = 0; level < stacked; level += 1) {
        dummy.position.set(at.x, -0.13 + heights[kind] * (1 + 2 * level), at.z);
        dummy.rotation.set(0, turn + level * 0.5, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(used, dummy.matrix);
        mesh.setColorAt(used, colors[Math.floor(random() * colors.length)]);
        used += 1;
      }
    }
    mesh.count = used;
    scene.add(mesh);
  });
}

export function livingRoom(scene) {
  const plank = ["#E9BE8B", "#E3B47E", "#EEC796"];
  for (let index = -16; index <= 16; index += 1) scene.add(solid(new BoxGeometry(0.69, 0.1, 30), plank[(index + 30) % 3], { at: [index * 0.7, -0.19, -8], cast: false }));
  const back = -4.4;
  scene.add(solid(new BoxGeometry(26, 6, 0.2), "#BFE6F5", { at: [0, 2.8, back - 0.9], cast: false }), solid(new BoxGeometry(26, 0.35, 0.3), "#FFFFFF", { at: [0, 0.02, back - 0.8], cast: false }));
  // The sofa.
  const sofa = new Group();
  const fabric = paint("#FF8A5C", { roughness: 0.9 });
  const box = (w, h, d, at, material = fabric) => sofa.add(solid(new RoundedBoxGeometry(w, h, d, 5, 0.14), material, { at }));
  box(4.2, 1.25, 0.5, [0, 0.62, -0.35]);
  for (const side of [-1, 1]) {
    box(0.5, 0.85, 1.2, [side * 2.1, 0.4, 0]);
    box(1.82, 0.38, 1, [side * 0.93, 0.45, 0.08], paint("#FFA47E", { roughness: 0.9 }));
  }
  const pillow = solid(new RoundedBoxGeometry(0.7, 0.6, 0.24, 5, 0.11), paint("#FFC93C", { roughness: 0.9 }), { at: [-1.35, 0.92, 0.1], turn: [-0.25, 0.2, 0.15] });
  sofa.add(pillow);
  sofa.position.set(0, -0.14, back);
  scene.add(sofa);
  // A lamp, a plant and a window.
  const lamp = new Group();
  lamp.add(solid(new CylinderGeometry(0.28, 0.32, 0.06, 32), "#FFFFFF"), solid(new CylinderGeometry(0.03, 0.03, 2, 12), "#FFFFFF", { at: [0, 1, 0] }), solid(new CylinderGeometry(0.24, 0.42, 0.5, 36, 1, true), paint("#FFE08A", { side: 2, emissive: "#FFD978", emissiveIntensity: 0.45 }), { at: [0, 2.1, 0] }));
  lamp.position.set(3.3, -0.1, back + 0.1);
  const plant = new Group();
  plant.add(solid(new CylinderGeometry(0.34, 0.25, 0.5, 32), "#FFFFFF", { at: [0, 0.25, 0] }));
  for (let index = 0; index < 11; index += 1) {
    const leaf = solid(new SphereGeometry(0.4, 18, 12), index % 2 ? "#4DB872" : "#6DCB87", { size: [0.34, 1, 0.1] });
    const angle = index * 2.4;
    leaf.position.set(Math.sin(angle) * 0.26, 0.8 + (index % 3) * 0.14, Math.cos(angle) * 0.26);
    leaf.rotation.set(0.55, angle, 0, "YXZ");
    plant.add(leaf);
  }
  plant.position.set(-3.4, -0.1, back + 0.1);
  scene.add(lamp, plant);
}

/** Turns the rider's board into the vacuum, with the cat in front. Returns what moves. */
export function vacuum(rider, board) {
  const white = paint("#FFFFFF", { roughness: 0.3 });
  rider.add(board);
  const shell = solid(new CylinderGeometry(0.5, 0.5, 0.15, 64), white, { at: [0, -0.1, 0] });
  const bumper = solid(new TorusGeometry(0.5, 0.035, 14, 64), paint("#3B4660", { roughness: 0.5 }), { at: [0, -0.1, 0], turn: [Math.PI / 2, 0, 0] });
  const light = solid(new CapsuleGeometry(0.025, 0.13, 8, 14), glow("#36D39A", 1), { at: [0, -0.07, 0.505], turn: [0, 0, Math.PI / 2], cast: false });
  rider.add(shell, bumper, light);
  const brushes = [-1, 1].map((side) => {
    const brush = new Group();
    for (let index = 0; index < 3; index += 1) brush.add(solid(new CapsuleGeometry(0.014, 0.24, 6, 8), "#FF7A45", { turn: [0, (index / 3) * Math.PI, Math.PI / 2] }));
    brush.position.set(side * 0.38, -0.17, -0.4);
    rider.add(brush);
    return { brush, side };
  });
  const friend = new Tabby();
  friend.object.position.set(0.33, 0, -0.34);
  friend.object.scale.setScalar(0.62);
  friend.object.rotation.y = Math.PI - 0.5;
  rider.add(friend.object);
  let before = 0;
  let joy = 0;
  return ({ time, dt, hits }) => {
    if (hits > before) joy = 1.3;
    before = hits;
    joy = Math.max(0, joy - dt);
    brushes.forEach(({ brush, side }) => (brush.rotation.y = time * 9 * side));
    // Paws in the air for every cookie.
    friend.pose({ mood: "bliss", cheer: Math.min(1, joy * 4, (1.3 - joy) * 6) }, time);
  };
}

/** A cookie for every turn of the course. */
export function cookies(scene, radius, toGround) {
  const shown = new Map();
  return (view, time, dt) => {
    view.gates.forEach((gate, index) => {
      const key = gate.id ?? index;
      if (!shown.has(key)) {
        const one = cookie(radius);
        const ring = solid(new TorusGeometry(radius * 1.5, 0.022, 10, 48), flat("#FFFFFF", 0.9), { at: [0, -0.1, 0], turn: [Math.PI / 2, 0, 0], cast: false });
        const group = new Group();
        group.add(one, ring);
        scene.add(group);
        shown.set(key, { group, one, ring, gone: 0 });
      }
      const item = shown.get(key);
      const at = toGround(gate.point);
      item.group.position.set(at.x, 0, at.z);
      item.one.position.y = 0.22 + Math.sin(time * 2.4 + index) * 0.04;
      item.one.rotation.set(0.9, time * 1.2, 0);
      if (gate.state !== "pending") item.gone = Math.min(1, item.gone + dt * 5);
      else item.gone = 0;
      item.group.scale.setScalar(Math.max(0.001, 1 - item.gone));
      item.group.visible = item.gone < 1;
    });
  };
}
export const CRUMB = COOKIE;
export const ROOM_LIGHT = { sun: "#FFF3DF", strength: 2.1, sky: "#FFFAF2", ground: "#FFE3C0", at: [-3, 7, 3.6] };
