import {
  BufferAttribute, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, Shape, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three"; // prettier-ignore
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { PLAY } from "../../../clinical/palette.js";

// The pieces that the worlds are built from.

/** Repeatable numbers between 0 and 1, so that a world looks the same each time. */
export function dice(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export const paint = (color, options) => new MeshStandardMaterial({ color, roughness: 0.85, ...options });
export const glow = (color, strength = 0.8) => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.5 });
export const flat = (color, opacity = 1) => new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

export function solid(geometry, material, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, cast = true, receive = true } = {}) {
  const mesh = new Mesh(geometry, typeof material === "string" ? paint(material) : material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  if (Array.isArray(size)) mesh.scale.set(...size);
  else mesh.scale.setScalar(size);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/** A vertical gradient that fills the screen behind a world. */
export function skyTexture(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 4, 512);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const halos = new Map();
/** A soft disc of light. */
export function halo(color, size, opacity = 0.6) {
  if (!halos.has(color)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    const tone = new Color(color).getStyle().replace("rgb(", "").replace(")", "");
    gradient.addColorStop(0, `rgba(${tone},1)`);
    gradient.addColorStop(0.35, `rgba(${tone},0.45)`);
    gradient.addColorStop(1, `rgba(${tone},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    halos.set(color, texture);
  }
  const sprite = new Sprite(new SpriteMaterial({ map: halos.get(color), opacity, depthWrite: false, fog: false }));
  sprite.scale.setScalar(size);
  return sprite;
}

/** Colours a geometry from its lowest to its highest point. */
export function shaded(geometry, low, high) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const from = new Color(low);
  const to = new Color(high);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const tone = new Color();
  for (let index = 0; index < position.count; index += 1) {
    tone.copy(from).lerp(to, (position.getY(index) - min.y) / (max.y - min.y || 1)).toArray(colors, index * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}
const shadedPaint = (options) => paint("#FFFFFF", { vertexColors: true, ...options });

export function cloud(random, { color = "#FFFFFF", shade = "#CFE3F5" } = {}) {
  const puffs = [];
  const count = 5 + Math.floor(random() * 3);
  for (let index = 0; index < count; index += 1) {
    const across = (index / (count - 1)) * 2 - 1;
    const radius = (1 - across * across * 0.55) * (0.42 + random() * 0.18);
    const puff = new SphereGeometry(radius, 20, 14);
    puff.translate(across * 1.05, radius * 0.62, (random() - 0.5) * 0.35);
    puffs.push(puff);
  }
  const geometry = mergeGeometries(puffs);
  // A flat belly.
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1) position.setY(index, Math.max(position.getY(index), position.getY(index) * 0.12));
  return solid(shaded(geometry, shade, color), shadedPaint({ roughness: 1, emissive: color, emissiveIntensity: 0.12 }), { cast: false, receive: false });
}

/** Bumps that make foliage and bushes look less like balls. */
export function leafy(radius, random, detail = 5, depth = 0.035) {
  const geometry = mergeVertices(new IcosahedronGeometry(radius, detail).deleteAttribute("uv").deleteAttribute("normal"));
  const { position } = geometry.attributes;
  const seed = random() * 10;
  const point = new Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    const k = 7 / radius;
    const bump = Math.sin(point.x * k + seed) * Math.sin(point.y * k * 1.1 + seed * 2) * Math.sin(point.z * k * 0.9 + seed * 3);
    point.multiplyScalar(1 + depth * bump);
    position.setXYZ(index, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function tree(random, { leaf = "#63C06B", shade = "#2F8F55", trunk = "#8A5B3D", fruit = null } = {}) {
  const group = new Group();
  const height = 1.1 + random() * 0.3;
  group.add(solid(new CylinderGeometry(0.1, 0.17, height, 12), trunk, { at: [0, height / 2, 0] }));
  const crowns = [[0, height + 0.55, 0, 0.78], [-0.52, height + 0.25, 0.1, 0.52], [0.55, height + 0.3, 0.05, 0.55], [0.08, height + 1.02, -0.05, 0.5]].map(([x, y, z, r]) => leafy(r, random).translate(x, y, z));
  const crown = shaded(mergeGeometries(crowns), shade, leaf);
  group.add(solid(crown, shadedPaint()));
  if (fruit) {
    for (let index = 0; index < 9; index += 1) {
      const angle = random() * Math.PI;
      const level = random() * 1.1;
      group.add(solid(new SphereGeometry(0.085, 16, 12), paint(fruit, { roughness: 0.45 }), { at: [Math.cos(angle) * (0.85 - level * 0.35), height + 0.1 + level, 0.55 + Math.sin(angle) * 0.18 - level * 0.12] }));
    }
  }
  return group;
}

export function pine(random, { leaf = "#3B8A6A", shade = "#1E5A4C" } = {}) {
  const tiers = [0, 1, 2].map((tier) => new ConeGeometry(0.62 - tier * 0.15, 0.9, 14).translate(0, 0.75 + tier * 0.48, 0));
  const group = new Group();
  group.add(solid(new CylinderGeometry(0.07, 0.1, 0.5, 8), "#6B4632", { at: [0, 0.2, 0] }), solid(shaded(mergeGeometries(tiers), shade, leaf), shadedPaint()));
  group.scale.setScalar(0.85 + random() * 0.5);
  return group;
}

export function bush(random, leaf = "#58B368", shade = "#2F8450") {
  return solid(shaded(mergeGeometries([leafy(0.4, random), leafy(0.3, random).translate(0.38, -0.05, 0.08), leafy(0.28, random).translate(-0.36, -0.06, 0.04)]), shade, leaf), shadedPaint());
}

/** A band of hills across the whole view. */
export function hills({ z, height, rise, color, seed = 0, width = 60, base = -3, top = null }) {
  const shape = new Shape();
  shape.moveTo(-width / 2, base);
  for (let step = 0; step <= 80; step += 1) {
    const x = -width / 2 + (width * step) / 80;
    shape.lineTo(x, height + rise * (Math.sin(x * 0.33 + seed) * 0.6 + Math.sin(x * 0.71 + seed * 2.3) * 0.4));
  }
  shape.lineTo(width / 2, base);
  const geometry = new ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.9, bevelSegments: 6, curveSegments: 1 });
  return solid(top ? shaded(geometry, color, top) : geometry, top ? shadedPaint() : color, { at: [0, 0, z], cast: false });
}

/** Mountains with facets and, if wanted, snow. */
export function mountain(random, { radius = 3, height = 3, low = "#6D5BB0", high = "#B59BE0", snow = null }) {
  const geometry = new ConeGeometry(radius, height, 9, 6).toNonIndexed();
  const { position } = geometry.attributes;
  const point = new Vector3();
  const seed = random() * 20;
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    const wobble = Math.sin(point.x * 3.1 + seed) * Math.cos(point.z * 2.7 + point.y * 1.9 + seed);
    const share = 1 - (point.y + height / 2) / height;
    position.setXYZ(index, point.x * (1 + 0.16 * wobble), point.y + 0.22 * wobble * share * (point.y > -height / 2 + 0.01 ? 1 : 0), point.z * (1 + 0.16 * wobble));
  }
  geometry.computeVertexNormals();
  shaded(geometry, low, high);
  if (snow) {
    const tone = new Color(snow);
    for (let index = 0; index < position.count; index += 1) if (position.getY(index) > height * 0.2) tone.toArray(geometry.attributes.color.array, index * 3);
  }
  return solid(geometry, shadedPaint({ flatShading: true }), { cast: false });
}

/** The balance board of the project: a plywood plate with its grip and a dome below. */
export function balanceBoard(radius = 0.36) {
  const group = new Group();
  const plate = new Group();
  plate.add(solid(new CylinderGeometry(radius, radius, 0.032, 64), "#E8CFA0", { at: [0, -0.016, 0] }));
  plate.add(solid(new TorusGeometry(radius, 0.016, 12, 64), "#F1DDB6", { at: [0, -0.016, 0], turn: [Math.PI / 2, 0, 0] }));
  const grip = paint("#2E323B", { roughness: 0.95 });
  for (let index = 0; index < 6; index += 1) {
    const start = (index / 6) * Math.PI * 2 + 0.07;
    plate.add(solid(new RingGeometry(radius * 0.3, radius * 0.93, 20, 1, start, Math.PI / 3 - 0.14), grip, { at: [0, 0.002, 0], turn: [-Math.PI / 2, 0, 0], cast: false }));
  }
  const dome = new LatheGeometry(Array.from({ length: 12 }, (_, index) => new Vector2(Math.sin((index / 11) * (Math.PI / 2)) * radius * 0.5, -0.032 - Math.cos((index / 11) * (Math.PI / 2)) * 0.075)), 48);
  plate.add(solid(dome, paint("#3A404C", { side: 2 })));
  group.add(plate);
  group.plate = plate;
  return group;
}

export function starGeometry(radius = 0.2, depth = 0.07) {
  const shape = new Shape();
  for (let index = 0; index < 10; index += 1) {
    const reach = index % 2 ? radius * 0.52 : radius;
    const angle = (index / 10) * Math.PI * 2 + Math.PI / 2;
    shape[index ? "lineTo" : "moveTo"](Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: radius * 0.14, bevelThickness: radius * 0.14, bevelSegments: 4 }).translate(0, 0, -depth / 2);
}

export function balloon(radius, color) {
  const group = new Group();
  const points = Array.from({ length: 25 }, (_, index) => {
    const angle = (index / 24) * Math.PI;
    const narrow = angle > Math.PI / 2 ? 1 - 0.16 * Math.sin((angle - Math.PI / 2) * 1.0) ** 2 : 1;
    return new Vector2(Math.max(0.0001, Math.sin(angle) * radius * 0.92 * narrow), Math.cos(angle) * radius * (angle > Math.PI / 2 ? 1.18 : 1));
  });
  const skin = paint(color, { roughness: 0.22, emissive: color, emissiveIntensity: 0.38, side: 2 });
  group.add(solid(new LatheGeometry(points, 40), skin));
  group.add(solid(new ConeGeometry(radius * 0.13, radius * 0.16, 16), skin, { at: [0, -radius * 1.22, 0] }));
  const thread = new CatmullRomCurve3([0, 1, 2, 3, 4].map((step) => new Vector3(Math.sin(step * 1.9) * radius * 0.09, -radius * (1.28 + step * 0.36), 0)));
  group.add(solid(new TubeGeometry(thread, 24, 0.006, 6), "#FFFFFF", { cast: false }));
  const light = solid(new SphereGeometry(radius * 0.2, 16, 12), flat("#FFFFFF", 0.6), { at: [-radius * 0.42, radius * 0.42, radius * 0.68], size: [0.8, 1.25, 0.4], cast: false });
  light.rotation.z = -0.5;
  group.add(light);
  return group;
}

const FRUITS = {
  apple: { color: "#E8383B", squash: 0.92, leaf: true },
  orange: { color: "#FF9A1F", squash: 0.97, leaf: true },
  plum: { color: "#8A4BD0", squash: 1.02, leaf: false },
  lemon: { color: "#FFD62E", squash: 1.18, leaf: true },
};
export const FRUIT_NAMES = Object.keys(FRUITS);

export function fruit(radius, name) {
  const { color, squash, leaf } = FRUITS[name];
  const group = new Group();
  const geometry = new SphereGeometry(radius, 36, 28);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const ring = Math.hypot(x, z) / radius;
    // The hollow around the stalk.
    position.setY(index, y * squash - (y > 0 ? 1 : -0.5) * radius * 0.2 * Math.max(0, 1 - ring * 2.2) ** 1.5);
  }
  geometry.computeVertexNormals();
  group.add(solid(geometry, paint(color, { roughness: 0.3, emissive: color, emissiveIntensity: 0.25 })));
  group.add(solid(new CylinderGeometry(radius * 0.035, radius * 0.05, radius * 0.45, 8), "#6B4326", { at: [0, radius * squash * 0.98, 0], turn: [0, 0, 0.2] }));
  if (leaf) group.add(solid(new SphereGeometry(radius * 0.3, 16, 8), "#4DB35B", { at: [radius * 0.3, radius * squash * 1.12, 0], turn: [0.3, 0, 0.45], size: [1, 0.16, 0.5] }));
  return group;
}

/** An arc of light around a target that shows how much time or progress is left. */
export class Dial {
  constructor(radius, color, width = 0.022) {
    this.object = new Group();
    this.radius = radius;
    this.width = width;
    this.material = flat(color, 0.95);
    this.object.add(solid(new TorusGeometry(radius, width * 0.55, 8, 72), flat("#FFFFFF", 0.35), { cast: false, receive: false }));
    this.arc = null;
    this.shown = -1;
  }

  set(share) {
    const step = Math.round(Math.min(1, Math.max(0, share)) * 72);
    if (step === this.shown) return;
    this.shown = step;
    if (this.arc) {
      this.object.remove(this.arc);
      this.arc.geometry.dispose();
      this.arc = null;
    }
    if (!step) return;
    this.arc = solid(new TorusGeometry(this.radius, this.width, 10, Math.max(3, step), (step / 72) * Math.PI * 2), this.material, { cast: false, receive: false });
    this.arc.rotation.set(0, Math.PI, Math.PI / 2);
    this.object.add(this.arc);
  }
}

let plusTexture = null;
function plusOne() {
  if (!plusTexture) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 160;
    const context = canvas.getContext("2d");
    context.font = "800 120px 'Inter Variable', Inter, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    context.lineWidth = 22;
    context.strokeStyle = "#10243A";
    context.strokeText("+1", 128, 84);
    context.fillStyle = "#FFFFFF";
    context.fillText("+1", 128, 84);
    plusTexture = new CanvasTexture(canvas);
    plusTexture.colorSpace = SRGBColorSpace;
  }
  return new Sprite(new SpriteMaterial({ map: plusTexture, transparent: true, depthTest: false, fog: false }));
}

const CONFETTI = ["#FFD23F", "#FFFFFF", "#FF5D73", "#2EC4B6", "#5AA9FF", "#FF9A3D"];
const LIFE = 1.1;

/** Confetti and a +1 where something was done. */
export class Bursts {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  add(point, size = 1, color = null) {
    const random = dice(Math.floor(point.x * 1000 + this.list.length * 77 + 5000));
    const count = 34;
    const mesh = new InstancedMesh(new PlaneGeometry(0.045, 0.03), new MeshBasicMaterial({ side: 2, transparent: true }), count);
    mesh.frustumCulled = false;
    const bits = Array.from({ length: count }, (_, index) => {
      mesh.setColorAt(index, new Color(color && index % 2 ? color : CONFETTI[index % CONFETTI.length]));
      const angle = random() * Math.PI * 2;
      const up = random() * 1.6 - 0.45;
      const speed = 1.1 + random() * 1.3;
      return { speed: new Vector3(Math.cos(angle) * speed, up * speed + 0.7, Math.sin(angle) * speed * 0.6), spin: random() * 14, turn: random() * 6 };
    });
    const plus = plusOne();
    const group = new Group();
    group.position.copy(point);
    group.add(mesh, plus);
    this.scene.add(group);
    this.list.push({ group, mesh, plus, bits, size, age: 0 });
  }

  update(dt) {
    const dummy = new Object3D();
    this.list = this.list.filter((burst) => {
      burst.age += dt;
      const share = burst.age / LIFE;
      if (share >= 1) {
        this.scene.remove(burst.group);
        burst.mesh.geometry.dispose();
        burst.mesh.material.dispose();
        return false;
      }
      burst.bits.forEach((bit, index) => {
        const t = burst.age;
        const drag = (1 - Math.exp(-3 * t)) / 3;
        dummy.position.set(bit.speed.x * drag, bit.speed.y * drag - 0.9 * t * t, bit.speed.z * drag).multiplyScalar(burst.size);
        dummy.rotation.set(bit.turn + bit.spin * t, bit.spin * t * 0.7, bit.turn);
        dummy.scale.setScalar(burst.size * Math.min(1, (1 - share) * 3));
        dummy.updateMatrix();
        burst.mesh.setMatrixAt(index, dummy.matrix);
      });
      burst.mesh.instanceMatrix.needsUpdate = true;
      const pop = Math.min(1, burst.age / 0.16);
      burst.plus.scale.set(0.42 * burst.size * pop, 0.2625 * burst.size * pop, 1);
      burst.plus.position.y = (0.18 + 0.35 * share) * burst.size;
      burst.plus.material.opacity = Math.min(1, (1 - share) * 2.5);
      return true;
    });
  }
}

/** Still or slowly flowing water with moving light on it. */
export function water({ width, depth, deep, light, flow = [0, 0.02], scale = 1, opacity = 1 }) {
  const material = paint(deep, { roughness: 0.25, metalness: 0, transparent: opacity < 1, opacity });
  const time = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.uniforms.light = { value: new Color(light) };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float time; uniform vec3 light; varying vec2 vPlace;
        float ripple(vec2 p) {
          float value = 0.0;
          for (int i = 0; i < 3; i++) { float k = float(i); p += vec2(sin(p.y * 1.7 + time * (0.6 + 0.2 * k) + k), cos(p.x * 1.4 - time * 0.5 + k * 2.0)) * 0.55; value += sin(p.x * 1.3 + k) * sin(p.y * 1.1 - k); p *= 1.7; }
          return value / 3.0;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 place = (vPlace + vec2(${flow[0].toFixed(3)}, ${flow[1].toFixed(3)}) * time) * ${scale.toFixed(2)};
        float crest = smoothstep(0.24, 0.5, ripple(place * vec2(0.8, 1.6))) ;
        diffuseColor.rgb = mix(diffuseColor.rgb, light, crest * 0.4 + 0.12 * ripple(place * 0.3));`,
      );
  };
  const mesh = solid(new PlaneGeometry(width, depth), material, { turn: [-Math.PI / 2, 0, 0], cast: false });
  mesh.time = time;
  return mesh;
}

/** A ring lying on the ground. */
export const groundRing = (inner, outer, material) => solid(new RingGeometry(inner, outer, 72), material, { turn: [-Math.PI / 2, 0, 0], cast: false, receive: false });
export const groundDisc = (radius, material) => solid(new CircleGeometry(radius, 64), material, { turn: [-Math.PI / 2, 0, 0], cast: false });
export { PLAY };
