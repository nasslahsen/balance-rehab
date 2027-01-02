import { CanvasTexture, CapsuleGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3 } from "three";

import { paint, solid } from "./kit.js";
import { OUTFITS, bone, paw } from "./silverOutfits.js";

// Silver, host of the party: a grey tabby with a white blaze and chest, light blue eyes, a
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

/** What he can do, by name. The moods are drawn on his face, the shapes are bodies of their own. */
export const POSES = {
  stare: { mood: "stare" },
  hello: { mood: "open", wave: 1 },
  bliss: { mood: "bliss" },
  tongue: { mood: "open", tongue: true },
  lounge: { mood: "stare", shape: "lounge", turn: -0.12 },
  grumpy: { mood: "stare", ears: "flat", nod: 0.1 },
  cheer: { mood: "bliss", cheer: 1, tongue: true },
  point: { mood: "open", point: 1, turn: -0.4 },
  nap: { mood: "bliss", shape: "nap" },
  stretch: { mood: "bliss", shape: "stretch" },
  hide: { mood: "open", hide: true, ears: "flat" },
  wow: { mood: "wow", ears: "tall" },
  // One for each game.
  cook: { mood: "open", wear: "cook" },
  winter: { mood: "stare", wear: "winter" },
  baker: { mood: "open", wear: "baker", tongue: true },
  cruise: { mood: "stare", wear: "cruise", shape: "loaf" },
  drummer: { mood: "bliss", wear: "drummer", drum: 1 },
  balloon: { mood: "wow", wear: "balloon", bat: 1, turn: -0.35 },
  gym: { mood: "stare", wear: "gym", press: 1 },
  explorer: { mood: "wow", wear: "explorer" },
  sailor: { mood: "open", wear: "sailor", point: 1 },
  // And the rest of the day.
  wash: { mood: "bliss", wear: "wash", tongue: true, turn: -0.12, nod: 0.12 },
  loaf: { mood: "bliss", shape: "loaf" },
  pounce: { mood: "wow", shape: "pounce" },
  box: { mood: "stare", wear: "box" },
  yarn: { mood: "open", wear: "yarn", drum: 0.4, nod: 0.22 },
  belly: { mood: "bliss", shape: "belly", tongue: true },
};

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
    if (mood === "wow") {
      blob(x, y, 15, 14.4, LINE);
      blob(x, y, 13, 12.6, "#8CC6EA");
      blob(x, y - 2, 12.4, 8.6, "#B9E0F6");
      blob(x, y, 9, 9.4, INK);
      blob(x - 4, y + 4.4, 3, 3, "#FFFFFF");
      blob(x + 3.4, y - 4, 1.5, 1.5, "#FFFFFF");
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

const v = (point) => new Vector3(...point);

function tailAlong(points, material) {
  const group = new Group();
  const tube = new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map(v)), 44, 0.05, 16), material);
  tube.castShadow = true;
  group.add(tube, solid(new SphereGeometry(0.05, 18, 14), material, { at: points.at(-1) }));
  return group;
}

