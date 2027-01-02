import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from "three"; // prettier-ignore
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { PLAYER } from "./bodyPose.js";

// The characters of the games: round head, simple face, soft limbs without visible joints. They are
// built here from a few shapes, and a posture (postures.js) moves them. Metres, +y up, facing +z,
// with their left hand at +x.

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const SIDES = ["Left", "Right"];
const HEAD = 0.262;
const CHEST = PLAYER.shoulder - PLAYER.hip;
const ARM = 0.222;
const LEG = 0.239;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ease = (low, high, value) => {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};
const skinPaint = (color, roughness = 0.55) => new MeshStandardMaterial({ color, roughness });

function part(geometry, material, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] } = {}) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.scale.set(...size);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The middle joint of a limb of two bones from `a` to `b`, bent towards `pole`. */
export function bend(a, b, first, second, pole) {
  const axis = b.clone().sub(a);
  const length = clamp(axis.length(), Math.abs(first - second) + 1e-4, first + second - 1e-4);
  axis.normalize();
  const along = (first * first - second * second + length * length) / (2 * length);
  const out = Math.sqrt(Math.max(0, first * first - along * along));
  const side = pole.clone().addScaledVector(axis, -pole.dot(axis));
  if (side.lengthSq() < 1e-8) side.copy(Z);
  return a.clone().addScaledVector(axis, along).addScaledVector(side.normalize(), out);
}

const STEPS = 18;
const AROUND = 18;

