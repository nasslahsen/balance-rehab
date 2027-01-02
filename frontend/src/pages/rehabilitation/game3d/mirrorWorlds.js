import { CapsuleGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry, Vector3 } from "three";

import { PLAYER, fieldToWorld } from "./bodyPose.js";
import { PANCAKE_TOWER } from "./pancakeTower.js";
import { FLOOR, clouds, crowd, stand, swayDial } from "./stands.js";
import { Dial, FRUIT_NAMES, PLAY, balloon, bush, flat, fruit, glow, groundDisc, groundRing, halo, hills, paint, pine, solid, starGeometry, tree } from "./kit.js";

// The five standing games: the player faces the patient, on the board, and copies the movement.
// Each world has its look and a `build`, which returns what has to move.

/** Balloons or fruit: one object per target, which pops in, turns and shows its time left. */
function handTargets({ scene, make, ring }) {
  const shown = new Map();
  return {
    update({ view, rest, aspect, time, dt }) {
      const live = new Set();
      for (const target of view?.kind === "targets" ? view.targets : []) {
        live.add(target.id);
        const at = fieldToWorld(target.point, rest, aspect);
        let item = shown.get(target.id);
        if (!item) {
          const radius = target.radius * rest.scale * 0.62;
          item = { group: new Group(), body: make(target, radius), dial: new Dial(radius * (ring ?? 1.45), "#FFFFFF", 0.016), age: 0, y: at.y };
          item.group.add(item.body, item.dial.object);
          item.group.position.set(at.x, at.y, 0.2);
          scene.add(item.group);
          shown.set(target.id, item);
        }
        item.age += dt;
        item.y += (at.y - item.y) * Math.min(1, dt * 9);
        item.group.position.x = at.x;
        item.group.position.y = item.y;
        const grow = Math.min(1, item.age / 0.28);
        item.group.scale.setScalar(1 + 2.2 * (grow - 1) ** 3 + 1.2 * (grow - 1) ** 2);
        item.body.rotation.z = Math.sin(time * 2.1 + at.x * 5) * 0.09;
        item.body.rotation.y = time * 0.6;
        item.dial.set(target.progress);
      }
      for (const [id, item] of shown) {
        if (live.has(id)) continue;
        scene.remove(item.group);
        shown.delete(id);
      }
    },
  };
}

/** What the player looks at: the first target. */
const lookAtTarget = ({ view, rest, aspect }) => (view?.targets?.length ? fieldToWorld(view.targets[0].point, rest, aspect) : null);
const handSuccess = (before, now, { rest, aspect }) => {
  const left = new Set(now.targets.map((target) => target.id));
  const gone = before?.targets?.find((target) => !left.has(target.id));
  if (!gone) return null;
  const at = fieldToWorld(gone.point, rest, aspect);
  return { point: new Vector3(at.x, at.y, 0.3), color: gone.hand ? PLAY[gone.hand] : null };
};

/** Stillness and one leg: the zone glows around the feet and the board tips with the body. */
function zoneGame(scene, board) {
  const ring = groundRing(0.94, 1, glow(PLAY.target, 0.7));
  const fill = groundDisc(0.94, flat(PLAY.target, 0.2));
  ring.position.y = 0.012;
  fill.position.y = 0.008;
  scene.add(ring, fill);
  const dial = swayDial(scene);
  const smooth = { x: 0, y: 0 };
  return ({ view, halfWidth, dt }) => {
    const zone = view?.kind === "zone" ? view : { centre: { x: 0, y: 0 }, radius: 0.25, marker: null, inside: false };
    const share = 1 - Math.exp(-dt / 0.08);
    smooth.x += ((zone.marker?.x ?? 0) - smooth.x) * share;
    smooth.y += ((zone.marker?.y ?? 0) - smooth.y) * share;
    const tone = zone.inside ? PLAY.good : PLAY.target;
    for (const part of [ring, fill]) part.material.color.set(tone);
    ring.material.emissive.set(tone);
    const size = 0.5 + zone.radius * 0.5;
    ring.scale.setScalar(size);
    fill.scale.setScalar(size);
    board.plate.rotation.set(-smooth.y * 0.22, 0, -smooth.x * 0.22);
    dial({ ...zone, marker: zone.marker ? smooth : null, halfWidth, dt });
  };
}

