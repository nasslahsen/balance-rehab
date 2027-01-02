import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from "three"; // prettier-ignore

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
function faceTexture(mood, { brow, lips = "#B4463E", lashes, beard }) {
  const canvas = document.createElement("canvas");
  canvas.width = FACE.width;
  canvas.height = FACE.height;
  const c = canvas.getContext("2d");
  const middle = FACE.width / 2;
  const eyeY = 300;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const side of [-1, 1]) {
    const cheek = c.createRadialGradient(middle + side * 190, 408, 4, middle + side * 190, 408, 66);
    cheek.addColorStop(0, "rgba(255,92,92,0.42)");
    cheek.addColorStop(1, "rgba(255,92,92,0)");
    c.fillStyle = cheek;
    c.fillRect(0, 300, FACE.width, 220);
    const x = middle + side * 116;
    c.strokeStyle = "#2A1B18";
    c.fillStyle = "#2A1B18";
    c.lineWidth = 15;
    if (mood === "blink" || mood === "joy") {
      c.beginPath();
      if (mood === "joy") c.ellipse(x, eyeY + 22, 39, 42, 0, Math.PI * 1.06, Math.PI * 1.94);
      else c.ellipse(x, eyeY + 2, 35, 15, 0, Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
    } else {
      c.beginPath();
      c.ellipse(x, eyeY, 31, mood === "focus" ? 39 : 45, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#FFFFFF";
      c.beginPath();
      c.ellipse(x - 9, eyeY - 17, 11, 13, 0, 0, Math.PI * 2);
      c.ellipse(x + 11, eyeY + 19, 5, 6, 0, 0, Math.PI * 2);
      c.fill();
      if (lashes) {
        c.lineWidth = 10;
        c.beginPath();
        c.moveTo(x + side * 24, eyeY - 33);
        c.quadraticCurveTo(x + side * 38, eyeY - 40, x + side * 47, eyeY - 52);
        c.stroke();
      }
    }
    const lift = mood === "joy" ? 20 : mood === "focus" ? -10 : 0;
    c.strokeStyle = brow;
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(x - side * 34, eyeY - 88 - lift + (mood === "focus" ? 9 : 0));
    c.quadraticCurveTo(x + side * 4, eyeY - 108 - lift, x + side * 40, eyeY - 84 - lift * 0.8);
    c.stroke();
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
    c.beginPath();
    c.moveTo(middle - (mood === "focus" ? 34 : 54), 472);
    c.quadraticCurveTo(middle, mood === "focus" ? 490 : 516, middle + (mood === "focus" ? 34 : 54), 472);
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
  scarf: [[-3.2, -2], [-1.25, -2], [-1.06, -0.62], [-1.02, 0], [-0.88, 0.42], [-0.5, 0.64], [0, 0.7], [0.5, 0.64], [0.88, 0.42], [1.02, 0], [1.06, -0.62], [1.25, -2], [3.2, -2]],
};

function read(table, x) {
  const next = table.findIndex(([at]) => at >= x);
  if (next <= 0) return table[next === 0 ? 0 : table.length - 1][1];
  const [[x0, y0], [x1, y1]] = [table[next - 1], table[next]];
  return y0 + (y1 - y0) * ease(x0, x1, x);
}

/** Hair or a scarf: a larger ball that dives into the head along its edge. */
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
    const puff = style === "scarf" ? 0.085 : style === "swept" ? 0.105 + 0.02 * Math.sin(around * 3 + 1) * Math.cos(up) : 0.1;
    point.multiplyScalar(0.95 + (0.05 + puff) * ease(-0.05, 0.11, inside));
    position.setXYZ(index, point.x, point.y, point.z);
  }
  return headShape(geometry);
}

const TORSO = [[0, -0.07], [0.1, -0.07], [0.17, -0.062], [0.189, -0.04], [0.19, 0], [0.184, 0.1], [0.174, 0.2], [0.166, 0.3], [0.158, 0.38], [0.143, 0.45], [0.113, 0.515], [0.075, 0.56], [0, 0.575]];

/**
 * One character. `style` is swept (with a ponytail), bun, short, curly or scarf; `hands` gives each
 * hand of the patient a coloured band.
 */