/** A soft tube with its own width along the way, closed by round ends, that is bent every picture. */
class Tube {
  constructor(material, width) {
    this.width = width;
    const geometry = new BufferGeometry();
    const count = (STEPS + 1) * (AROUND + 1);
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(count * 3), 3));
    const index = [];
    for (let i = 0; i < STEPS; i += 1) {
      for (let k = 0; k < AROUND; k += 1) {
        const a = i * (AROUND + 1) + k;
        index.push(a, a + 1, a + AROUND + 1, a + 1, a + AROUND + 2, a + AROUND + 1);
      }
    }
    geometry.setIndex(index);
    this.mesh = part(geometry, material);
    this.mesh.frustumCulled = false;
  }

  /** From `a` past `joint` to `b`, of which the share from 0 to `until` is covered. */
  lay(a, joint, b, until = 1) {
    const { position, normal } = this.mesh.geometry.attributes;
    const middle = a.clone().add(b).multiplyScalar(0.5);
    const control = joint.clone().multiplyScalar(1.6).addScaledVector(middle, -0.6);
    const at = (t) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(control, 2 * t * (1 - t)).addScaledVector(b, t * t);
    const along = (t) => control.clone().sub(a).multiplyScalar(2 * (1 - t)).addScaledVector(b.clone().sub(control), 2 * t).normalize();
    let side = null;
    const point = new Vector3();
    for (let i = 0; i <= STEPS; i += 1) {
      const t = (i / STEPS) * until;
      const ahead = along(t);
      side = side ? side.addScaledVector(ahead, -side.dot(ahead)).normalize() : new Vector3().crossVectors(ahead, Math.abs(ahead.z) < 0.9 ? Z : X).normalize();
      const up = new Vector3().crossVectors(ahead, side);
      const centre = at(t);
      const radius = this.width(i / STEPS);
      for (let k = 0; k <= AROUND; k += 1) {
        const angle = (k / AROUND) * Math.PI * 2;
        point.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        const place = i * (AROUND + 1) + k;
        normal.setXYZ(place, point.x, point.y, point.z);
        position.setXYZ(place, centre.x + point.x * radius, centre.y + point.y * radius, centre.z + point.z * radius);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    return along(until);
  }
}

/** The shape of every head: a ball with a softer chin. Also used for what lies on the head. */
function headShape(geometry) {
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1) {
    const y = position.getY(index) / HEAD;
    const narrow = 1 - 0.13 * ease(0, 1, -y) + 0.02 * ease(0, 1, y);
    position.setXYZ(index, position.getX(index) * 1.02 * narrow, position.getY(index) * 0.97, position.getZ(index) * 0.95 * narrow);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const FACE = { width: 768, height: 640, phi: 1.02, top: 0.27, bottom: 0.79 };

/** The face is drawn, and laid on the head: "calm", "blink", "joy" or "focus". */
function faceTexture(mood, { brow, lips = "#B4463E", lashes, beard, moustache, iris, freckles, eye = 1, apart = 1, browWidth = 15, old, muzzle, screen, eyeless, wide = 1 }) {
  const canvas = document.createElement("canvas");
  canvas.width = FACE.width;
  canvas.height = FACE.height;
  const c = canvas.getContext("2d");
  const middle = FACE.width / 2;
  const eyeY = 300;
  c.lineCap = "round";
  c.lineJoin = "round";
  const ink = screen ? "#6FF0FF" : "#2A1B18";
  if (screen) {
    c.fillStyle = "#1B2440";
    c.beginPath();
    c.roundRect(70, 130, FACE.width - 140, 470, 130);
    c.fill();
  }
  if (muzzle) {
    c.fillStyle = muzzle;
    c.beginPath();
    c.ellipse(middle, 455, 138, 100, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (const side of [-1, 1]) {
    const cheek = c.createRadialGradient(middle + side * 190, 408, 4, middle + side * 190, 408, 66);
    cheek.addColorStop(0, "rgba(255,92,92,0.42)");
    cheek.addColorStop(1, "rgba(255,92,92,0)");
    c.fillStyle = cheek;
    c.fillRect(0, 300, FACE.width, 220);
    if (eyeless) continue;
    const x = middle + side * 116 * apart;
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = 15;
    if (mood === "blink" || mood === "joy") {
      c.beginPath();
      if (mood === "joy") c.ellipse(x, eyeY + 22, 39, 42, 0, Math.PI * 1.06, Math.PI * 1.94);
      else c.ellipse(x, eyeY + 2, 35, 15, 0, Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
    } else {
      c.beginPath();
      c.ellipse(x, eyeY, 31 * eye, (mood === "focus" ? 39 : 45) * eye, 0, 0, Math.PI * 2);
      c.fill();
      if (iris) {
        c.fillStyle = iris;
        c.beginPath();
        c.ellipse(x, eyeY + 7, 22 * eye, 31 * eye, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = ink;
        c.beginPath();
        c.ellipse(x, eyeY + 3, 13 * eye, 19 * eye, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#FFFFFF";
      c.beginPath();
      c.ellipse(x - 9, eyeY - 17, 11, 13, 0, 0, Math.PI * 2);
      c.ellipse(x + 11, eyeY + 19, 5, 6, 0, 0, Math.PI * 2);
      c.fill();
      if (lashes) {
        c.strokeStyle = ink;
        c.lineWidth = 10;
        c.beginPath();
        c.moveTo(x + side * 24, eyeY - 33);
        c.quadraticCurveTo(x + side * 38, eyeY - 40, x + side * 47, eyeY - 52);
        c.stroke();
      }
    }
    if (freckles) {
      c.fillStyle = freckles;
      for (const [dx, dy] of [[52, 78], [78, 66], [70, 96], [98, 88], [40, 100]]) {
        c.beginPath();
        c.arc(middle + side * (dx + 52), eyeY + dy, 6.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (old) {
      c.strokeStyle = old;
      c.lineWidth = 6;
      for (const dy of [-10, 12]) {
        c.beginPath();
        c.moveTo(x + side * 54, eyeY + dy);
        c.lineTo(x + side * 76, eyeY + dy * 2);
        c.stroke();
      }
    }
    if (!brow) continue;
    const lift = mood === "joy" ? 20 : mood === "focus" ? -10 : 0;
    c.strokeStyle = brow;
    c.lineWidth = browWidth;
    c.beginPath();
    c.moveTo(x - side * 34, eyeY - 88 - lift + (mood === "focus" ? 9 : 0));
    c.quadraticCurveTo(x + side * 4, eyeY - 108 - lift, x + side * 40, eyeY - 84 - lift * 0.8);
    c.stroke();
  }
  if (moustache) {
    c.fillStyle = moustache;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(middle, 410);
      c.bezierCurveTo(middle + side * 60, 380, middle + side * 120, 420, middle + side * 150, 452);
      c.bezierCurveTo(middle + side * 110, 478, middle + side * 40, 478, middle, 446);
      c.fill();
    }
  }
  if (beard) {
    c.strokeStyle = beard;
    c.lineWidth = 34;
    c.beginPath();
    c.moveTo(middle - 62, 452);
    c.quadraticCurveTo(middle - 30, 426, middle, 440);
    c.quadraticCurveTo(middle + 30, 426, middle + 62, 452);
    c.stroke();
  }
  if (mood === "joy") {
    c.beginPath();
    c.moveTo(middle - 66, 462);
    c.quadraticCurveTo(middle, 482, middle + 66, 462);
    c.quadraticCurveTo(middle + 54, 552, middle, 552);
    c.quadraticCurveTo(middle - 54, 552, middle - 66, 462);
    c.closePath();
    c.fillStyle = "#7E2230";
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = "#FF7F86";
    c.beginPath();
    c.ellipse(middle, 552, 42, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#FFFFFF";
    c.fillRect(middle - 70, 452, 140, 31);
    c.restore();
  } else {
    c.strokeStyle = lips;
    c.lineWidth = 14;
    const half = (mood === "focus" ? 34 : 54) * wide;
    c.beginPath();
    c.moveTo(middle - half, 472);
    c.quadraticCurveTo(middle, mood === "focus" ? 490 : 500 + 16 * wide, middle + half, 472);
    c.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Where hair begins, in radians above the eyes, by the angle around the head (0 is the front).
const HAIRLINES = {
  swept: [[-3.2, -0.95], [-1.95, -0.9], [-1.62, -0.05], [-1.4, 0.05], [-1.22, -0.28], [-1.02, 0.02], [-0.72, 0.42], [-0.42, 0.72], [-0.3, 0.74], [-0.02, 0.52], [0.5, 0.36], [0.92, 0.18], [1.15, -0.12], [1.24, -0.28], [1.42, 0.05], [1.62, -0.05], [1.95, -0.9], [3.2, -0.95]],
  short: [[-3.2, -0.62], [-2, -0.55], [-1.6, 0.05], [-1.3, 0.02], [-1.08, 0.2], [-0.9, 0.52], [-0.5, 0.6], [0, 0.55], [0.5, 0.62], [0.9, 0.52], [1.08, 0.2], [1.3, 0.02], [1.6, 0.05], [2, -0.55], [3.2, -0.62]],
  high: [[-3.2, -0.55], [-2, -0.45], [-1.6, 0.1], [-1.25, 0.05], [-1.05, 0.4], [-0.6, 0.82], [0, 0.86], [0.6, 0.82], [1.05, 0.4], [1.25, 0.05], [1.6, 0.1], [2, -0.45], [3.2, -0.55]],
  bob: [[-3.2, -0.9], [-1.2, -0.85], [-1.0, -0.62], [-0.93, 0.05], [-0.8, 0.32], [0, 0.34], [0.8, 0.32], [0.93, 0.05], [1.0, -0.62], [1.2, -0.85], [3.2, -0.9]],
  long: [[-3.2, -1.1], [-1.25, -1], [-1.04, -0.55], [-0.98, 0.1], [-0.72, 0.5], [-0.3, 0.74], [0.1, 0.84], [0.45, 0.62], [0.85, 0.4], [1.0, 0.1], [1.04, -0.55], [1.25, -1], [3.2, -1.1]],
};

function read(table, x) {
  const next = table.findIndex(([at]) => at >= x);
  if (next <= 0) return table[next === 0 ? 0 : table.length - 1][1];
  const [[x0, y0], [x1, y1]] = [table[next - 1], table[next]];
  return y0 + (y1 - y0) * ease(x0, x1, x);
}

/** Hair: a larger ball that dives into the head along its edge. */
function hairGeometry(style) {
  const line = HAIRLINES[style] ?? HAIRLINES.short;
  const geometry = new SphereGeometry(HEAD, 120, 84);
  const { position } = geometry.attributes;
  const point = new Vector3();
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index);
    const around = Math.atan2(point.x, point.z);
    const up = Math.asin(clamp(point.y / HEAD, -1, 1));
    const inside = up - read(line, around);
    const puff = style === "bob" ? 0.15 : style === "long" ? 0.12 : style === "swept" ? 0.105 + 0.02 * Math.sin(around * 3 + 1) * Math.cos(up) : 0.1;
    point.multiplyScalar(0.95 + (0.05 + puff) * ease(-0.05, 0.11, inside));
    position.setXYZ(index, point.x, point.y, point.z);
  }
  return headShape(geometry);
}

const TORSO = [[0, -0.07], [0.1, -0.07], [0.17, -0.062], [0.189, -0.04], [0.19, 0], [0.184, 0.1], [0.174, 0.2], [0.166, 0.3], [0.158, 0.38], [0.143, 0.45], [0.113, 0.515], [0.075, 0.56], [0, 0.575]];

/** A strip of the torso between two heights (0 at the hips, 0.56 at the neck), a little further out. */
function strip(from, to, grow, start = 0, length = Math.PI * 2) {
  const width = (y) => {
    const next = TORSO.findIndex(([, high], index) => index > 1 && high >= y);
    const [[x0, y0], [x1, y1]] = [TORSO[next - 1], TORSO[next]];
    return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1);
  };
  const points = Array.from({ length: 9 }, (_, step) => {
    const y = from + ((to - from) * step) / 8;
    return new Vector2(width(y) + (step === 0 || step === 8 ? 0.001 : grow), (y * CHEST) / 0.56);
  });
  return new LatheGeometry(points, 40, start, length);
}

/** Puffs of curly hair around the head, which leave the face free. */
function puffs(head, material, { count, size, out, low, free }) {
  for (let index = 0; index < count; index += 1) {
    const up = 1 - (index / (count - 1)) * (1 - low);
    const around = index * 2.4;
    const wide = Math.sqrt(Math.max(0, 1 - up * up));
    const at = new Vector3(Math.sin(around) * wide, up, Math.cos(around) * wide);
    if (at.z > free[0] && at.y < free[1]) continue;
    head.add(part(new SphereGeometry(size, 16, 12), material, { at: at.multiplyScalar(HEAD * out).toArray() }));
  }
}

/** What is special about a hair style, on top of the cap of hair. */
const HAIR = {
  bun: (head, hair) => head.add(part(new SphereGeometry(0.1, 28, 20), hair, { at: [0, HEAD * 1.18, -0.07] })),
  buns: (head, hair) => [-1, 1].forEach((side) => head.add(part(new SphereGeometry(0.098, 28, 20), hair, { at: [side * 0.175, HEAD * 0.95, -0.04] }))),
  curly: (head, hair) => puffs(head, hair, { count: 34, size: 0.083, out: 1.06, low: 0.05, free: [0.55, 0.62] }),
  afro: (head, hair) => puffs(head, hair, { count: 70, size: 0.12, out: 1.2, low: -0.22, free: [0.3, 0.66] }),
  spiky: (head, hair) => [[0, 0.3, 0.14, 0.5], [-0.12, 0.28, 0.1, 0.35], [0.12, 0.28, 0.1, 0.55], [-0.06, 0.31, -0.02, 0.1], [0.08, 0.31, -0.02, 0.2], [-0.17, 0.22, -0.02, 0], [0.18, 0.22, -0.02, 0.1], [0, 0.27, -0.14, -0.5], [-0.13, 0.2, -0.15, -0.7], [0.13, 0.2, -0.15, -0.7]].forEach(([x, y, z, ahead]) => head.add(part(new ConeGeometry(0.075, 0.2, 18), hair, { at: [x, y, z], turn: [ahead, 0, -x * 3.4] }))),
  // Bald on top, with hair over the ears.
  bald: (head, hair) => [-1, 1].forEach((side) => [[0.258, 0.03, -0.08, 0.072], [0.235, -0.03, -0.15, 0.078], [0.16, -0.05, -0.215, 0.085], [0.06, -0.06, -0.245, 0.085], [0.25, 0.09, -0.1, 0.055]].forEach(([x, y, z, size]) => head.add(part(new SphereGeometry(size, 20, 14), hair, { at: [side * x, y, z] })))),
  long: (head, hair) => head.add(part(new SphereGeometry(0.25, 36, 26), hair, { at: [0, -0.16, -0.12], size: [1.08, 1.25, 0.62] })),
};
const NO_CAP = new Set(["bald", "none"]);
const CAP = { bun: "high", buns: "long", curly: "short", afro: "short", spiky: "short" };

/** Clothes and things on top of the plain shirt. `body` moves with the trunk, `seat` with the hips. */
const OUTFIT = {
  stripes({ body, accent }) {
    for (const y of [0.06, 0.19, 0.32, 0.44]) body.add(part(strip(y - 0.03, y + 0.03, 0.004), accent, { size: [1, 1, 0.82] }));
  },
  overalls({ body, accent }) {
    const gold = skinPaint("#FFD45C", 0.35);
    body.add(part(strip(-0.03, 0.12, 0.009), accent, { size: [1, 1, 0.82] }), part(strip(0.1, 0.36, 0.01, -0.72, 1.44), accent, { size: [1, 1, 0.86] }));
    for (const side of [-1, 1]) {
      body.add(part(strip(0.33, 0.52, 0.012, side * 0.56 - 0.13, 0.26), accent, { size: [1, 1, 0.86] }), part(strip(0.1, 0.52, 0.012, Math.PI + side * 0.5 - 0.13, 0.26), accent, { size: [1, 1, 0.86] }));
      body.add(part(new SphereGeometry(0.018, 14, 10), gold, { at: [side * 0.082, 0.345, 0.128], size: [1, 1, 0.6] }));
    }
  },
  dress({ seat, accent, cloth }) {
    const skirt = [[0.15, -0.12], [0.268, -0.185], [0.275, -0.17], [0.235, -0.06], [0.19, 0.04], [0.165, 0.09]].map(([x, y]) => new Vector2(x, y));
    seat.add(part(new LatheGeometry(skirt, 48), cloth, { size: [1, 1 / 0.74, 1] }), part(new TorusGeometry(0.27, 0.014, 10, 48), accent, { at: [0, -0.168 / 0.74, 0], turn: [Math.PI / 2, 0, 0] }));
    for (let index = 0; index < 11; index += 1) {
      const angle = (index / 11) * Math.PI * 2;
      seat.add(part(new SphereGeometry(0.02, 12, 10), accent, { at: [Math.sin(angle) * 0.243, -0.08 / 0.74, Math.cos(angle) * 0.243], size: [1, 1.2, 1] }));
    }
  },
  hoodie({ body, accent, cloth }) {
    body.add(part(new TorusGeometry(0.115, 0.045, 14, 36), cloth, { at: [0, CHEST * 0.97, -0.035], turn: [Math.PI / 2 - 0.35, 0, 0], size: [1.1, 1, 1] }));
    body.add(part(strip(0.05, 0.19, 0.012, -0.6, 1.2), cloth, { size: [1, 1, 0.86] }), part(strip(0.185, 0.2, 0.014, -0.6, 1.2), accent, { size: [1, 1, 0.86] }));
    for (const side of [-1, 1]) body.add(part(new CapsuleGeometry(0.009, 0.09, 6, 10), accent, { at: [side * 0.04, CHEST * 0.76, 0.123], turn: [-0.14, 0, 0] }));
  },
  cardigan({ body, accent, cloth }) {
    body.add(part(strip(-0.03, 0.535, 0.008, -0.3, 0.6), accent, { size: [1, 1, 0.84] }));
    for (const y of [0.1, 0.2, 0.3]) body.add(part(new SphereGeometry(0.015, 12, 10), cloth, { at: [0, y, 0.166 - y * 0.07], size: [1, 1, 0.6] }));
    const bow = skinPaint("#F0506E", 0.5);
    for (const side of [-1, 1]) body.add(part(new ConeGeometry(0.038, 0.07, 18), bow, { at: [side * 0.038, 0.505, 0.125], turn: [0, 0, side * (Math.PI / 2)], size: [1, 1, 0.6] }));
    body.add(part(new SphereGeometry(0.018, 14, 10), bow, { at: [0, 0.505, 0.13] }));
  },
  jersey({ body, accent }) {
    body.add(part(strip(0.2, 0.32, 0.004), accent, { size: [1, 1, 0.82] }));
  },
  panel({ body, accent }) {
    body.add(part(strip(0.12, 0.4, 0.01, -0.62, 1.24), accent, { size: [1, 1, 0.86] }));
    ["#FF6F91", "#FFC93C", "#62E08A"].forEach((color, index) => body.add(part(new SphereGeometry(0.02, 16, 12), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 }), { at: [(index - 1) * 0.055, 0.28, 0.158 - Math.abs(index - 1) * 0.006], size: [1, 1, 0.6] })));
  },
};

/** Things on the head. */
const EXTRA = {
  headphones(head) {
    const shell = skinPaint("#36B8F0", 0.35);
    const pad = skinPaint("#FFFFFF", 0.6);
    head.add(part(new TorusGeometry(0.3, 0.018, 12, 44, Math.PI), shell, { at: [0, 0.05, 0] }));
    for (const side of [-1, 1]) head.add(part(new CylinderGeometry(0.075, 0.075, 0.07, 30), shell, { at: [side * 0.3, -0.02, 0], turn: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.06, 0.06, 0.03, 30), pad, { at: [side * 0.262, -0.02, 0], turn: [0, 0, Math.PI / 2] }));
  },
  flower(head) {
    for (let index = 0; index < 6; index += 1) head.add(part(new SphereGeometry(0.032, 16, 12), skinPaint("#FF8FB0", 0.6), { at: [0.215 + Math.sin(index * 1.047) * 0.038, 0.14 + Math.cos(index * 1.047) * 0.04, 0.165], size: [1, 1, 0.6] }));
    head.add(part(new SphereGeometry(0.026, 16, 12), skinPaint("#FFD45C", 0.5), { at: [0.218, 0.14, 0.182] }));
  },
  earrings(head) {
    for (const side of [-1, 1]) head.add(part(new SphereGeometry(0.026, 16, 12), skinPaint("#FFC93C", 0.3), { at: [side * HEAD * 1.03, -0.11, 0] }));
  },
  bow(head) {
    const silk = skinPaint("#FFC93C", 0.5);
    for (const side of [-1, 1]) head.add(part(new ConeGeometry(0.062, 0.12, 20), silk, { at: [side * 0.062, HEAD * 1.13, 0.03], turn: [0, 0, side * (Math.PI / 2)], size: [1, 1, 0.55] }));
    head.add(part(new SphereGeometry(0.03, 16, 12), silk, { at: [0, HEAD * 1.13, 0.035] }));
  },
};

/** The heads that are not human. Each gets the head group and its colour, and may return eyelids. */
const ANIMAL = {
  bear(head, fur) {
    const light = skinPaint("#F0CDA4", 0.7);
    for (const side of [-1, 1]) head.add(part(new SphereGeometry(0.092, 28, 20), fur, { at: [side * 0.19, 0.215, -0.02], size: [1, 1, 0.6] }), part(new SphereGeometry(0.056, 24, 16), light, { at: [side * 0.19, 0.212, 0.025], size: [1, 1, 0.4] }));
    head.add(part(new SphereGeometry(0.042, 24, 18), skinPaint("#3A2622", 0.3), { at: [0, -0.05, HEAD * 0.96], size: [1.3, 0.85, 0.8] }));
  },
  frog(head, green) {
    const white = skinPaint("#FFFFFF", 0.35);
    const black = skinPaint("#1D1A22", 0.25);
    const lids = [];
    const open = [];
    for (const side of [-1, 1]) {
      head.add(part(new SphereGeometry(0.108, 30, 22), green, { at: [side * 0.145, 0.215, 0.03] }));
      const eye = part(new SphereGeometry(0.083, 28, 20), white, { at: [side * 0.148, 0.225, 0.078] });
      const pupil = part(new SphereGeometry(0.045, 22, 16), black, { at: [side * 0.143, 0.228, 0.136], size: [1, 1.1, 0.6] });
      const spark = part(new SphereGeometry(0.012, 10, 8), white, { at: [side * 0.143 - 0.014, 0.245, 0.163] });
      const lid = part(new TorusGeometry(0.046, 0.0085, 10, 24, Math.PI), black, { at: [side * 0.146, 0.212, 0.135] });
      open.push(eye, pupil, spark);
      lids.push(lid);
      head.add(eye, pupil, spark, lid);
      head.add(part(new SphereGeometry(0.01, 10, 8), skinPaint("#3E8A33"), { at: [side * 0.026, -0.015, HEAD * 0.955] }));
    }
    return { open, lids };
  },
  robot(head) {
    const metal = skinPaint("#8793AD", 0.35);
    head.add(part(new CylinderGeometry(0.012, 0.012, 0.13, 12), metal, { at: [0, 0.285, 0] }), part(new SphereGeometry(0.042, 22, 16), new MeshStandardMaterial({ color: "#FF6F91", emissive: "#FF6F91", emissiveIntensity: 0.6 }), { at: [0, 0.365, 0] }));
    for (const side of [-1, 1]) head.add(part(new CylinderGeometry(0.07, 0.07, 0.05, 30), metal, { at: [side * 0.285, -0.01, 0], turn: [0, 0, Math.PI / 2] }));
  },
};

/**
 * One character. `kind` is human, bear, frog or robot. `style` is the hair: swept (with a ponytail),
 * bun, buns, bob, long, short, spiky, curly, afro or bald. `outfit` and `extra` name the clothes and
 * what is on the head, `face` what is drawn on it, and `height`, `build` and `headShape` the figure.
 * `hands` gives each hand of the patient a coloured band.
 */
export class Buddy {
  constructor({ skin = "#F2B58F", hair = "#4A2C20", style = "swept", kind = "human", outfit = null, accent = "#FFFFFF", extra = null, face = {}, height = 1, build = 1, headShape: shape = [1, 1, 1], nose = 1, shirt = "#FF7A45", leggings = "#2F3E63", shoes = "#FFFFFF", sole = null, glasses = false, beard = null, hands = null, tail = "high", hat = false, seed = 0 } = {}) {
    this.object = new Group();
    // Everything is posed at one size, and drawn at the height of the character.
    this.figure = new Group();
    this.figure.scale.setScalar(height);
    this.object.add(this.figure);
    this.build = build;
    this.shape = shape;
    this.seed = seed;
    const human = kind === "human";
    const skinned = skinPaint(skin);
    const cloth = skinPaint(shirt, 0.7);
    const legs = skinPaint(leggings, 0.7);
    const hairy = skinPaint(hair, style === "afro" || style === "curly" ? 0.75 : 0.42);

    this.body = new Group();
    const torso = new LatheGeometry(TORSO.map(([x, y]) => new Vector2(x, (y * CHEST) / 0.56)), 40);
    this.body.add(part(torso, cloth, { size: [1, 1, 0.82] }));
    this.body.add(part(new TorusGeometry(0.081, 0.014, 12, 32), cloth, { at: [0, CHEST * 0.985, 0.004], turn: [Math.PI / 2, 0, 0] }));
    const second = skinPaint(accent, 0.7);
    this.neck = new Tube(skinned, () => 0.064);
    this.seat = part(new SphereGeometry(0.17, 32, 24), legs, { size: [1, 0.74, 0.84] });
    OUTFIT[outfit]?.({ body: this.body, seat: this.seat, accent: second, cloth });
    this.body.scale.set(build, 1, build);
    this.seat.scale.multiply(new Vector3(build, 1, build));
    this.figure.add(this.body, this.neck.mesh, this.seat);

    this.head = new Group();
    this.head.scale.set(...shape);
    this.head.add(kind === "robot" ? part(new RoundedBoxGeometry(0.54, 0.46, 0.42, 8, 0.12), skinned) : part(headShape(new SphereGeometry(HEAD, 64, 48)), skinned));
    const mask = kind === "robot" ? new PlaneGeometry(0.47, 0.4).translate(0, -0.005, 0.212) : headShape(new SphereGeometry(HEAD * 1.004, 48, 40, Math.PI / 2 - FACE.phi, FACE.phi * 2, Math.PI * FACE.top, Math.PI * (FACE.bottom - FACE.top)));
    const features = { brow: human ? hair : null, lashes: human && (style === "swept" || style === "bun"), beard, ...face };
    this.faces = Object.fromEntries(["calm", "blink", "joy", "focus"].map((mood) => [mood, faceTexture(mood, features)]));
    this.face = part(mask, new MeshStandardMaterial({ map: this.faces.calm, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.face.castShadow = false;
    this.head.add(this.face);
    if (human) this.head.add(part(new SphereGeometry(0.026 * nose, 20, 16), skinned, { at: [0, -0.042, HEAD * 0.945], size: [1, 0.85, 0.9] }));
    if (human) for (const side of [-1, 1]) this.head.add(part(new SphereGeometry(0.052, 24, 18), skinned, { at: [side * HEAD * 1.0, -0.035, -0.012], size: [0.55, 1, 0.8] }));
    if (human) {
      if (!NO_CAP.has(style)) this.head.add(part(hairGeometry(CAP[style] ?? style), hairy));
      HAIR[style]?.(this.head, hairy);
    } else this.eyelids = ANIMAL[kind](this.head, skinned);
    EXTRA[extra]?.(this.head);
    if (glasses) {
      const frame = skinPaint("#2B2F3A", 0.4);
      for (const side of [-1, 1]) this.head.add(part(new TorusGeometry(0.056, 0.0075, 10, 32), frame, { at: [side * 0.083, 0.012, HEAD * 0.935], turn: [0, side * 0.3, 0] }));
      this.head.add(part(new CapsuleGeometry(0.0065, 0.04, 6, 10), frame, { at: [0, 0.018, HEAD * 0.985], turn: [0, 0, Math.PI / 2] }));
    }
    if (hat) {
      const linen = skinPaint("#FFFFFF", 0.85);
      this.head.add(part(new CylinderGeometry(0.2, 0.19, 0.13, 36), linen, { at: [0, HEAD * 0.98, -0.02] }));
      for (let index = 0; index < 7; index += 1) this.head.add(part(new SphereGeometry(0.115, 20, 16), linen, { at: [Math.sin(index * 0.9) * 0.13 * (index ? 1 : 0), HEAD + 0.1 + (index ? 0 : 0.05), Math.cos(index * 0.9) * 0.13 * (index ? 1 : 0) - 0.02] }));
    }
    this.figure.add(this.head);

    this.limbs = {};
    for (const side of SIDES) {
      const arm = new Tube(skinned, (t) => 0.047 - 0.008 * t);
      const sleeve = new Tube(cloth, (t) => 0.066 + 0.008 * t - 0.022 * ease(0.93, 1, t));
      const cap = part(new SphereGeometry(0.0665, 24, 18), cloth);
      const leg = new Tube(legs, (t) => 0.088 - 0.032 * t);
      const hand = new Group();
      const sign = side === "Left" ? 1 : -1;
      hand.add(part(new SphereGeometry(0.067, 28, 20), skinned, { at: [0, 0, 0.045], size: [1, 0.82, 1.08] }));
      hand.add(part(new SphereGeometry(0.03, 18, 14), skinned, { at: [-sign * 0.058, 0.012, 0.045], size: [0.95, 0.9, 1.25] }));
      // The player is a mirror: the patient's left is its right arm.
      const band = hands?.[side === "Right" ? "left" : "right"];
      if (band) hand.add(part(new TorusGeometry(0.049, 0.019, 14, 32), new MeshStandardMaterial({ color: band, emissive: band, emissiveIntensity: 0.3, roughness: 0.4 }), { at: [0, 0, -0.022], size: [1, 1, 1.25] }));
      const shoe = new Group();
      const boot = new Group();
      // A bare foot, for when the shoe is gone.
      shoe.add(boot, part(new SphereGeometry(0.068, 24, 18), skinned, { at: [0, -0.03, 0.035], size: [0.9, 0.62, 1.45] }));
      boot.add(part(new SphereGeometry(0.083, 32, 22), skinPaint(shoes, 0.5), { at: [0, -0.02, 0.042], size: [0.95, 0.72, 1.5] }));
      boot.add(part(new SphereGeometry(0.083, 32, 22), skinPaint(sole ?? shirt, 0.6), { at: [0, -0.048, 0.042], size: [0.99, 0.26, 1.55] }));
      this.limbs[side] = { arm, sleeve, cap, leg, hand, shoe, boot, sign };
      this.figure.add(arm.mesh, sleeve.mesh, cap, leg.mesh, hand, shoe);
    }

    if (human && style === "swept") {
      this.low = tail === "low";
      this.tail = new Tube(hairy, (t) => 0.032 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03) ** 0.75) * (t < 1 ? 1 : 0) - 0.028 * ease(0.75, 1, t));
      this.tie = part(new TorusGeometry(0.041, 0.02, 12, 28), cloth);
      this.figure.add(this.tail.mesh, this.tie);
      this.swing = null;
    }
    this.mood = "calm";
    this.blink("calm");
    this.joy = 0;
  }

  /** Smiles with closed eyes for a moment. */
  cheer(seconds = 1.1) {
    this.joy = Math.max(this.joy, seconds);
  }

  /** Takes a posture (postures.js). `time` is only used to blink. */
  pose({ hips, trunk, head, arms, legs, focus = false }, dt, time = 0) {
    const turned = ({ side = 0, forward = 0, turn = 0 }) =>
      new Quaternion().setFromAxisAngle(Z, -side).multiply(new Quaternion().setFromAxisAngle(X, forward)).multiply(new Quaternion().setFromAxisAngle(Y, turn));
    const trunkTurn = turned(trunk);
    const headTurn = turned(head);
    const from = (x, y, z) => new Vector3(x, y, z).applyQuaternion(trunkTurn).add(hips);
    this.body.position.copy(hips);
    this.body.quaternion.copy(trunkTurn);
    this.seat.position.set(hips.x, hips.y - 0.035, hips.z);
    const neck = from(0, CHEST * 0.97, 0);
    this.head.position.copy(from(0, CHEST * 1.1, 0.01)).add(new Vector3(0, HEAD * 0.93 * this.shape[1], 0.012).applyQuaternion(headTurn));
    this.head.quaternion.copy(headTurn);
    const chin = this.head.position.clone().lerp(neck, 0.35);
    this.neck.lay(neck, neck.clone().lerp(chin, 0.5), chin);

    for (const side of SIDES) {
      const { arm, sleeve, cap, leg, hand, shoe, sign } = this.limbs[side];
      const { tip, pole } = arms[side];
      const raise = clamp((tip.y - hips.y - CHEST) / 0.5, 0, 1);
      const shoulder = from(sign * 0.113 * this.build, CHEST * (0.745 + 0.06 * raise), 0);
      const reach = tip.clone().sub(shoulder);
      const wrist = tip.clone().addScaledVector(reach.normalize(), -0.085);
      const bone = Math.max(ARM, wrist.distanceTo(shoulder) * 0.505);
      const elbow = bend(shoulder, wrist, bone, bone, pole);
      const ahead = arm.lay(shoulder, elbow, wrist);
      sleeve.lay(shoulder, elbow, wrist, 0.46);
      cap.position.copy(shoulder);
      hand.position.copy(wrist);
      hand.quaternion.copy(aim(ahead, tip.z > hips.z + 0.35 ? Y : Z));

      const { ankle, pole: knee, point = 0, out = 0.16 } = legs[side];
      const top = new Vector3(hips.x + sign * 0.088 * this.build, hips.y - 0.05, hips.z);
      const heel = ankle.clone().add(new Vector3(0, 0.005, 0));
      const length = Math.max(LEG, top.distanceTo(heel) * 0.505);
      leg.lay(top, bend(top, heel, length, length, knee), heel);
      shoe.position.copy(ankle);
      shoe.rotation.set(point, out * sign, 0, "YXZ");
    }
    if (this.tail) this.swingTail(headTurn, dt);

    this.joy = Math.max(0, this.joy - dt);
    const beat = (time + this.seed * 1.37) % 3.7;
    const mood = this.joy > 0 ? "joy" : beat < 0.13 ? "blink" : focus ? "focus" : "calm";
    if (mood !== this.mood) {
      this.mood = mood;
      this.face.material.map = this.faces[mood];
      this.blink(mood);
    }
  }

  /** Eyes that are not drawn on the face close with their lids. */
  blink(mood) {
    const closed = mood === "blink" || mood === "joy";
    this.eyelids?.open.forEach((one) => (one.visible = !closed));
    this.eyelids?.lids.forEach((one) => (one.visible = closed));
  }

  /** The ponytail is a weight on a soft string, left behind by every movement of the head. */
  swingTail(headTurn, dt) {
    const root = (this.low ? new Vector3(0, -HEAD * 0.1, -HEAD * 1.02) : new Vector3(0, HEAD * 0.86, -HEAD * 0.62)).applyQuaternion(headTurn).add(this.head.position);
    const rest = (this.low ? new Vector3(0, -0.4, -0.1) : new Vector3(0, -0.2, -0.3)).applyQuaternion(headTurn).add(root);
    const step = clamp(dt, 0.001, 0.04);
    this.swing ??= { at: rest.clone(), speed: new Vector3() };
    const { at, speed } = this.swing;
    speed.addScaledVector(rest.clone().sub(at), 110 * step).multiplyScalar(Math.exp(-7 * step));
    at.addScaledVector(speed, step);
    const away = at.clone().sub(root).clampLength(0.33, 0.4);
    at.copy(root).add(away);
    const out = (this.low ? new Vector3(0, 0.06, -0.24) : new Vector3(0, 0.2, -0.24)).applyQuaternion(headTurn);
    const arch = root.clone().add(out);
    this.tail.lay(root, arch.lerp(at, 0.12), at);
    this.tie.position.copy(root).addScaledVector(out, 0.16);
    this.tie.quaternion.copy(aim(out, Y));
  }

  dispose() {
    for (const face of Object.values(this.faces)) face.dispose();
  }
}

/** A turn whose z axis is `ahead`, with its y axis as close to `near` as it can be. */
function aim(ahead, near) {
  const z = ahead.clone().normalize();
  const x = new Vector3().crossVectors(near, z);
  if (x.lengthSq() < 1e-6) x.crossVectors(X, z);
  x.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z));
}

/** The characters of the games. The first is the player; names are only used here. */
export const PEOPLE = [
  // Lina
  { skin: "#F2B58F", hair: "#4A2C20", style: "swept", face: { iris: "#7A4A2C", freckles: "#D98E68" } },
  // Kiko
  { skin: "#7B4A30", hair: "#231614", style: "afro", shirt: "#FFC93C", outfit: "stripes", accent: "#F0607A", leggings: "#2E5A8C", sole: "#F0607A", height: 1.05, build: 0.94, face: { eye: 1.08, lips: "#8A3434", wide: 1.15 } },
  // Bo
  { skin: "#F4C6A5", hair: "#EEF0F3", style: "bald", shirt: "#3F9C8F", outfit: "cardigan", accent: "#FFFFFF", leggings: "#6B5B4B", shoes: "#8A5A3C", sole: "#5A3A28", glasses: true, height: 0.93, build: 1.16, headShape: [1.07, 0.97, 1], nose: 1.5, face: { moustache: "#EEF0F3", old: "#D79B78", eye: 0.82, browWidth: 24 } },
  // Yuna
  { skin: "#F7D3B5", hair: "#1F1B26", style: "bob", shirt: "#FFFFFF", outfit: "overalls", accent: "#FF8FB0", leggings: "#FF8FB0", shoes: "#FFC93C", sole: "#FFFFFF", extra: "bow", height: 0.87, headShape: [1.04, 0.98, 1], nose: 0.8, face: { apart: 1.08, lashes: true, lips: "#D9527A" } },
  // Max
  { skin: "#F9D2BC", hair: "#E2702A", style: "spiky", shirt: "#4FB96B", outfit: "jersey", accent: "#FFFFFF", leggings: "#33415E", shoes: "#FF6F5A", extra: "headphones", height: 1.12, build: 0.88, headShape: [0.92, 1.07, 0.96], face: { iris: "#3E9A6B", freckles: "#E08A5C", wide: 1.3, browWidth: 20 } },
  // Rosa
  { skin: "#A9683F", hair: "#C9CDD6", style: "bun", shirt: "#8B6BE0", outfit: "dress", accent: "#FFD45C", leggings: "#A9683F", shoes: "#FFFFFF", sole: "#8B6BE0", glasses: true, extra: "earrings", height: 0.95, build: 1.08, face: { old: "#8A5230", lips: "#C2374F" } },
  // Nour
  { skin: "#D9A070", hair: "#3A201B", style: "long", shirt: "#36B8F0", outfit: "hoodie", accent: "#FFFFFF", leggings: "#F4F1EA", shoes: "#2F3E63", extra: "flower", height: 1.03, face: { iris: "#4E7A3A", lashes: true, lips: "#C2486A", browWidth: 18 } },
  // Mocha
  { kind: "bear", skin: "#A26E49", shirt: "#FFF3DC", outfit: "overalls", accent: "#2FA58E", leggings: "#2FA58E", shoes: "#FFFFFF", height: 1.06, build: 1.18, headShape: [1.1, 1, 1.02], face: { muzzle: "#F0CDA4", lips: "#3A2622", eye: 0.8 } },
  // Olive
  { kind: "frog", skin: "#7CCB4F", shirt: "#FF9A2E", outfit: "stripes", accent: "#FFFFFF", leggings: "#5B4BC4", shoes: "#FFC93C", height: 0.84, headShape: [1.14, 0.88, 1], face: { eyeless: true, lips: "#35752C", wide: 2 } },
  // Zip
  { kind: "robot", skin: "#E6ECF5", shirt: "#B9C6DC", outfit: "panel", accent: "#3A4668", leggings: "#7E8BA6", shoes: "#FF7A45", sole: "#3A4668", height: 0.97, face: { screen: true, lips: "#6FF0FF" } },
];