export const MIRROR_WORLDS = {
  stability_challenge: PANCAKE_TOWER,

  balloon_pop: {
    sky: [[0, "#3FA9F5"], [0.5, "#9EDBFF"], [0.8, "#EAF8FF"]],
    fog: ["#DDF3FF", 9, 42],
    light: { sun: "#FFF6E6", strength: 2.1, sky: "#F0F9FF", ground: "#BFE8C4", at: [2.2, 4.4, 4] },
    shirt: "#FF7A45",
    success: handSuccess,
    look: lookAtTarget,
    build({ scene, random }) {
      stand(scene, "#FFFFFF");
      // A park: a round white square in a mown lawn.
      scene.add(solid(new CylinderGeometry(26, 26, 0.2, 90), "#7ED67A", { at: [0, FLOOR - 0.22, -14], cast: false }));
      scene.add(solid(new CylinderGeometry(4.3, 4.3, 0.08, 96), "#F4F8FB", { at: [0, FLOOR - 0.1, -0.9], cast: false }));
      scene.add(groundRing(3.55, 3.75, paint("#8FD6F7")));
      scene.children.at(-1).position.set(0, FLOOR - 0.055, -0.9);
      scene.add(hills({ z: -13, height: 0.9, rise: 0.6, color: "#7ED67A", top: "#B4EE9F", seed: 1 }), hills({ z: -20, height: 2, rise: 0.9, color: "#9BE3A6", top: "#CFF5CC", seed: 4 }));
      for (let index = 0; index < 14; index += 1) {
        const side = index % 2 ? 1 : -1;
        const one = index % 3 ? bush(random, "#8FE08A", "#54BE6E") : tree(random, { leaf: "#8FE08A", shade: "#45B368", trunk: "#B07B52" });
        one.position.set(side * (3.3 + random() * 5), FLOOR, -4.6 - random() * 5);
        one.scale.setScalar(0.8 + random() * 0.4);
        scene.add(one);
      }
      const watch = crowd(scene, [[-2.5, -3.2, 1], [2.55, -3.2, 2], [-1.5, -3.7, 5], [1.55, -3.7, 4], [-3.5, -3.6, 3]]);
      const colors = ["#FF5D73", "#FFC93C", "#22B8A6", "#FFFFFF", "#FF9A3D"];
      for (const [z, y, from, to] of [[-2.4, 2.72, -4.5, 4.5]]) {
        for (let index = 0; index <= 26; index += 1) {
          const share = index / 26;
          const x = from + (to - from) * share;
          const sag = Math.sin(((share * 2) % 1) * Math.PI) * 0.34;
          const flag = solid(new CylinderGeometry(0.1, 0.1, 0.012, 3), colors[index % 5], { at: [x, y - sag, z], turn: [Math.PI / 2, 0, 0], receive: false });
          flag.rotation.set(Math.PI / 2, Math.PI, 0);
          flag.scale.set(1, 1, 1.35);
          scene.add(flag);
        }
      }
      const rides = [[-4.6, 3.1, -9, "#FF5D73", "#FFFFFF"], [5.2, 3.7, -12, "#7B61FF", "#FFD23F"], [2.6, 4.4, -18, "#22B8A6", "#FFFFFF"]].map(([x, y, z, color]) => {
        const ride = balloon(0.95, color);
        ride.children.slice(1).forEach((part) => ride.remove(part));
        ride.add(solid(new CylinderGeometry(0.2, 0.16, 0.24, 16), "#9A6539", { at: [0, -1.65, 0] }));
        for (const side of [-1, 1]) ride.add(solid(new CylinderGeometry(0.01, 0.01, 0.55, 6), "#7A5230", { at: [side * 0.17, -1.3, 0], turn: [0, 0, side * 0.1] }));
        ride.position.set(x, y, z);
        scene.add(ride);
        return { ride, y };
      });
      const drift = clouds(scene, random, [[-4.5, 2.4, -7, 0.9], [4.2, 2.1, -8, 1.1], [0.6, 4.3, -14, 1.3], [-8, 4.4, -16, 1.6], [9, 4.8, -18, 1.8]]);
      const targets = handTargets({ scene, ring: 1.5, make: (target, radius) => balloon(radius, PLAY[target.hand]) });
      return (state) => {
        drift(state.time);
        watch(state);
        rides.forEach(({ ride, y }, index) => (ride.position.y = y + Math.sin(state.time * 0.4 + index * 2) * 0.16));
        targets.update(state);
      };
    },
  },

  reach_touch: {
    sky: [[0, "#4DB8F0"], [0.5, "#B5E6FA"], [0.78, "#F6FBD9"]],
    fog: ["#E3F6E6", 9, 40],
    light: { sun: "#FFF0CC", strength: 2.6, sky: "#E2F4FF", ground: "#9BD07F", at: [-2.4, 4, 3.2] },
    shirt: "#FFFFFF",
    leggings: "#35608C",
    success: handSuccess,
    look: lookAtTarget,
    build({ scene, random }) {
      stand(scene, "#F4E3C0");
      scene.add(solid(new CylinderGeometry(26, 26, 0.2, 90), "#7CCB6A", { at: [0, FLOOR - 0.2, -14], cast: false }));
      scene.add(hills({ z: -13, height: 1, rise: 0.6, color: "#7CCB6A", top: "#B5E594", seed: 2 }), hills({ z: -20, height: 2, rise: 0.9, color: "#8FD39A", top: "#C9F0B8", seed: 7 }));
      const sun = halo("#FFF3B8", 7, 0.9);
      sun.position.set(-5, 5, -22);
      scene.add(sun);
      for (const [x, z, size, kind] of [[-1.95, -1.5, 1.05, "#FF5A48"], [2.05, -1.7, 1.12, "#FF9A1F"], [-3.9, -3.9, 1.1, "#FF9A1F"], [3.95, -4.2, 1.15, "#FF5A48"], [-1.9, -6.2, 1, "#FFD62E"], [1.7, -6.8, 1, "#FF5A48"], [-6, -7.5, 1.3, "#FF5A48"], [6.2, -7.8, 1.3, "#FFD62E"]]) {
        const one = tree(random, { fruit: kind });
        one.position.set(x, FLOOR, z);
        one.scale.setScalar(size);
        one.rotation.y = (random() - 0.5) * 0.5;
        scene.add(one);
      }
      for (const [x, kind] of [[-1.15, "orange"], [1.2, "apple"]]) {
        const basket = new Group();
        basket.add(solid(new CylinderGeometry(0.24, 0.18, 0.2, 28, 1, true), paint("#C58B4E", { side: 2 }), { at: [0, 0.1, 0] }), solid(new TorusGeometry(0.24, 0.02, 10, 40), "#A96F38", { at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0] }));
        for (const [fx, fy, fz] of [[-0.09, 0.2, 0.05], [0.09, 0.2, 0.04], [0, 0.21, -0.09], [0, 0.28, 0.02]]) {
          const piece = fruit(0.085, kind);
          piece.position.set(fx, fy, fz);
          basket.add(piece);
        }
        basket.position.set(x, FLOOR, -0.5);
        scene.add(basket);
      }
      const drift = clouds(scene, random, [[3.6, 3.1, -10, 0.9], [-2.4, 3.9, -15, 1], [8, 4.4, -18, 1.5]]);
      const targets = handTargets({
        scene,
        make: (target, radius) => {
          const group = new Group();
          const number = Number(target.id.split("-")[1]) || 0;
          group.add(fruit(radius * 0.92, FRUIT_NAMES[number % FRUIT_NAMES.length]));
          // A crossing target shows which hand it is for.
          if (target.hand) group.add(solid(new TorusGeometry(radius * 1.16, 0.02, 10, 56), glow(PLAY[target.hand], 0.6)));
          return group;
        },
      });
      return (state) => {
        drift(state.time);
        targets.update(state);
      };
    },
  },

  squat_trainer: {
    sky: [[0, "#E8505B"], [0.38, "#FF8B5E"], [0.66, "#FFC978"], [0.85, "#FFE9B8"]],
    fog: ["#FFD08E", 9, 40],
    light: { sun: "#FFE0B0", strength: 2.5, sky: "#FFE3CC", ground: "#D98A5E", at: [2.6, 3.6, 3.2] },
    shirt: "#1FB5A6",
    leggings: "#2C3557",
    success: (before, now, { depthPoint }) => ({ point: depthPoint, color: PLAY.good }),
    build({ scene, random }) {
      stand(scene, "#F6D9A8");
      scene.add(solid(new CylinderGeometry(26, 26, 0.2, 90), "#E0905C", { at: [0, FLOOR - 0.2, -14], cast: false }));
      const sun = solid(new SphereGeometry(2.6, 40, 28), flat("#FFF3C4"), { at: [0, 2.2, -26], cast: false });
      sun.material.fog = false;
      const shine = halo("#FFE3A0", 13, 0.75);
      shine.position.set(0, 2.2, -25);
      scene.add(sun, shine);
      for (const [x, z, width, height, color] of [[-7.4, -15, 2.5, 3.6, "#C9556A"], [-4.1, -18, 1.9, 2.7, "#D9737A"], [6.9, -14, 2.7, 3.2, "#C04E66"], [3.9, -19, 1.7, 3.9, "#D9737A"], [11, -18, 3, 4.6, "#CE6070"], [-11.5, -19, 3, 4.9, "#CE6070"]]) {
        for (let layer = 0; layer < 4; layer += 1) {
          const share = layer / 4;
          scene.add(solid(new CylinderGeometry(width * (0.92 - share * 0.2), width * (1 - share * 0.16), height / 4 + 0.01, 11), paint(color, { flatShading: true }), { at: [x, FLOOR + (height / 4) * (layer + 0.5), z], turn: [0, layer * 0.35, 0], cast: false }));
        }
      }
      scene.add(hills({ z: -8.5, height: 0.05, rise: 0.25, color: "#E0905C", top: "#F0AE78", seed: 3 }));
      const green = paint("#3E9C78");
      for (const [x, z, size] of [[-1.95, -1.4, 0.8], [2.9, -2.6, 1], [-4.2, -4.4, 1.1], [4.9, -5, 1.2]]) {
        const cactus = new Group();
        cactus.add(solid(new CapsuleGeometry(0.17, 1.15, 10, 18), green, { at: [0, 0.68, 0] }));
        for (const [side, y, height] of [[-1, 0.72, 0.42], [1, 0.52, 0.55]]) {
          cactus.add(solid(new CapsuleGeometry(0.1, 0.22, 8, 14), green, { at: [side * 0.26, y, 0], turn: [0, 0, Math.PI / 2] }), solid(new CapsuleGeometry(0.1, height, 8, 14), green, { at: [side * 0.42, y + height / 2, 0] }));
        }
        cactus.add(solid(new SphereGeometry(0.075, 12, 10), "#FF6F91", { at: [0, 1.46, 0.02] }));
        cactus.position.set(x, FLOOR, z);
        cactus.scale.setScalar(size);
        scene.add(cactus);
      }
      for (let index = 0; index < 10; index += 1) scene.add(solid(new SphereGeometry(0.16 + random() * 0.2, 7, 5), paint("#B8603F", { flatShading: true }), { at: [(index % 2 ? 1 : -1) * (1.5 + random() * 4), FLOOR, -1 - random() * 5], size: [1.3, 0.7, 1] }));

      // The hips go down into a ring of light, at the depth of the level.
      const goal = new Group();
      const ring = solid(new TorusGeometry(0.47, 0.017, 12, 72), glow(PLAY.target, 0.9), { turn: [Math.PI / 2, 0, 0], cast: false });
      goal.add(ring);
      scene.add(goal);
      // The same depth on a tall gauge, easy to read from across the room.
      const gauge = new Group();
      const [low, high] = [0.32, 1.5];
      gauge.add(solid(new CapsuleGeometry(0.105, high - low, 12, 28), paint("#FFFFFF", { roughness: 0.6 }), { at: [0, (low + high) / 2, 0], size: [1, 1, 0.5] }));
      gauge.add(solid(new CapsuleGeometry(0.078, high - low, 12, 28), "#F1D3BC", { at: [0, (low + high) / 2, 0.03], size: [1, 1, 0.5], cast: false }));
      const fill = solid(new CylinderGeometry(0.078, 0.078, 1, 28), glow("#1FB5A6", 0.25), { at: [0, high, 0.045], size: [1, 0.01, 0.5], cast: false });
      const knob = solid(new SphereGeometry(0.1, 28, 20), paint("#FFFFFF", { roughness: 0.35 }), { at: [0, high, 0.09] });
      const line = new Group();
      line.add(solid(new CapsuleGeometry(0.014, 0.34, 6, 12), "#26334A", { turn: [0, 0, Math.PI / 2], at: [0, 0, 0.1] }));
      const star = solid(starGeometry(0.085, 0.03), glow(PLAY.target, 0.5), { at: [0.3, 0, 0.1] });
      line.add(star);
      gauge.add(fill, knob, line);
      gauge.rotation.y = -0.16;
      scene.add(gauge);
      // The tempo: an arrow down or up, and an arc that empties over each squat.
      const tempo = new Group();
      tempo.add(solid(new CylinderGeometry(0.19, 0.19, 0.03, 48), "#26334A", { turn: [Math.PI / 2, 0, 0] }));
      const arrow = new Group();
      const arrowPaint = glow(PLAY.target, 0.5);
      arrow.add(solid(new CapsuleGeometry(0.02, 0.14, 8, 14), arrowPaint, { at: [0, 0.01, 0.03] }));
      for (const side of [-1, 1]) arrow.add(solid(new CapsuleGeometry(0.02, 0.07, 8, 14), arrowPaint, { at: [side * 0.032, -0.05, 0.03], turn: [0, 0, side * -0.8] }));
      const arc = new Dial(0.19, PLAY.target, 0.02);
      tempo.add(arrow, arc.object);
      tempo.rotation.y = 0.16;
      scene.add(tempo);

      let depth = 0;
      let flip = 0;
      const depthPoint = new Vector3(0, 0.9, 0.5);
      return (state) => {
        const { view, dt, halfWidth, posture, time } = state;
        const now = view?.kind === "squat" ? view : { depth: 0, targetDepth: 0.25, phase: "down", cycleProgress: 0 };
        depth += ((now.depth ?? 0) - depth) * (1 - Math.exp(-dt / 0.07));
        const reached = depth >= now.targetDepth - 0.004;
        const place = (value) => high - (Math.min(value, 0.5) / 0.5) * (high - low);
        knob.position.y = place(depth);
        fill.scale.y = Math.max(0.01, high + 0.03 - place(depth));
        fill.position.y = (high + 0.03 + place(depth)) / 2;
        fill.material.color.set(reached ? PLAY.good : "#1FB5A6");
        fill.material.emissive.copy(fill.material.color);
        line.position.y = place(now.targetDepth);
        const tone = reached ? PLAY.good : PLAY.target;
        for (const part of [star, ring]) {
          part.material.color.set(tone);
          part.material.emissive.set(tone);
        }
        star.rotation.y = Math.sin(time * 2) * 0.4;
        goal.position.set(posture?.hips.x ?? 0, PLAYER.hip - now.targetDepth * (PLAYER.hip - PLAYER.ankle) + 0.015, -0.3 * now.targetDepth);
        depthPoint.set(goal.position.x, goal.position.y + 0.55, 0.5);
        state.depthPoint = depthPoint;
        const wide = Math.min(1.08, halfWidth - 0.42);
        gauge.position.set(wide, 0.05, 0.1);
        gauge.scale.setScalar(halfWidth < 1.2 ? 0.8 : 1);
        tempo.position.set(-Math.min(1.1, halfWidth - 0.28), 1.18, 0.1);
        tempo.scale.setScalar(halfWidth < 1.2 ? 0.8 : 1);
        arc.set(1 - now.cycleProgress);
        const cue = { down: PLAY.target, hold: PLAY.good, up: "#FFFFFF" }[now.phase];
        arrowPaint.color.set(cue);
        arrowPaint.emissive.set(cue);
        flip += ((now.phase === "up" ? 1 : now.phase === "hold" ? 0.5 : 0) - flip) * Math.min(1, dt * 10);
        arrow.rotation.z = flip * Math.PI;
      };
    },
  },

  single_leg_balance: {
    sky: [[0, "#4DB6A6"], [0.5, "#A5E2CF"], [0.85, "#F0FBEE"]],
    fog: ["#CDEFE2", 5, 24],
    light: { sun: "#FFF6DC", strength: 2.4, sky: "#E3FAF2", ground: "#7FC2A4", at: [2, 4.2, 3] },
    shirt: "#FF8D6B",
    leggings: "#2A4A57",
    pitch: 0.16,
    build({ scene, random }) {
      const board = stand(scene, "#EEF6EF");
      const sun = halo("#FFFFFF", 9, 0.95);
      sun.position.set(1.2, 4, -20);
      scene.add(sun);
      scene.add(solid(new CylinderGeometry(24, 24, 0.2, 90), "#4FAE86", { at: [0, FLOOR - 0.2, -13], cast: false }));
      scene.add(hills({ z: -13, height: 1.4, rise: 1, color: "#58B295", top: "#A3DEC8", seed: 5 }), hills({ z: -18, height: 3, rise: 1.5, color: "#7CC8B2", top: "#C3EBDD", seed: 9 }));
      const greens = ["#3FA66F", "#5DBE82", "#2F8F62", "#79CC8C"];
      for (let index = 0; index < 34; index += 1) {
        const side = index % 2 ? 1 : -1;
        const x = side * (1.55 + random() ** 1.3 * 5.5);
        const z = -0.7 - random() * 7;
        const radius = 0.045 + random() * 0.035;
        const color = greens[index % 4];
        const stem = new Group();
        for (let joint = 0; joint < 9; joint += 1) {
          stem.add(solid(new CylinderGeometry(radius, radius, 0.6, 14), color, { at: [0, 0.3 + joint * 0.62, 0] }), solid(new TorusGeometry(radius, 0.011, 8, 20), "#2A7A55", { at: [0, 0.61 + joint * 0.62, 0], turn: [Math.PI / 2, 0, 0] }));
        }
        for (let leaf = 0; leaf < 7; leaf += 1) {
          const angle = random() * Math.PI * 2;
          const blade = solid(new SphereGeometry(0.24, 12, 8), leaf % 2 ? "#4DB878" : "#7AD08F", { size: [1, 0.06, 0.2] });
          blade.position.set(Math.cos(angle) * 0.24, 1.3 + leaf * 0.52, Math.sin(angle) * 0.24);
          blade.rotation.set(0, -angle, -0.45);
          stem.add(blade);
        }
        stem.position.set(x, FLOOR, z);
        stem.rotation.z = (random() - 0.5) * 0.09;
        stem.userData.phase = random() * 6;
        scene.add(stem);
      }
      for (const [x, z, size] of [[-1.25, -0.35, 0.3], [-1.55, -0.1, 0.2], [1.45, -0.6, 0.34], [1.15, -0.95, 0.22]]) scene.add(solid(new SphereGeometry(size, 24, 16), paint("#8FA39C", { roughness: 0.95 }), { at: [x, FLOOR + size * 0.25, z], size: [1.25, 0.72, 1] }));
      for (const [x, z] of [[-2, -0.9], [2.1, -1.3], [-2.7, -2.1]]) {
        const one = bush(random, "#6FCB8D", "#2F8F62");
        one.position.set(x, FLOOR + 0.1, z);
        scene.add(one);
      }
      const far = pine(random);
      far.position.set(-4.4, FLOOR, -9);
      scene.add(far);
      const zone = zoneGame(scene, board);
      return (state) => zone(state);
    },
  },
};
