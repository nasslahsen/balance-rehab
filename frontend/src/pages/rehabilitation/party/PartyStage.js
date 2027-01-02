import {
  CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, MathUtils, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, Quaternion, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from "three"; // prettier-ignore
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Buddy, PEOPLE } from "../game3d/buddy.js";
import { ribbon } from "../game3d/course.js";
import { Bursts, bush, cloud, dice, flat, glow, paint, skyTexture, solid, tree, water } from "../game3d/kit.js";
import { THICK, pancake, topping } from "../game3d/pancakeTower.js";
import { crowdPosture } from "../game3d/postures.js";
import { Tabby } from "../game3d/tabby.js";
import { landmark } from "./landmarks.js";
import { FIRST_HOP, HOP, TOSS, arrival, boardSpaces, standings } from "./partyGame.js";

// The party in 3D: the island with its spaces, and the stage where the pancakes are handed out. Like
// GameStage it draws the moment that it is given and keeps no clock of its own.

const LOOP = { x: 5.9, z: 4 };
const TOKEN = 0.74;
const MOST = 40;
const SPOTS = [[-0.1, 0.26], [0.34, -0.06], [-0.4, -0.12], [0.05, -0.34]];
// Who is who: the player, then the rivals in the order of partyGame.js.
export const CAST = [{ ...PEOPLE[0], tail: "low", shirt: "#FF7A45" }, { ...PEOPLE[1], shirt: "#36B5A2" }, { ...PEOPLE[2] }, { ...PEOPLE[3] }];
const NORMALS = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
// The colours of the game spaces, in the order of the board.
const SPACE_COLORS = ["#FF7A6B", "#36B8F0", "#FF8FA8", "#3FBF8F", "#FF9A2E", "#4C8DF0", "#F0609E", "#2FB59F", "#3AA0E8"];
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
const clamp01 = (value) => MathUtils.clamp(value, 0, 1);
const ease = (share) => share * share * (3 - 2 * share);

