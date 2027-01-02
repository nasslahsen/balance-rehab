import { CanvasTexture, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3 } from "three";

import { paint, solid } from "./kit.js";

// The cat, host of the party: a grey tabby with a white blaze and chest, light blue eyes, a
// dark tail, and a black collar with a silver bell. He sits upright and is seldom impressed.

const GREY = "#A8A19B";
const MASK = "#8D8680";
const STRIPE = "#77706B";
const BACK = "#857B73";
const TAIL = "#4B4543";
const WHITE = "#FFFCF7";
const INK = "#2E2A2B";
const LINE = "#3B3434";
const HEAD = 0.27;
export const MOODS = ["stare", "open", "bliss"];

const [WIDTH, HEIGHT] = [2048, 1024];
/** A place on the head, in degrees to the side and up, as a place on its texture. */
const at = (side, up) => [WIDTH * 0.25 + (side / 360) * WIDTH, HEIGHT / 2 - (up / 180) * HEIGHT];
const wide = (degrees) => (degrees / 360) * WIDTH;

function coat(mood) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext("2d");
  const blob = (side, up, across, tall, color, turn = 0) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(...at(side, up), wide(across), wide(tall), turn, 0, Math.PI * 2);
    pen.fill();
  };
  const line = (points, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = wide(width);
    pen.lineCap = pen.lineJoin = "round";
    pen.beginPath();
    pen.moveTo(...at(...points[0]));
    if (points.length === 3) pen.quadraticCurveTo(...at(...points[1]), ...at(...points[2]));
    else pen.lineTo(...at(...points[1]));
    pen.stroke();
  };
  pen.fillStyle = GREY;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  // White below, all around; darker around the eyes.
  pen.fillStyle = WHITE;
  pen.fillRect(0, at(0, -24)[1], WIDTH, HEIGHT);
  for (const sign of [-1, 1]) {
    blob(sign * 66, -26, 34, 15, WHITE);
    blob(sign * 31, 4, 23, 20, MASK, sign * -0.25);
    for (const [from, to] of [[[9, 62], [12, 34]], [[20, 60], [25, 36]], [[32, 54], [38, 33]]]) line([[sign * from[0], from[1]], [sign * to[0], to[1]]], STRIPE, 3.2);
    line([[sign * 58, 8], [sign * 70, 6], [sign * 84, 10]], STRIPE, 3);
    line([[sign * 57, -3], [sign * 70, -7], [sign * 82, -4]], STRIPE, 3);
  }
  // The blaze: a stroke between the eyes that opens into the muzzle.
  pen.fillStyle = WHITE;
  pen.beginPath();
  pen.moveTo(...at(0, 50));
  pen.bezierCurveTo(...at(4, 34), ...at(5, 20), ...at(9, 6));
  pen.bezierCurveTo(...at(13, -6), ...at(30, -12), ...at(46, -24));
  pen.lineTo(...at(-46, -24));
  pen.bezierCurveTo(...at(-30, -12), ...at(-13, -6), ...at(-9, 6));
  pen.bezierCurveTo(...at(-5, 20), ...at(-4, 34), ...at(0, 50));
  pen.fill();
  for (const sign of [-1, 1]) {
    const [x, y] = [sign * 27, 5];
    if (mood === "bliss") {
      line([[x - 11, y + 1], [x, y - 8], [x + 11, y + 1]], LINE, 2.6);
      line([[x + sign * 11, y + 1], [x + sign * 15, y + 3]], LINE, 2);
      continue;
    }
    blob(x, y, 13, 12, LINE);
    blob(x, y, 11, 10.2, "#8CC6EA");
    blob(x, y - 1, 11, 7, "#B9E0F6");
    blob(x - sign * 1, y, mood === "open" ? 6.4 : 4.6, 8, INK);
    blob(x - 3.5, y + 3.6, 2.4, 2.4, "#FFFFFF");
    if (mood === "stare") {
      // Heavy lids, lower towards the nose.
      pen.save();
      pen.beginPath();
      pen.ellipse(...at(x, y), wide(13.4), wide(12.6), 0, 0, Math.PI * 2);
      pen.clip();
      pen.fillStyle = MASK;
      pen.beginPath();
      pen.moveTo(...at(x - 15, 30));
      pen.lineTo(...at(x + 15, 30));
      pen.lineTo(...at(x + 15, y + (sign > 0 ? 4.5 : 0.5)));
      pen.lineTo(...at(x - 15, y + (sign > 0 ? 0.5 : 4.5)));
      pen.fill();
      pen.restore();
      line([[x - 12.5, y + (sign > 0 ? 0.8 : 4.3)], [x + 12.5, y + (sign > 0 ? 4.3 : 0.8)]], LINE, 2.8);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Sits on y = 0 and looks towards +z; about 1.25 high. */
export class Tabby {
  constructor() {
    this.object = new Group();
    this.figure = new Group();
    this.object.add(this.figure);
    const white = paint(WHITE, { roughness: 0.8 });
    const back = paint(BACK, { roughness: 0.85 });
    const dark = paint(TAIL, { roughness: 0.85 });
    const pink = paint("#F2B3AE", { roughness: 0.7 });
    const add = (group, ...parts) => (group.add(...parts), group);

    this.body = new Group();
    this.figure.add(this.body);
    // Upright and slim: the haunches on the ground, a long back, and a white chest.
    add(
      this.body,
      solid(new SphereGeometry(0.235, 40, 30), back, { at: [0, 0.22, -0.13], size: [0.98, 0.95, 1.05] }),
      solid(new CapsuleGeometry(0.155, 0.4, 16, 36), back, { at: [0, 0.48, -0.045], turn: [0.2, 0, 0], size: [1, 1, 0.95] }),
      solid(new CapsuleGeometry(0.128, 0.34, 16, 32), white, { at: [0, 0.51, 0.035], turn: [0.1, 0, 0], size: [0.9, 1, 0.85] }),
      solid(new SphereGeometry(0.155, 36, 26), white, { at: [0, 0.5, 0.055], size: [0.98, 1.2, 0.86] }),
    );
    for (const side of [-1, 1]) {
      // The shoulder, the thigh, and the hind paw under it.
      add(
        this.body,
        solid(new SphereGeometry(0.1, 28, 20), back, { at: [side * 0.108, 0.5, 0.015], size: [0.72, 1.45, 1] }),
        solid(new SphereGeometry(0.15, 30, 22), back, { at: [side * 0.145, 0.17, -0.03], size: [0.62, 1, 1.15], turn: [0, side * 0.15, 0] }),
        solid(new SphereGeometry(0.066, 24, 18), white, { at: [side * 0.185, 0.042, 0.135], size: [0.9, 0.66, 1.5] }),
      );
    }
    this.arms = [-1, 1].map((side) => {
      const arm = new Group();
      add(arm, solid(new CapsuleGeometry(0.052, 0.4, 10, 22), white, { at: [0, -0.235, 0] }), solid(new SphereGeometry(0.066, 24, 18), white, { at: [0, -0.475, 0.03], size: [0.98, 0.66, 1.3] }));
      // Faint grey bands on the foreleg.
      for (const [up, size] of [[-0.14, 1], [-0.2, 0.99]]) arm.add(solid(new TorusGeometry(0.0425 * size, 0.0115, 10, 28), "#D3CCC6", { at: [0, up, 0], turn: [Math.PI / 2 + 0.15, 0, 0], cast: false }));
      for (const toe of [-1, 1]) arm.add(solid(new CapsuleGeometry(0.0035, 0.024, 4, 6), "#CFC6BF", { at: [toe * 0.02, -0.478, 0.115], cast: false }));
      arm.position.set(side * 0.078, 0.52, 0.11);
      this.body.add(arm);
      return arm;
    });
    const tail = new CatmullRomCurve3([[0, 0, 0], [0.2, -0.02, -0.02], [0.36, 0, 0.1], [0.4, 0.06, 0.26], [0.33, 0.16, 0.34]].map((point) => new Vector3(...point)));
    this.tail = add(new Group(), new Mesh(new TubeGeometry(tail, 40, 0.052, 16), dark), solid(new SphereGeometry(0.052, 18, 14), dark, { at: [0.33, 0.16, 0.34] }));
    this.tail.children[0].castShadow = true;
    this.tail.position.set(0.08, 0.065, -0.27);
    this.body.add(this.tail);

    // The collar with its bell.
    this.body.add(solid(new TorusGeometry(0.132, 0.022, 14, 44), paint("#26252B", { roughness: 0.5 }), { at: [0, 0.755, 0.02], turn: [Math.PI / 2 + 0.16, 0, 0] }));
    const silver = paint("#D6DCE4", { roughness: 0.18, metalness: 0.45 });
    this.bell = new Group();
    add(this.bell, solid(new SphereGeometry(0.05, 24, 18), silver, { at: [0, -0.055, 0] }), solid(new TorusGeometry(0.05, 0.007, 8, 28), silver, { at: [0, -0.055, 0], turn: [Math.PI / 2, 0, 0] }), solid(new CylinderGeometry(0.009, 0.009, 0.005, 10), INK, { at: [0, -0.07, 0.048], turn: [Math.PI / 2, 0, 0], cast: false }), solid(new CapsuleGeometry(0.004, 0.026, 4, 6), INK, { at: [0, -0.088, 0.038], turn: [0.7, 0, 0], cast: false }));
    this.bell.position.set(0, 0.735, 0.158);
    this.body.add(this.bell);

    this.head = new Group();
    this.head.position.set(0, 0.97, 0.045);
    this.coats = Object.fromEntries(MOODS.map((mood) => [mood, coat(mood)]));
    // Drawn for a head of 0.3, and made smaller as a whole.
    this.head.scale.setScalar(HEAD / 0.3);
    this.skull = solid(new SphereGeometry(0.3, 64, 48), paint("#FFFFFF", { map: this.coats.stare, roughness: 0.8 }), { size: [1.1, 0.95, 0.95] });
    this.head.add(this.skull);
    for (const side of [-1, 1]) {
      const ear = new Group();
      add(ear, solid(new ConeGeometry(0.118, 0.31, 30), GREY, { at: [0, 0.03, 0], size: [1, 1, 0.45] }), solid(new ConeGeometry(0.084, 0.24, 26), pink, { at: [0, 0.012, 0.022], size: [1, 1, 0.45], cast: false }));
      ear.position.set(side * 0.205, 0.265, -0.01);
      ear.rotation.set(-0.08, side * 0.25, side * -0.42);
      this.head.add(ear);
      // Cheeks and whiskers.
      this.head.add(solid(new SphereGeometry(0.085, 28, 20), white, { at: [side * 0.062, -0.1, 0.235], size: [1.05, 0.82, 0.85] }));
      for (const [up, turn] of [[-0.075, 0.16], [-0.098, 0], [-0.12, -0.16]]) this.head.add(solid(new CylinderGeometry(0.0028, 0.0012, 0.3, 6), "#FFFFFF", { at: [side * 0.26, up + turn * 0.12, 0.24], turn: [0, side * 0.35, Math.PI / 2 + side * turn], cast: false }));
    }
    this.head.add(
      solid(new SphereGeometry(0.06, 22, 16), white, { at: [0, -0.165, 0.225], size: [1.1, 0.7, 0.8] }),
      solid(new SphereGeometry(0.036, 22, 16), "#5A4240", { at: [0, -0.048, 0.303], size: [1.2, 0.8, 0.6], cast: false }),
      solid(new SphereGeometry(0.03, 22, 16), paint("#CB8878", { roughness: 0.4 }), { at: [0, -0.05, 0.313], size: [1.15, 0.78, 0.6], cast: false }),
    );
    for (const side of [-1, 1]) this.head.add(solid(new TorusGeometry(0.036, 0.0055, 8, 18, Math.PI * 0.85), LINE, { at: [side * 0.035, -0.112, 0.306], turn: [0.12, side * 0.28, Math.PI + (side > 0 ? 0.35 : 0.1)], cast: false }));
    this.tongue = solid(new CapsuleGeometry(0.027, 0.03, 10, 18), paint("#FF8FA0", { roughness: 0.35 }), { at: [0, -0.165, 0.29], turn: [-0.25, 0, 0], size: [1, 1, 0.5] });
    this.head.add(this.tongue);
    this.body.add(this.head);
    this.lying = 0;
  }

  /** `mood` is one of MOODS, `tongue` shows it, `wave` lifts a front paw: 1 the left one of the picture, -1 the right one. */
  pose({ mood = "stare", tongue = false, wave = 0, turn = 0, nod = 0, hop = 0 }, time) {
    const blink = mood !== "bliss" && time % 4.3 < 0.13;
    this.skull.material.map = this.coats[blink ? "bliss" : mood];
    this.tongue.visible = tongue;
    this.body.scale.y = 1 + Math.sin(time * 1.7) * 0.006;
    this.figure.position.y = hop * 0.3;
    this.head.rotation.set(nod, turn + Math.sin(time * 0.6) * 0.08, Math.sin(time * 0.9) * 0.05);
    this.tail.rotation.set(0, Math.sin(time * 1.5) * 0.14, 0);
    this.bell.rotation.z = Math.sin(time * 9) * 0.25 * Math.min(1, Math.abs(wave) + hop);
    this.arms.forEach((arm, index) => {
      const side = index ? 1 : -1;
      const up = MathUtils.clamp(index ? -wave : wave, 0, 1);
      arm.rotation.set(-up * 0.75, 0, side * up * (2.35 + Math.sin(time * 9) * 0.16));
    });
  }
}
