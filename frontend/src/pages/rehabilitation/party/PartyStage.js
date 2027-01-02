import {
  CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, MathUtils, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from "three"; // prettier-ignore
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Buddy, PEOPLE } from "../game3d/buddy.js";
import { Bursts, cloud, dice, glow, paint, skyTexture, solid } from "../game3d/kit.js";
import { THICK, pancake, topping } from "../game3d/pancakeTower.js";
import { crowdPosture } from "../game3d/postures.js";
import { crowd } from "../game3d/stands.js";
import { POSES, Tabby } from "../game3d/tabby.js";
import { standings } from "./partyGame.js";

// The stage of the party in 3D, where everyone meets and the pancakes are handed out. Like GameStage
// it draws the moment that it is given and keeps no clock of its own.

const MOST = 40;
// Who is who: the player, then the rivals in the order of partyGame.js.
const CAST = [{ ...PEOPLE[0], tail: "low", shirt: "#FF7A45", block: "#FF7A45" }, { ...PEOPLE[1], block: "#FFC93C", top: 0.36 }, { ...PEOPLE[7], block: "#2FA58E" }, { ...PEOPLE[2], block: "#8B7BE8" }];
// The others, who come to watch.
const FRIENDS = [[-3.45, -0.9, 5], [-2.55, -1.2, 9], [-1.22, -1.3, 6], [1.22, -1.3, 4], [2.55, -1.2, 8], [3.45, -0.9, 3]];
const HABITS = ["stare", "stretch", "wash", "lounge", "yarn", "loaf", "pounce", "belly", "box", "tongue"];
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

/** A player with its pancakes on the head. */
class Racer {
  constructor(look, index, random) {
    this.buddy = new Buddy({ ...look, seed: index * 1.7 });
    this.index = index;
    this.stack = new Group();
    this.stack.position.set(0, look.top ?? 0.275, -0.01);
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
  constructor(canvas) {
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
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 0.5, far: 34 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    const front = new DirectionalLight("#FFFFFF", 0.9);
    front.position.set(0, 3, 10);
    this.scene.add(sun, front);

    const random = dice(11);
    this.podium = this.buildPodium(random);
    this.scene.add(this.podium);
    this.clouds = [[-13, 4.5, -16, 1.6], [3, 6.5, -24, 2], [14, 5, -18, 1.7]].map(([x, y, z, size]) => {
      const one = cloud(random);
      one.position.set(x, y, z);
      one.scale.setScalar(size);
      this.scene.add(one);
      return { one, x };
    });
    this.racers = CAST.map((look, index) => new Racer(look, index, random));
    this.racers.forEach(({ buddy }) => this.scene.add(buddy.object));
    this.host = new Tabby();
    this.scene.add(this.host.object);
    this.friends = new Group();
    this.cheer = crowd(this.friends, FRIENDS);
    this.friends.position.y = 0.3;
    this.friends.add(solid(new RoundedBoxGeometry(8, 0.3, 1.3, 4, 0.06), "#FFFFFF", { at: [0, -0.15, -1.1] }));
    this.scene.add(this.friends);
    this.bursts = new Bursts(this.scene);
    this.eye = null;
    this.size = {};
    this.phase = null;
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
      const body = solid(new RoundedBoxGeometry(1.06, 1, 0.9, 5, 0.06), paint(look.block, { roughness: 0.6 }), { at: [0, -0.5, 0] });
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

  /** `phase` is "welcome", "scores" or "podium"; `since` is how long it has lasted. */
  draw({ party, phase, since, time, dt }) {
    this.clouds.forEach(({ one, x }, index) => (one.position.x = x + Math.sin(time * 0.05 + index) * 1.2));
    const cut = phase !== this.phase;
    if (cut) this.done = new Set();
    this.phase = phase;
    this.friends.visible = phase === "welcome";
    this.look(phase === "welcome" ? this.drawWelcome({ time, dt }) : this.drawPodium({ party, phase, since, time, dt }), cut ? null : dt);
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

  /** Everyone waits for the first game, and waves now and then. */
  drawWelcome({ time, dt }) {
    this.confetti.forEach(({ bit }) => (bit.visible = false));
    this.racers.forEach((racer, index) => {
      const { block, body, labels } = this.blocks[index];
      const height = 0.2;
      block.position.y = height;
      body.scale.y = height + 0.02;
      body.position.y = -height / 2;
      labels.forEach((label) => (label.visible = false));
      const wave = clamp01(Math.sin(time * 0.9 - index * 1.3) * 2 - 0.9);
      const posture = crowdPosture({ time, seed: racer.index });
      posture.arms.Left.tip.lerp(new Vector3(0.5 + Math.sin(time * 9) * 0.1, 1.28, 0.16), ease(wave));
      racer.buddy.object.position.set(block.position.x, height + 0.03, 0);
      racer.buddy.object.rotation.y = -block.position.x * 0.05;
      racer.buddy.pose(posture, dt, time);
      racer.carry(0, { dt });
    });
    this.cheer({ time, dt, hits: 0 });
    const narrow = this.camera.aspect < 1;
    this.host.object.scale.setScalar(1.05);
    this.host.object.position.set(0, 0.02, 1.1);
    this.host.object.rotation.set(0, 0, 0);
    // He says hello, then does as he likes.
    const moment = time % 41;
    const wave = Math.abs(Math.sin(moment * 2.1));
    this.host.pose(moment < 3 ? { ...POSES.hello, wave } : POSES[HABITS[Math.floor((moment - 3) / 3.8)]], time);
    // The panel covers the left of a wide screen, and nearly all of a narrow one.
    const wide = this.camera.aspect > 1.3;
    return { target: new Vector3(wide ? -2 : 0, narrow ? 0.4 : 0.95, 0), from: new Vector3(Math.sin(time * 0.2) * 0.4, 1.1, 13.2), calm: 0.8 };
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
    // He shows the blocks, then what he thinks of the patient's place.
    const verdict = [{ ...POSES.cheer, hop: Math.abs(Math.sin(time * 6)) * 0.4 }, POSES.wow, POSES.tongue, final ? POSES.nap : POSES.hide][yours];
    host.pose(known ? verdict : { ...POSES.point, point: narrow ? 0 : -1, turn: 0.3 }, time);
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