/** His bodies when he does not sit: what they are made of, and where the neck goes. */
const SHAPES = {
  // Leaning back with the belly in the sun, one paw across it.
  lounge({ white, sleeve, back, dark, pink }) {
    const body = new Group();
    body.add(
      bone([0, 0.18, 0.02], [0.05, 0.47, -0.25], 0.16, back),
      bone([0.005, 0.19, 0.085], [0.045, 0.46, -0.175], 0.125, white),
      bone([0.17, 0.5, -0.2], [0.27, 0.37, 0], 0.053, sleeve),
      bone([0.27, 0.37, 0], [0.07, 0.33, 0.13], 0.049, sleeve),
      paw([0.015, 0.325, 0.15], [1.25, 0.8, 0.85], sleeve),
      bone([-0.1, 0.47, -0.2], [-0.27, 0.3, -0.06], 0.053, sleeve),
      bone([-0.27, 0.3, -0.06], [-0.36, 0.09, 0.05], 0.048, sleeve),
      paw([-0.37, 0.05, 0.08], [0.98, 0.7, 1.3], sleeve),
      tailAlong([[0.1, 0.07, -0.12], [0.4, 0.055, -0.04], [0.5, 0.055, 0.2], [0.4, 0.055, 0.42], [0.3, 0.1, 0.52]], dark),
    );
    for (const side of [-1, 1]) {
      const x = side * 0.19;
      body.add(solid(new SphereGeometry(0.135, 30, 22), back, { at: [side * 0.135, 0.145, 0.1], size: [0.72, 0.95, 1.3], turn: [0, side * 0.3, 0] }));
      body.add(bone([side * 0.16, 0.1, 0.18], [x, 0.07, 0.4], 0.05, sleeve), paw([x, 0.095, 0.45], [0.95, 1.35, 0.62], sleeve));
      body.add(solid(new SphereGeometry(0.026, 16, 12), pink, { at: [x, 0.08, 0.486], size: [1.1, 0.9, 0.4], cast: false }));
      for (const toe of [-1, 0, 1]) body.add(solid(new SphereGeometry(0.011, 10, 8), pink, { at: [x + toe * 0.026, 0.125 - Math.abs(toe) * 0.008, 0.482], size: [1, 1.2, 0.5], cast: false }));
    }
    return { body, neck: [0.065, -0.15, -0.235], tilt: [0, 0, -0.14] };
  },
  // Rolled up, with the chin on his paws.
  nap({ sleeve, back, dark }) {
    const body = new Group();
    const curl = Array.from({ length: 15 }, (_, index) => {
      const angle = -0.25 + (index / 14) * Math.PI * 1.35;
      return new Vector3(Math.cos(angle) * 0.25, 0.155, -Math.sin(angle) * 0.2);
    });
    const spine = new Mesh(new TubeGeometry(new CatmullRomCurve3(curl), 60, 0.148, 28), back);
    spine.castShadow = spine.receiveShadow = true;
    body.add(
      spine,
      solid(new SphereGeometry(0.165, 32, 24), back, { at: [0.26, 0.15, 0.06], size: [1, 0.95, 1.15] }),
      solid(new SphereGeometry(0.15, 30, 22), back, { at: curl.at(-1).toArray() }),
      solid(new SphereGeometry(0.2, 30, 22), back, { at: [0, 0.13, 0], size: [1.1, 0.8, 1] }),
      bone([-0.3, 0.05, 0.3], [-0.1, 0.045, 0.43], 0.046, sleeve),
      paw([-0.06, 0.042, 0.45], [1.3, 0.66, 1], sleeve),
      tailAlong([[0.4, 0.06, 0.02], [0.42, 0.055, 0.22], [0.34, 0.055, 0.37], [0.24, 0.055, 0.45], [0.12, 0.055, 0.47]], dark),
    );
    return { body, neck: [-0.08, -0.69, 0.13], tilt: [0.12, 0.1, -0.2] };
  },
  // Front paws far out, the back in the air. Stretches to the left of the picture.
  stretch({ white, back, dark }) {
    const body = new Group();
    body.add(
      bone([0.3, 0.44, 0], [-0.12, 0.25, 0], 0.145, back),
      solid(new SphereGeometry(0.168, 32, 24), back, { at: [0.31, 0.44, 0], size: [1, 1, 0.95] }),
      bone([0.14, 0.33, 0.02], [-0.15, 0.2, 0.02], 0.12, white),
      tailAlong([[0.43, 0.5, 0], [0.56, 0.62, -0.02], [0.58, 0.8, -0.02], [0.5, 0.93, 0], [0.42, 0.96, 0.02]], dark),
    );
    for (const side of [-1, 1]) {
      body.add(bone([-0.17, 0.2, side * 0.085], [-0.56, 0.06, side * 0.11], 0.05, white), paw([-0.61, 0.046, side * 0.11], [1.35, 0.68, 0.95], white));
      body.add(solid(new SphereGeometry(0.135, 30, 22), back, { at: [0.33, 0.36, side * 0.085], size: [0.9, 1.15, 0.6] }), bone([0.38, 0.3, side * 0.1], [0.36, 0.08, side * 0.1], 0.05, white), paw([0.335, 0.045, side * 0.1], [1.35, 0.68, 0.95], white));
    }
    return { body, neck: [-0.28, -0.49, 0.06], tilt: [0, -0.35, 0.06] };
  },
  // Everything tucked away.
  loaf({ white, sleeve, back, dark }) {
    const body = new Group();
    body.add(
      bone([0, 0.18, -0.24], [0, 0.18, 0.02], 0.178, back),
      solid(new SphereGeometry(0.2, 34, 24), back, { at: [0, 0.17, -0.25], size: [1.06, 0.88, 1] }),
      solid(new SphereGeometry(0.15, 32, 24), white, { at: [0, 0.19, 0.085], size: [0.98, 1.05, 0.85] }),
      tailAlong([[0.1, 0.06, -0.4], [0.27, 0.055, -0.3], [0.28, 0.055, -0.05], [0.24, 0.055, 0.15]], dark),
    );
    for (const side of [-1, 1]) body.add(solid(new SphereGeometry(0.13, 28, 20), back, { at: [side * 0.13, 0.13, -0.16], size: [0.7, 0.95, 1.25] }), paw([side * 0.062, 0.044, 0.2], [0.92, 0.68, 1.2], sleeve));
    return { body, neck: [0, -0.43, 0.09], tilt: [0, 0, 0] };
  },
  // Low in front, the back up, all eyes. Looks to the left of the picture.
  pounce({ white, sleeve, back, dark }) {
    const body = new Group();
    body.add(
      bone([0.27, 0.3, 0], [-0.1, 0.19, 0], 0.145, back),
      solid(new SphereGeometry(0.168, 32, 24), back, { at: [0.28, 0.31, 0], size: [1, 1, 0.98] }),
      bone([0.05, 0.19, 0.03], [-0.14, 0.16, 0.03], 0.115, white),
      tailAlong([[0.41, 0.37, 0], [0.55, 0.45, -0.02], [0.61, 0.6, -0.02], [0.7, 0.72, 0], [0.8, 0.73, 0.02]], dark),
    );
    for (const side of [-1, 1]) {
      body.add(bone([-0.12, 0.15, side * 0.1], [-0.33, 0.055, side * 0.13], 0.05, sleeve), paw([-0.38, 0.046, side * 0.13], [1.35, 0.68, 0.95], sleeve));
      body.add(solid(new SphereGeometry(0.14, 30, 22), back, { at: [0.25, 0.22, side * 0.1], size: [1.15, 1, 0.6], turn: [0, 0, 0.5] }), bone([0.35, 0.16, side * 0.12], [0.25, 0.055, side * 0.13], 0.046, sleeve), paw([0.2, 0.044, side * 0.13], [1.4, 0.66, 0.95], sleeve));
    }
    return { body, neck: [-0.24, -0.53, 0.06], tilt: [0.05, -0.35, 0] };
  },
  // On his back, with the paws in the air.
  belly({ white, sleeve, back, dark, pink }) {
    const body = new Group();
    body.add(
      bone([0.3, 0.16, 0], [-0.1, 0.155, 0], 0.15, back),
      solid(new SphereGeometry(0.165, 32, 24), back, { at: [0.3, 0.16, 0], size: [1, 0.95, 1.05] }),
      bone([0.29, 0.2, 0.035], [-0.1, 0.195, 0.035], 0.124, white),
      tailAlong([[0.43, 0.07, 0], [0.6, 0.055, 0.05], [0.7, 0.055, 0.22], [0.6, 0.06, 0.38]], dark),
    );
    for (const side of [-1, 1]) {
      body.add(bone([-0.06, 0.24, side * 0.09], [0, 0.42, side * 0.12], 0.05, sleeve), bone([0, 0.42, side * 0.12], [0.07, 0.43, side * 0.12], 0.046, sleeve), paw([0.1, 0.415, side * 0.12], [1.05, 0.95, 0.9], sleeve));
      body.add(solid(new SphereGeometry(0.13, 28, 20), back, { at: [0.33, 0.23, side * 0.11], size: [0.95, 1.05, 0.62] }), bone([0.34, 0.28, side * 0.13], [0.44, 0.43, side * 0.17], 0.048, sleeve), paw([0.455, 0.47, side * 0.172], [1, 1.15, 0.85], sleeve));
      body.add(solid(new SphereGeometry(0.022, 14, 10), pink, { at: [0.45, 0.49, side * 0.172 + 0.052], size: [1.1, 1, 0.4], cast: false }));
    }
    return { body, neck: [0.555, 0.475, 0.07], roll: 1.72, tilt: [0, 0, 0] };
  },
};
const EARS = { up: [-0.08, -0.42, 0], flat: [-0.3, -1.18, -0.05], tall: [0.05, -0.2, 0.03] };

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
    this.neck = new Group();
    this.body.add(this.neck);
    this.neck.add(solid(new TorusGeometry(0.132, 0.022, 14, 44), paint("#26252B", { roughness: 0.5 }), { at: [0, 0.755, 0.02], turn: [Math.PI / 2 + 0.16, 0, 0] }));
    const silver = paint("#D6DCE4", { roughness: 0.18, metalness: 0.45 });
    this.bell = new Group();
    add(this.bell, solid(new SphereGeometry(0.05, 24, 18), silver, { at: [0, -0.055, 0] }), solid(new TorusGeometry(0.05, 0.007, 8, 28), silver, { at: [0, -0.055, 0], turn: [Math.PI / 2, 0, 0] }), solid(new CylinderGeometry(0.009, 0.009, 0.005, 10), INK, { at: [0, -0.07, 0.048], turn: [Math.PI / 2, 0, 0], cast: false }), solid(new CapsuleGeometry(0.004, 0.026, 4, 6), INK, { at: [0, -0.088, 0.038], turn: [0.7, 0, 0], cast: false }));
    this.bell.position.set(0, 0.735, 0.158);
    this.neck.add(this.bell);

    this.head = new Group();
    this.head.position.set(0, 0.97, 0.045);
    this.coats = {};
    // Drawn for a head of 0.3, and made smaller as a whole.
    this.head.scale.setScalar(HEAD / 0.3);
    this.skull = solid(new SphereGeometry(0.3, 64, 48), paint("#FFFFFF", { map: this.coat("stare"), roughness: 0.8 }), { size: [1.1, 0.95, 0.95] });
    this.head.add(this.skull);
    this.ears = [-1, 1].map((side) => {
      const ear = new Group();
      add(ear, solid(new ConeGeometry(0.118, 0.31, 30), GREY, { at: [0, 0.03, 0], size: [1, 1, 0.45] }), solid(new ConeGeometry(0.084, 0.24, 26), pink, { at: [0, 0.012, 0.022], size: [1, 1, 0.45], cast: false }));
      ear.position.set(side * 0.205, 0.265, -0.01);
      this.head.add(ear);
      // Cheeks and whiskers.
      this.head.add(solid(new SphereGeometry(0.085, 28, 20), white, { at: [side * 0.062, -0.1, 0.235], size: [1.05, 0.82, 0.85] }));
      for (const [up, turn] of [[-0.075, 0.16], [-0.098, 0], [-0.12, -0.16]]) this.head.add(solid(new CylinderGeometry(0.0028, 0.0012, 0.3, 6), "#FFFFFF", { at: [side * 0.26, up + turn * 0.12, 0.24], turn: [0, side * 0.35, Math.PI / 2 + side * turn], cast: false }));
      return ear;
    });
    this.head.add(
      solid(new SphereGeometry(0.06, 22, 16), white, { at: [0, -0.165, 0.225], size: [1.1, 0.7, 0.8] }),
      solid(new SphereGeometry(0.036, 22, 16), "#5A4240", { at: [0, -0.048, 0.303], size: [1.2, 0.8, 0.6], cast: false }),
      solid(new SphereGeometry(0.03, 22, 16), paint("#CB8878", { roughness: 0.4 }), { at: [0, -0.05, 0.313], size: [1.15, 0.78, 0.6], cast: false }),
    );
    for (const side of [-1, 1]) this.head.add(solid(new TorusGeometry(0.036, 0.0055, 8, 18, Math.PI * 0.85), LINE, { at: [side * 0.035, -0.112, 0.306], turn: [0.12, side * 0.28, Math.PI + (side > 0 ? 0.35 : 0.1)], cast: false }));
    this.tongue = solid(new CapsuleGeometry(0.027, 0.03, 10, 18), paint("#FF8FA0", { roughness: 0.35 }), { at: [0, -0.165, 0.29], turn: [-0.25, 0, 0], size: [1, 1, 0.5] });
    this.head.add(this.tongue);
    this.gasp = solid(new SphereGeometry(0.03, 20, 16), "#7A3F48", { at: [0, -0.158, 0.285], size: [0.85, 1.15, 0.5], cast: false });
    this.head.add(this.gasp);
    this.neck.add(this.head);

    // Both paws in front of the eyes, one of them a little too low.
    this.hands = new Group();
    for (const side of [-1, 1]) {
      const low = side > 0 ? 0.075 : 0;
      add(this.hands, bone([side * 0.085, 0.52, 0.1], [side * 0.215, 0.66 - low, 0.33], 0.052, white), bone([side * 0.215, 0.66 - low, 0.33], [side * 0.135, 0.95 - low, 0.375], 0.05, white), paw([side * 0.125, 0.985 - low, 0.385], [1.05, 1.2, 0.72], white));
    }
    this.body.add(this.hands);
    this.paints = { white, sleeve: paint("#F6F0EA", { roughness: 0.8 }), back, dark, pink };
    this.shapes = { sit: { body: this.body, neck: [0, 0, 0], tilt: [0, 0, 0] } };
    this.shape = "sit";
    this.wardrobe = {};
    this.outfit = null;
  }

  coat(mood) {
    return (this.coats[mood] ??= coat(mood));
  }

  /** Changes to another body; the head, the collar and the bell come along. */
  take(shape) {
    if (shape === this.shape) return;
    this.shape = shape;
    if (!this.shapes[shape]) {
      this.shapes[shape] = SHAPES[shape](this.paints);
      this.figure.add(this.shapes[shape].body);
    }
    for (const [name, { body }] of Object.entries(this.shapes)) body.visible = name === shape;
    const { body, neck, tilt, roll = 0 } = this.shapes[shape];
    body.add(this.neck);
    this.neck.position.set(...neck);
    this.neck.rotation.set(0, 0, roll);
    this.tilt = tilt;
  }

  /** Puts on an outfit, or takes it off. */
  dress(name) {
    if (name === this.outfit) return;
    for (const part of this.worn?.parts ?? []) part.visible = false;
    this.outfit = name;
    if (!name) {
      this.worn = null;
      return;
    }
    if (!this.wardrobe[name]) {
      const made = OUTFITS[name](this.paints.sleeve);
      const places = { head: this.head, body: this.body, left: this.arms[0], right: this.arms[1], floor: this.object };
      const parts = Object.entries(places).flatMap(([place, holder]) => {
        if (made[place]) holder.add(...made[place]);
        return made[place] ?? [];
      });
      this.wardrobe[name] = { parts, hides: made.hides ?? [], lift: made.lift ?? 0 };
    }
    this.worn = this.wardrobe[name];
    for (const part of this.worn.parts) part.visible = true;
  }

  /**
   * One of POSES, or its parts: `mood` is "stare", "open", "bliss" or "wow"; `shape` is the body;
   * `ears` are "up", "flat" or "tall". Sitting, `wave` and `point` lift a front paw: 1 the left one
   * of the picture, -1 the right one. `cheer` lifts both, `press` lifts weights, `drum` and `bat` keep
   * the paws busy, and `hide` covers the eyes. `wear` is one of OUTFITS.
   */
  pose({ mood = "stare", shape = "sit", ears = "up", tongue = false, wave = 0, point = 0, cheer = 0, drum = 0, press = 0, bat = 0, hide = false, wear = null, turn = 0, nod = 0, hop = 0 }, time) {
    this.take(shape);
    this.dress(wear);
    const hides = this.worn?.hides ?? [];
    const blink = mood !== "bliss" && time % 4.3 < 0.13;
    this.skull.material.map = this.coat(blink ? "bliss" : mood);
    this.tongue.visible = tongue;
    this.gasp.visible = mood === "wow";
    const asleep = shape === "nap";
    this.bell.visible = !asleep && shape !== "belly" && !hides.includes("bell");
    this.tail.visible = !hides.includes("tail");
    const breath = Math.sin(time * (asleep ? 1.1 : 1.7));
    this.shapes[shape].body.scale.y = 1 + breath * (asleep ? 0.02 : 0.006);
    this.figure.position.y = hop * 0.3 + (this.worn?.lift ?? 0);
    const calm = asleep ? 0 : 1;
    const [x, y, z] = this.tilt ?? [0, 0, 0];
    this.head.rotation.set(x + nod, y + turn + calm * Math.sin(time * 0.6) * 0.08, z + calm * Math.sin(time * 0.9) * 0.05);
    const [lean, out, lift] = EARS[ears];
    this.ears.forEach((ear, index) => {
      const side = index ? 1 : -1;
      // Now and then an ear twitches.
      const twitch = (time + index * 1.7) % 5.2 < 0.12 ? 0.18 : 0;
      ear.rotation.set(lean, side * 0.25, side * (out - twitch));
      ear.position.set(side * (ears === "flat" ? 0.235 : 0.205), 0.265 + lift, -0.01);
    });
    this.tail.rotation.set(0, Math.sin(time * 1.5) * 0.14, 0);
    this.bell.rotation.z = Math.sin(time * 9) * 0.25 * Math.min(1, Math.abs(wave) + cheer + hop);
    this.hands.visible = hide;
    this.arms.forEach((arm, index) => {
      const side = index ? 1 : -1;
      const up = Math.max(cheer, MathUtils.clamp(index ? -wave : wave, 0, 1));
      const aim = MathUtils.clamp(index ? -point : point, 0, 1);
      arm.visible = !hide && !hides.includes(index ? "right" : "left");
      let forward = -up * 0.75 - aim * 0.25;
      let out = up * (2.35 + Math.sin(time * 9 + (cheer ? index * 2 : 0)) * 0.16) + aim * (1.72 + Math.sin(time * 5) * 0.04);
      if (drum) forward = -drum * (1.15 + Math.max(0, Math.sin(time * 9 + index * Math.PI)) * 0.5);
      if (drum) out = 0.16 * drum;
      if (press) out = press * (2.1 + Math.sin(time * 2.6) * 0.25);
      if (bat && !index) out = bat * (2 + Math.sin(time * 5) * 0.25);
      arm.rotation.set(forward, 0, side * out);
    });
  }
}