/** White letters with a thick blue edge, as in the games. */
function lettering(text, size = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext("2d");
  pen.font = `900 ${text.length > 1 ? 130 : 170}px "Nunito Variable", sans-serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  pen.lineWidth = 44;
  pen.strokeStyle = "#1C4E7A";
  pen.strokeText(text, 128, 140);
  pen.fillStyle = "#FFFFFF";
  pen.fillText(text, 128, 140);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 10;
  return sprite;
}

function makeDie(color) {
  const die = new Group();
  die.add(solid(new RoundedBoxGeometry(1, 1, 1, 6, 0.17), paint(color, { roughness: 0.5 })));
  const pip = new CylinderGeometry(0.1, 0.1, 0.03, 20);
  const ink = flat("#FFFFFF");
  for (const [value, normal] of Object.entries(NORMALS)) {
    const face = new Group();
    for (const [x, z] of PIPS[value]) face.add(solid(pip, ink, { at: [x * 0.25, 0.495, z * 0.25], cast: false }));
    face.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...normal));
    die.add(face);
  }
  return die;
}

function gull() {
  const group = new Group();
  group.add(solid(new SphereGeometry(0.12, 20, 14), "#FFFFFF", { size: [0.85, 0.8, 1.6] }), solid(new SphereGeometry(0.085, 20, 14), "#FFFFFF", { at: [0, 0.09, 0.17] }), solid(new ConeGeometry(0.03, 0.11, 12), "#FF9A2E", { at: [0, 0.08, 0.28], turn: [Math.PI / 2, 0, 0] }));
  for (const side of [-1, 1]) group.add(solid(new SphereGeometry(0.014, 8, 6), "#1D1A22", { at: [side * 0.055, 0.12, 0.23], cast: false }));
  const wings = [-1, 1].map((side) => {
    const wing = new Group();
    wing.add(solid(new SphereGeometry(0.2, 18, 10), paint("#C9D6E4"), { at: [side * 0.2, 0, 0], size: [1.15, 0.12, 0.5] }));
    wing.position.y = 0.04;
    group.add(wing);
    return { wing, side };
  });
  group.visible = false;
  return { group, flap: (time) => wings.forEach(({ wing, side }) => (wing.rotation.z = side * Math.sin(time * 13) * 0.6)) };
}

/** A player with its pancakes on the head. */
class Racer {
  constructor(look, index, random) {
    this.buddy = new Buddy({ ...look, seed: index * 1.7 });
    this.index = index;
    this.stack = new Group();
    this.stack.position.set(0, 0.275, -0.01);
    const model = pancake(random);
    this.pancakes = Array.from({ length: MOST }, (_, place) => {
      const one = model.clone();
      const scale = 0.82 + random() * 0.06;
      one.scale.set(scale, 1, scale);
      one.rotation.y = place;
      this.stack.add(one);
      return one;
    });
    this.top = topping();
    this.top.scale.setScalar(0.8);
    this.stack.add(this.top);
    this.buddy.head.add(this.stack);
    this.lean = { x: 0, speed: 0 };
  }

  /** `drop` lists how far above its place each of the newest pancakes still is. */
  carry(count, { pull = 0, dt, drops = [] }) {
    this.lean.speed += ((pull - this.lean.x) * 60 - this.lean.speed * 4) * Math.min(dt, 0.04);
    this.lean.x += this.lean.speed * Math.min(dt, 0.04);
    const settled = count - drops.length;
    const at = (place) => this.lean.x * 0.0018 * (place + 1) ** 1.7;
    this.pancakes.forEach((one, place) => {
      const drop = place >= settled ? drops[place - settled] : 0;
      one.visible = place < count && drop !== null;
      if (one.visible) one.position.set(at(place), THICK * (place + 0.5) + (drop ?? 0), 0);
    });
    const resting = settled + drops.filter((drop) => drop === 0).length;
    this.top.visible = resting > 0;
    this.top.position.set(at(resting), THICK * resting + 0.012, 0);
  }
}

export class PartyStage {
  constructor(canvas, { games }) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene = new Scene();
    this.scene.background = skyTexture([[0, "#3FB2F2"], [0.55, "#A9E0FB"], [0.85, "#FFF3DC"]]);
    this.scene.fog = new Fog(new Color("#CDEEFC"), 24, 62);
    this.camera = new PerspectiveCamera(30, 1, 0.1, 110);
    this.scene.add(new HemisphereLight("#F4FBFF", "#E9F5D8", 1.85));
    const sun = new DirectionalLight("#FFF4E0", 2);
    sun.position.set(5, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 0.5, far: 34 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    const front = new DirectionalLight("#FFFFFF", 0.9);
    front.position.set(0, 3, 10);
    this.scene.add(sun, front);

    const random = dice(11);
    this.spaces = boardSpaces(games);
    this.board = this.buildBoard(games, random);
    this.podium = this.buildPodium(random);
    this.scene.add(this.board, this.podium);
    this.racers = CAST.map((look, index) => new Racer(look, index, random));
    this.racers.forEach(({ buddy }) => this.scene.add(buddy.object));
    this.dice = ["#FF7A45", "#36B5A2", "#F5B400", "#4C8DF0"].map((color, index) => {
      const die = makeDie(color);
      die.scale.setScalar(index ? 0.26 : 0.5);
      this.scene.add(die);
      return die;
    });
    this.numbers = this.racers.map((_, index) => Array.from({ length: 7 }, (__, value) => {
      const one = lettering(String(value), index ? 0.5 : 0.85);
      one.visible = false;
      this.scene.add(one);
      return one;
    }));
    this.gulls = this.racers.map(() => gull());
    this.gulls.forEach(({ group }) => this.scene.add(group));
    this.host = new Tabby();
    this.scene.add(this.host.object);
    this.bursts = new Bursts(this.scene);
    this.eye = null;
    this.size = {};
    this.phase = null;
  }

  place(index) {
    const count = this.spaces.length;
    return this.ring[((index % count) + count) % count];
  }

  buildBoard(games, random) {
    const board = new Group();
    this.sea = water({ width: 120, depth: 90, deep: "#2FB4EA", light: "#DFF8FF", flow: [0.03, 0.03], scale: 0.5 });
    this.sea.position.y = -0.55;
    board.add(this.sea);
    const island = (x, y, z, size, color, depth) => board.add(solid(new CylinderGeometry(size, size * 0.95, depth, 90), color, { at: [x, y - depth / 2, z], size: [1, 1, 0.76] }));
    island(0, -0.3, 0, 9.7, "#F7E2AC", 0.6);
    island(0, 0, 0, 9, "#86D97C", 0.5);

    // The path, with its spaces at equal distances.
    const fine = Array.from({ length: 720 }, (_, step) => {
      const angle = (step / 720) * Math.PI * 2;
      return new Vector3(-Math.sin(angle) * LOOP.x, 0, Math.cos(angle) * LOOP.z);
    });
    const lengths = fine.map((point, step) => point.distanceTo(fine[(step + 1) % fine.length]));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    this.ring = [];
    let walked = 0;
    fine.forEach((point, step) => {
      if (this.ring.length < this.spaces.length && walked >= (this.ring.length / this.spaces.length) * total - 1e-6) this.ring.push(point);
      walked += lengths[step];
    });
    const edge = solid(ribbon(fine.filter((_, step) => step % 5 === 0), 0.78, true), "#FFFFFF", { cast: false });
    edge.position.y = 0.012;
    const way = solid(ribbon(fine.filter((_, step) => step % 5 === 0), 0.68, true), "#FBE6BE", { cast: false });
    way.position.y = 0.022;
    board.add(edge, way);

    this.spaces.forEach((space, index) => {
      const at = this.place(index);
      const color = space.effect < 0 ? "#8B7BE8" : space.effect ? "#FFC21F" : SPACE_COLORS[space.region % SPACE_COLORS.length];
      board.add(solid(new CylinderGeometry(0.56, 0.6, 0.09, 44), "#FFFFFF", { at: [at.x, 0.05, at.z] }), solid(new CylinderGeometry(0.47, 0.47, 0.03, 44), paint(color, { roughness: 0.5 }), { at: [at.x, 0.095, at.z], cast: false }));
      if (space.effect) {
        const label = lettering(space.effect > 0 ? `+${space.effect}` : `−${-space.effect}`, 0.72);
        label.material.depthTest = true;
        label.position.set(at.x, 0.36, at.z + 0.1);
        board.add(label);
      }
    });

    // Every game stands outside its two spaces.
    this.sights = games.map((id, region) => {
      const middle = this.place(region * 2).clone().add(this.place(region * 2 + 1)).multiplyScalar(0.5);
      const out = new Vector3(middle.x / LOOP.x ** 2, 0, middle.z / LOOP.z ** 2).normalize();
      const model = landmark(id, random);
      model.position.copy(middle).addScaledVector(out, 1.8);
      model.scale.setScalar(1.18);
      model.rotation.y = MathUtils.clamp(-model.position.x * 0.06, -0.5, 0.5);
      board.add(model);
      return model;
    });

    // In the middle, a mountain of pancakes.
    const hill = pancake(random);
    for (let layer = 0; layer < 6; layer += 1) {
      const one = hill.clone();
      const width = 7.6 - layer * 0.55;
      one.scale.set(width, 8, width);
      one.position.set(Math.sin(layer * 2) * 0.1, 0.2 + layer * 0.4, Math.cos(layer * 3) * 0.08 - 0.3);
      one.rotation.y = layer;
      board.add(one);
    }
    const sauce = topping();
    sauce.scale.set(5.2, 7, 5.2);
    sauce.position.set(0, 2.46, -0.3);
    board.add(sauce);
    this.throne = new Vector3(0, 2.84, -0.25);

    for (let index = 0; index < 30; index += 1) {
      const angle = (index / 30) * Math.PI * 2;
      const near = Math.cos(angle) > 0.2;
      const one = near ? bush(random) : [tree, bush][index % 2](random);
      const far = 8.5 + random() * 0.4;
      one.position.set(Math.sin(angle) * far, 0, Math.cos(angle) * far * 0.74);
      if (this.sights.some((sight) => sight.position.distanceTo(one.position) < 1.35)) continue;
      one.scale.setScalar(near ? 0.5 : 0.75);
      board.add(one);
    }
    this.clouds = [[-13, 4.5, -16, 1.6], [3, 6.5, -24, 2], [14, 5, -18, 1.7]].map(([x, y, z, size]) => {
      const one = cloud(random);
      one.position.set(x, y, z);
      one.scale.setScalar(size);
      this.scene.add(one);
      return { one, x };
    });
    return board;
  }

  buildPodium(random) {
    const podium = new Group();
    podium.add(solid(new CylinderGeometry(7, 7.3, 0.5, 90), "#FFE3B0", { at: [0, -0.25, 0], cast: false }), solid(new TorusGeometry(7, 0.1, 10, 90), "#FF7A45", { at: [0, 0, 0], turn: [Math.PI / 2, 0, 0] }));
    ["#FFC93C", "#FF8A5C", "#FF6F91", "#8B7BE8"].forEach((color, ring) => {
      podium.add(solid(new TorusGeometry(2.3 + ring * 0.62, 0.24, 18, 80, Math.PI), color, { at: [0, 0, -2.6 - ring * 0.3] }));
      for (let index = 0; index <= 10 + ring * 2; index += 1) {
        const angle = (index / (10 + ring * 2)) * Math.PI;
        podium.add(solid(new SphereGeometry(0.06, 12, 10), glow("#FFF8DC", 1), { at: [Math.cos(angle) * (2.3 + ring * 0.62), Math.sin(angle) * (2.3 + ring * 0.62), -2.35 - ring * 0.3], cast: false }));
      }
    });
    this.blocks = CAST.map((look, index) => {
      const block = new Group();
      const body = solid(new RoundedBoxGeometry(1.06, 1, 0.9, 5, 0.06), paint(look.shirt ?? "#FFFFFF", { roughness: 0.6 }), { at: [0, -0.5, 0] });
      const lid = solid(new RoundedBoxGeometry(1.14, 0.09, 0.98, 4, 0.04), "#FFFFFF", { at: [0, -0.02, 0] });
      block.add(body, lid);
      block.position.x = (index - 1.5) * 1.22;
      podium.add(block);
      const labels = [1, 2, 3, 4].map((place) => {
        const label = lettering(String(place), 0.62);
        label.material.depthTest = true;
        podium.add(label);
        return label;
      });
      return { block, body, labels };
    });
    this.confetti = Array.from({ length: 90 }, (_, index) => {
      const bit = solid(new CylinderGeometry(0.045, 0.045, 0.008, 8), new MeshStandardMaterial({ color: ["#FF6F91", "#FFC93C", "#5AB8EC", "#62C77A", "#FFFFFF"][index % 5], side: 2 }), { cast: false });
      podium.add(bit);
      return { bit, x: (random() - 0.5) * 9, z: -2 + random() * 3, speed: 0.55 + random() * 0.5, phase: random() * 7 };
    });
    for (const side of [-1, 1]) for (let index = 0; index < 3; index += 1) podium.add(solid(new CapsuleGeometry(0.3, 5, 10, 18), paint(index % 2 ? "#F0506E" : "#FF6F86"), { at: [side * (4.9 + index * 0.5), 2.2, -2.2] }));
    return podium;
  }

  resize(width, height, ratio = 1) {
    if (!width || !height || (this.size.width === width && this.size.height === height && this.size.ratio === ratio)) return;
    this.size = { width, height, ratio };
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** `phase` is "board", "turn", "scores" or "podium"; `since` is how long it has lasted. */
  draw({ party, phase, since, time, dt }) {
    const onBoard = phase === "board" || phase === "turn";
    const cut = this.onBoard !== onBoard;
    this.onBoard = onBoard;
    this.board.visible = onBoard;
    this.podium.visible = !onBoard;
    this.sea.time.value = time;
    this.clouds.forEach(({ one, x }, index) => (one.position.x = x + Math.sin(time * 0.05 + index) * 1.2));
    this.dice.forEach((die) => (die.visible = false));
    this.numbers.flat().forEach((one) => (one.visible = false));
    this.gulls.forEach(({ group }) => (group.visible = false));
    if (phase !== this.phase) this.done = new Set();
    this.phase = phase;
    const view = onBoard ? this.drawBoard({ party, phase, since, time, dt }) : this.drawPodium({ party, phase, since, time, dt });
    this.look(view, cut ? null : dt);
    this.bursts.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** The camera glides to its new place, or jumps there at a cut. Narrow screens stand further back. */
  look({ target, from, calm = 0.55 }, dt) {
    const away = from.clone().multiplyScalar(Math.max(1, 1.25 / this.camera.aspect));
    Object.assign(this.scene.fog, { near: away.length() + 6, far: away.length() + 44 });
    const goal = target.clone().add(away);
    if (!this.eye || dt === null) this.eye = { target: target.clone(), at: goal.clone() };
    const share = dt === null ? 1 : 1 - Math.exp(-dt / calm);
    this.eye.target.lerp(target, share);
    this.eye.at.lerp(goal, share);
    this.camera.position.copy(this.eye.at);
    this.camera.lookAt(this.eye.target);
  }

  once(key, action) {
    if (this.done.has(key)) return;
    this.done.add(key);
    action();
  }

  drawBoard({ party, phase, since, time, dt }) {
    const turn = phase === "turn" ? party.turn : null;
    const spots = this.racers.map((racer, index) => {
      const { buddy } = racer;
      const move = turn?.moves[index];
      const [dx, dz] = SPOTS[index];
      const offset = new Vector3(dx, 0.11, dz);
      let at = this.place(party.racers[index].space).clone().add(offset);
      let count = party.racers[index].pancakes;
      let facing = 0;
      let hop = 0;
      let drops = [];
      if (move) {
        const walked = MathUtils.clamp((since - FIRST_HOP) / HOP, 0, move.roll);
        const step = Math.min(move.roll - 1, Math.floor(walked));
        const share = walked - step;
        const from = this.place(move.from + step);
        const to = this.place(move.from + step + 1);
        at = from.clone().lerp(to, ease(clamp01(share))).add(offset);
        const moving = walked > 0 && walked < move.roll;
        hop = moving ? Math.sin(clamp01(share) * Math.PI) : 0;
        if (moving) facing = Math.atan2(to.x - from.x, to.z - from.z);
        const landed = since - arrival(move);
        count = move.before;
        if (landed > 0.35 && move.effect > 0) {
          count += move.effect;
          drops = Array.from({ length: move.effect }, (_, nth) => Math.max(0, 1.7 - (landed - 0.35 - nth * 0.22) ** 2 * 9) || 0);
          drops = drops.map((drop, nth) => (landed - 0.35 - nth * 0.22 < 0 ? null : drop));
          if (landed > 0.8) this.once(`gain${index}`, () => this.reward(at, buddy, index));
        }
        if (move.effect < 0) this.steal(index, at, landed, time, () => (count = Math.max(0, move.before + move.effect)));
        // What is left of the roll, above the head.
        const left = move.roll - Math.floor(walked + 0.02);
        if (since > TOSS && left > 0) {
          const number = this.numbers[index][left];
          number.visible = true;
          number.position.copy(at).add(new Vector3(0, 1.3 + count * THICK * TOKEN + hop * 0.25, 0));
        }
        this.toss(index, this.place(move.from).clone().add(offset), since, move.roll);
      }
      const posture = crowdPosture({ time, seed: racer.index });
      if (hop > 0) {
        const swing = Math.sin(time * 9 + index);
        for (const [name, side] of [["Left", 1], ["Right", -1]]) {
          posture.arms[name].tip.set(side * 0.4, 0.62 + side * swing * 0.1, side * swing * 0.2);
          posture.legs[name].ankle.y += hop * 0.1;
          posture.legs[name].ankle.z += side * swing * 0.14;
          posture.legs[name].point = hop * 0.5;
        }
      }
      buddy.object.scale.setScalar(TOKEN);
      buddy.object.position.copy(at);
      buddy.object.position.y += hop * 0.32;
      buddy.object.rotation.y += Math.atan2(Math.sin(facing - buddy.object.rotation.y), Math.cos(facing - buddy.object.rotation.y)) * Math.min(1, dt * 12);
      buddy.pose(posture, dt, time);
      racer.carry(count, { pull: hop ? Math.sin(time * 8 + index) * 1.6 : Math.sin(time * 1.4 + index) * 0.35, dt, drops });
      return at;
    });

    this.hostOnBoard(turn, since, time);
    if (!turn) {
      const angle = Math.sin(time * 0.13) * 0.16;
      return { target: new Vector3(0, -0.3, 0.3), from: new Vector3(Math.sin(angle) * 17, 12.4, Math.cos(angle) * 17), calm: 0.9 };
    }
    const you = spots[0];
    const over = since - arrival(turn.moves[0]);
    if (over > 1.1) {
      const sight = this.sights[party.games.indexOf(turn.game)];
      return { target: you.clone().lerp(sight.position, 0.6).add(new Vector3(0, 0.5, 0)), from: new Vector3(0, 2.7, 6.6), calm: 0.5 };
    }
    // Close for the throw, further back to follow the walk.
    const thrown = since < FIRST_HOP;
    return { target: you.clone().add(new Vector3(0, 0.75, 0)), from: thrown ? new Vector3(0, 2.6, 6.6) : new Vector3(0, 3.9, 8.6), calm: 0.42 };
  }

  /** Between the turns the cat sits on his pancakes; to start one, he bats the die of the player. */
  hostOnBoard(turn, since, time) {
    const { host } = this;
    if (!turn) {
      host.object.scale.setScalar(1.55);
      host.object.position.copy(this.throne);
      host.object.rotation.set(0, 0.15, 0);
      host.pose({ mood: time % 9 < 5 ? "stare" : "bliss" }, time);
      return;
    }
    const start = this.place(turn.moves[0].from);
    const inward = start.clone().multiplyScalar(-1).normalize();
    host.object.scale.setScalar(1);
    host.object.position.copy(start).addScaledVector(inward, 0.35).add(new Vector3(start.z < -1 ? 1 : -1.05, 0.03, 0));
    host.object.rotation.set(0, start.z < -1 ? -0.5 : 0.5, 0);
    const swing = Math.sin(clamp01(since / 0.7) * Math.PI);
    const watch = since > FIRST_HOP;
    const paw = start.z < -1 ? 1 : -1;
    host.pose({ mood: watch ? "stare" : "open", tongue: !watch && since < 1.1, wave: paw * swing, turn: watch ? 0.25 : 0.3, hop: swing * 0.5 }, time);
  }

  /** The die goes up, tumbles and comes down with the face of the roll towards the camera. */
  toss(index, from, since, value) {
    const die = this.dice[index];
    die.visible = since < FIRST_HOP + 0.25;
    if (!die.visible) return;
    const share = clamp01(since / TOSS);
    const rest = this.dice[index].scale.x;
    const side = index === 2 ? -1 : 1;
    const settled = new Quaternion().setFromUnitVectors(new Vector3(...NORMALS[value]), new Vector3(0, 0.55, 0.83).normalize());
    const spin = (1 - share) * (11 + index);
    die.quaternion.setFromAxisAngle(new Vector3(0.7, 0.4, 0.6).normalize(), spin).multiply(settled);
    const bounce = share < 0.62 ? 4 * (share / 0.62) * (1 - share / 0.62) * 1.25 : Math.abs(Math.sin(((share - 0.62) / 0.38) * Math.PI * 2)) * 0.22 * (1 - share);
    die.position.set(from.x + side * (0.2 + share * (index ? 0.35 : 0.72)), 0.12 + rest * 0.62 + bounce + (1 - share) * 0.5, from.z + 0.2 + share * 0.4);
    const gone = clamp01((since - FIRST_HOP) / 0.25);
    die.visible = gone < 1;
  }

  /** A gull flies down and off again with a pancake. */
  steal(index, at, landed, time, taken) {
    const { group, flap } = this.gulls[index];
    const share = (landed - 0.1) / 1.5;
    if (share > 0.5) taken();
    if (share <= 0 || share >= 1) return;
    group.visible = true;
    flap(time);
    const away = (share - 0.5) * 2;
    group.position.set(at.x + away * 3.2, at.y + 1.05 + away * away * 2.2, at.z - 0.1 - Math.abs(away));
    group.rotation.set(0, Math.PI / 2, 0);
    if (share > 0.5) this.once(`steal${index}`, () => this.bursts.add(at.clone().add(new Vector3(0, 1.1, 0.1)), 0.7, "#FFFFFF"));
  }

  reward(at, buddy, index) {
    buddy.cheer(1);
    this.bursts.add(at.clone().add(new Vector3(0, 1.1, 0.2)), index ? 0.7 : 1.1, "#FFC93C");
  }

  drawPodium({ party, phase, since, time, dt }) {
    const final = phase === "podium";
    const ranks = final ? standings(party) : (party.last?.ranks ?? [0, 1, 2, 3]);
    this.confetti.forEach(({ bit, x, z, speed, phase: turn }) => {
      bit.visible = final && since > 2.2;
      const fall = (since * speed + turn) % 5;
      bit.position.set(x + Math.sin(time + turn) * 0.2, 5 - fall, z);
      bit.rotation.set(time * 2 + turn, 0, time * 3 + turn);
    });
    this.racers.forEach((racer, index) => {
      const { buddy } = racer;
      const rank = ranks[index];
      const start = party.last?.before?.[index] ?? party.racers[index].pancakes;
      const gain = party.last?.gains?.[index] ?? 0;
      const grown = final ? ease(clamp01((since - 0.5 - (3 - rank) * 0.25) / 1)) : 0;
      const height = 0.2 + [1.15, 0.75, 0.45, 0.15][rank] * grown;
      const { block, body, labels } = this.blocks[index];
      block.position.y = height;
      body.scale.y = height + 0.02;
      body.position.y = -height / 2;
      labels.forEach((label, place) => {
        label.visible = final && grown > 0.9 && place === rank;
        label.position.set(block.position.x, height / 2 + 0.02, 0.62);
      });

      const first = 0.9 + (3 - rank) * 0.35;
      let count = party.racers[index].pancakes;
      let drops = [];
      let flop = 0;
      if (!final) {
        drops = Array.from({ length: gain }, (_, nth) => {
          const fallen = since - first - nth * 0.24;
          return fallen < 0 ? null : Math.max(0, 2.6 - 7 * fallen * fallen);
        });
        count = start + gain;
        // The last one gets its pancake in the face first.
        if (rank === 3) {
          const hit = since - first;
          flop = hit > 0 && hit < 1.9 ? (hit < 1.5 ? 1 : 1 - (hit - 1.5) / 0.4) : 0;
          if (hit > 0) drops = [0];
        }
      }
      const landed = since > first + gain * 0.24 + 0.5;
      const joy = final ? (rank === 0 && since > 2 ? 1 : rank < 3 && since > 2 && since < 4.5 ? 0.6 : 0) : rank === 0 && landed && since < first + 3.4 ? 1 : 0;
      if (joy) {
        buddy.cheer(0.3);
        this.once(`joy${index}`, () => this.bursts.add(new Vector3(block.position.x, height + 1.5, 0.3), 1.2, "#FFC93C"));
      }
      const posture = crowdPosture({ time, seed: racer.index, cheer: joy });
      if (rank === 3 && landed && !flop && !final) {
        posture.trunk.forward = 0.14;
        posture.head.turn = Math.sin(time * 3.4) * 0.3;
      }
      if (flop) {
        for (const [name, side] of [["Left", 1], ["Right", -1]]) posture.arms[name].tip.set(side * 0.46, 0.95 + Math.sin(time * 15 + side) * 0.08, 0.24);
        posture.head.side = Math.sin(time * 12) * 0.08;
      }
      buddy.object.scale.setScalar(1);
      buddy.object.rotation.y = -block.position.x * 0.05;
      buddy.object.position.set(block.position.x, height + 0.03, 0);
      buddy.pose(posture, dt, time);
      racer.carry(count, { pull: joy ? Math.sin(time * 9 + index) * 1.2 : Math.sin(time * 1.5 + index) * 0.3, dt, drops });
      const newest = racer.pancakes[Math.max(0, count - 1)];
      newest.rotation.x = flop * 1.45;
      if (flop) {
        newest.position.z = 0.29 * flop;
        newest.position.y = MathUtils.lerp(newest.position.y, -0.24, flop);
        racer.top.visible = count > 1;
        racer.top.position.y -= THICK;
      }
    });
    const { host } = this;
    const yours = ranks[0];
    const known = since > (final ? 2 : 2.6);
    // Beside the blocks; in front of them where the screen is narrow.
    const narrow = this.camera.aspect < 1;
    host.object.scale.setScalar(narrow ? 0.95 : 1.2);
    host.object.position.set(narrow ? 0 : -2.95, 0.02, narrow ? 1.5 : 0.35);
    host.object.rotation.set(0, narrow ? 0 : 0.42, 0);
    host.pose(!known ? { mood: "open", turn: 0.2 } : yours === 0 ? { mood: "bliss", wave: 1, hop: Math.abs(Math.sin(time * 6)) * 0.4 } : yours === 3 ? { mood: "open", tongue: true, turn: 0.2 } : { mood: "stare" }, time);
    const near = final ? 1.16 : 1;
    // On a narrow screen the panel takes the lower half.
    const low = narrow ? (final ? 2.1 : 0.9) : 0;
    return { target: new Vector3(narrow ? 0 : -0.45, (final ? 1.45 : 0.98) - low, 0), from: new Vector3(Math.sin(time * 0.3) * 0.5, 0.75 * near, 8.4 * near), calm: 0.7 };
  }

  dispose() {
    this.scene.traverse((node) => {
      node.geometry?.dispose();
      for (const material of [node.material].flat()) {
        material?.map?.dispose();
        material?.dispose?.();
      }
    });
    this.scene.background?.dispose?.();
    this.renderer.dispose();
  }
}