export class Buddy {
  constructor({ skin = "#F2B58F", hair = "#4A2C20", style = "swept", shirt = "#FF7A45", leggings = "#2F3E63", shoes = "#FFFFFF", sole = null, glasses = false, beard = null, hands = null, tail = "high", hat = false, seed = 0 } = {}) {
    this.object = new Group();
    this.seed = seed;
    const skinned = skinPaint(skin);
    const cloth = skinPaint(shirt, 0.7);
    const legs = skinPaint(leggings, 0.7);
    const hairy = skinPaint(hair, style === "scarf" ? 0.75 : 0.42);

    this.body = new Group();
    const torso = new LatheGeometry(TORSO.map(([x, y]) => new Vector2(x, (y * CHEST) / 0.56)), 40);
    this.body.add(part(torso, cloth, { size: [1, 1, 0.82] }));
    this.body.add(part(new TorusGeometry(0.081, 0.014, 12, 32), cloth, { at: [0, CHEST * 0.985, 0.004], turn: [Math.PI / 2, 0, 0] }));
    this.neck = new Tube(skinned, () => 0.064);
    this.seat = part(new SphereGeometry(0.17, 32, 24), legs, { size: [1, 0.74, 0.84] });
    this.object.add(this.body, this.neck.mesh, this.seat);

    this.head = new Group();
    this.head.add(part(headShape(new SphereGeometry(HEAD, 64, 48)), skinned));
    const mask = headShape(new SphereGeometry(HEAD * 1.004, 48, 40, Math.PI / 2 - FACE.phi, FACE.phi * 2, Math.PI * FACE.top, Math.PI * (FACE.bottom - FACE.top)));
    const features = { brow: style === "scarf" ? "#4A2C20" : hair, lashes: style === "swept" || style === "bun" || style === "scarf", beard };
    this.faces = Object.fromEntries(["calm", "blink", "joy", "focus"].map((mood) => [mood, faceTexture(mood, features)]));
    this.face = part(mask, new MeshStandardMaterial({ map: this.faces.calm, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.face.castShadow = false;
    this.head.add(this.face);
    this.head.add(part(new SphereGeometry(0.026, 20, 16), skinned, { at: [0, -0.042, HEAD * 0.945], size: [1, 0.85, 0.9] }));
    if (style !== "scarf") for (const side of [-1, 1]) this.head.add(part(new SphereGeometry(0.052, 24, 18), skinned, { at: [side * HEAD * 1.0, -0.035, -0.012], size: [0.55, 1, 0.8] }));
    this.head.add(part(hairGeometry({ swept: "swept", bun: "high", curly: "short" }[style] ?? style), hairy));
    if (style === "bun") this.head.add(part(new SphereGeometry(0.1, 28, 20), hairy, { at: [0, HEAD * 1.18, -0.07] }));
    if (style === "curly") {
      for (let index = 0; index < 34; index += 1) {
        const up = 1 - (index / 33) * 0.95;
        const around = index * 2.4;
        const wide = Math.sqrt(Math.max(0, 1 - up * up));
        const at = new Vector3(Math.sin(around) * wide, up, Math.cos(around) * wide);
        if (at.z > 0.55 && at.y < 0.62) continue;
        this.head.add(part(new SphereGeometry(0.083, 16, 12), hairy, { at: at.multiplyScalar(HEAD * 1.06).toArray() }));
      }
    }
    if (style === "scarf") {
      this.drape = part(new TorusGeometry(0.125, 0.07, 16, 36), hairy, { turn: [Math.PI / 2, 0, 0], size: [1.05, 0.9, 1] });
      this.body.add(this.drape);
      this.drape.position.set(0, CHEST * 1.02, 0.012);
    }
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
    this.object.add(this.head);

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
      this.object.add(arm.mesh, sleeve.mesh, cap, leg.mesh, hand, shoe);
    }

    if (style === "swept") {
      this.low = tail === "low";
      this.tail = new Tube(hairy, (t) => 0.032 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03) ** 0.75) * (t < 1 ? 1 : 0) - 0.028 * ease(0.75, 1, t));
      this.tie = part(new TorusGeometry(0.041, 0.02, 12, 28), cloth);
      this.object.add(this.tail.mesh, this.tie);
      this.swing = null;
    }
    this.mood = "calm";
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
    this.head.position.copy(from(0, CHEST * 1.1, 0.01)).add(new Vector3(0, HEAD * 0.93, 0.012).applyQuaternion(headTurn));
    this.head.quaternion.copy(headTurn);
    const chin = this.head.position.clone().lerp(neck, 0.35);
    this.neck.lay(neck, neck.clone().lerp(chin, 0.5), chin);

    for (const side of SIDES) {
      const { arm, sleeve, cap, leg, hand, shoe, sign } = this.limbs[side];
      const { tip, pole } = arms[side];
      const raise = clamp((tip.y - hips.y - CHEST) / 0.5, 0, 1);
      const shoulder = from(sign * 0.113, CHEST * (0.745 + 0.06 * raise), 0);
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
      const top = new Vector3(hips.x + sign * 0.088, hips.y - 0.05, hips.z);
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
    }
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

/** The people of the games. The first is the player. */
export const PEOPLE = [
  { skin: "#F2B58F", hair: "#4A2C20", style: "swept" },
  { skin: "#C98A5E", hair: "#22B8A6", style: "scarf", shirt: "#FFFFFF", leggings: "#3A4B7A", sole: "#22B8A6" },
  { skin: "#8D5A3C", hair: "#2A1B18", style: "curly", shirt: "#FFC93C", leggings: "#35608C" },
  { skin: "#F4C6A5", hair: "#E4E6EA", style: "short", shirt: "#5AA9FF", leggings: "#3B4256", glasses: true, beard: "#DDE0E6" },
  { skin: "#E0A077", hair: "#2B1D1A", style: "bun", shirt: "#FF6F91", leggings: "#2F3E63" },
  { skin: "#F7CFB2", hair: "#D9843B", style: "short", shirt: "#62C77A", leggings: "#4A4F63" },
];
