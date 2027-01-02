import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { drum } from "./drumBand.js";
import { balloon, dice, glow, paint, solid } from "./kit.js";
import { THICK, pancake, topping } from "./pancakeTower.js";

// What Silver wears and holds. Each outfit says where its parts go: on the head (in the measure of
// the head), on the body, in a paw ("left" and "right" are those of the picture) or on the floor.
// `hides` names the front legs, or the tail, that the outfit draws in its own way.

const WHITE = "#FFFFFF";
const INK = "#2B2F3A";
const v = (point) => new Vector3(...point);

/** A capsule from one place to another. */
export function bone(from, to, radius, material) {
  const [a, b] = [v(from), v(to)];
  const way = b.clone().sub(a);
  const part = solid(new CapsuleGeometry(radius, way.length(), 12, 24), material, { at: a.clone().add(b).multiplyScalar(0.5).toArray() });
  part.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()));
  return part;
}

export const paw = (at, size, material) => solid(new SphereGeometry(0.066, 24, 18), material, { at, size });

/** Parts as one piece, moved, turned and sized together. */
function piece(parts, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 } = {}) {
  const group = new Group();
  group.add(...parts);
  group.position.set(...at);
  group.rotation.set(...turn);
  group.scale.setScalar(size);
  return group;
}

/** A bent front leg: shoulder, elbow, paw. `side` is -1 for the left of the picture. */
const bent = (side, elbow, end, fur, size = [1.05, 0.95, 0.95]) => [bone([side * 0.085, 0.53, 0.09], elbow, 0.052, fur), bone(elbow, end, 0.049, fur), paw(end, size, fur)];

export const OUTFITS = {
  /** Pancake tower: the chef, with a pan. */
  cook: (fur) => ({
    head: [
      piece(
        [
          solid(new CylinderGeometry(0.15, 0.14, 0.1, 36), WHITE, { at: [0, 0, 0] }),
          ...Array.from({ length: 7 }, (_, index) => solid(new SphereGeometry(0.085, 20, 16), WHITE, { at: index ? [Math.sin(index * 1.05) * 0.095, 0.1, Math.cos(index * 1.05) * 0.095] : [0, 0.14, 0] })),
        ],
        { at: [0.02, 0.32, 0], turn: [-0.06, 0, -0.1] },
      ),
    ],
    body: [
      ...bent(-1, [-0.22, 0.44, 0.2], [-0.27, 0.58, 0.36], fur),
      piece(
        [
          solid(new CylinderGeometry(0.19, 0.155, 0.045, 44), paint("#3A4150", { roughness: 0.4 })),
          bone([0.17, 0, 0], [0.36, 0, 0], 0.018, paint("#8A5B3D")),
          piece([pancake(dice(3))], { at: [0, 0.045, 0], size: 0.8 }),
          piece([topping()], { at: [0, 0.045 + THICK * 0.4, 0], size: 0.75 }),
        ],
        { at: [-0.53, 0.63, 0.42], turn: [0.3, 0.1, -0.06] },
      ),
    ],
    hides: ["left"],
  }),
  /** Penguin lunch: a wool hat, a scarf, and a fish that is not for the penguins. */
  winter: () => {
    const wool = paint("#F0506E", { roughness: 0.95 });
    const light = paint("#FFF1E3", { roughness: 0.95 });
    const skin = paint("#5AB8EC", { roughness: 0.35 });
    return {
      head: [
        solid(new SphereGeometry(0.2, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), wool, { at: [0, 0.205, -0.01], size: [0.95, 0.95, 0.95] }),
        solid(new TorusGeometry(0.185, 0.032, 14, 44), light, { at: [0, 0.215, -0.01], turn: [Math.PI / 2 - 0.05, 0, 0] }),
        solid(new SphereGeometry(0.06, 24, 18), light, { at: [0, 0.42, -0.01] }),
        piece([solid(new SphereGeometry(0.075, 26, 18), skin, { size: [1.9, 0.8, 0.5] }), solid(new ConeGeometry(0.07, 0.11, 4), skin, { at: [-0.18, 0, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.3] }), solid(new SphereGeometry(0.014, 12, 10), INK, { at: [0.09, 0.015, 0.032], cast: false })], { at: [0.015, -0.165, 0.345], turn: [0, 0, 0.1] }),
      ],
      body: [
        solid(new TorusGeometry(0.145, 0.045, 16, 44), wool, { at: [0, 0.715, 0.02], turn: [Math.PI / 2 + 0.16, 0, 0] }),
        bone([0.1, 0.69, 0.17], [0.13, 0.47, 0.205], 0.04, wool),
        solid(new CapsuleGeometry(0.0405, 0.02, 8, 18), light, { at: [0.126, 0.5, 0.2] }),
      ],
      hides: ["bell"],
    };
  },
  /** Ice the cake: a piping bag, and icing where it should not be. */
  baker: (fur) => {
    const icing = paint("#FF8FA8", { roughness: 0.35 });
    return {
      head: [
        solid(new SphereGeometry(0.05, 22, 16), icing, { at: [0, -0.03, 0.325], size: [1.15, 0.85, 0.7] }),
        solid(new SphereGeometry(0.035, 20, 14), icing, { at: [0.2, -0.05, 0.215], size: [1.2, 0.8, 0.5] }),
        solid(new SphereGeometry(0.03, 20, 14), icing, { at: [-0.06, 0.262, 0.075], size: [1.3, 0.7, 1] }),
      ],
      body: [
        ...bent(-1, [-0.23, 0.47, 0.22], [-0.085, 0.47, 0.37], fur),
        ...bent(1, [0.23, 0.45, 0.22], [0.09, 0.37, 0.37], fur),
        piece(
          [
            solid(new ConeGeometry(0.1, 0.32, 32), paint("#FFF3E2", { roughness: 0.6 }), { turn: [Math.PI, 0, 0] }),
            solid(new SphereGeometry(0.098, 28, 18), paint("#FFF3E2", { roughness: 0.6 }), { at: [0, 0.16, 0], size: [1, 0.55, 1] }),
            solid(new CylinderGeometry(0.03, 0.022, 0.07, 20), paint("#B9C3CF", { roughness: 0.3 }), { at: [0, -0.15, 0] }),
            solid(new SphereGeometry(0.03, 20, 14), icing, { at: [0, -0.195, 0] }),
          ],
          { at: [0.005, 0.43, 0.43], turn: [0.25, 0, 0.35] },
        ),
      ],
      floor: [solid(new SphereGeometry(0.07, 24, 16), icing, { at: [0.1, 0.02, 0.56], size: [1.2, 0.5, 1] })],
      hides: ["left", "right"],
    };
  },
  /** Crumb hunt: a captain at ease on the vacuum. */
  cruise: () => {
    const dark = paint("#1F2430", { roughness: 0.18 });
    return {
      head: [
        ...[-1, 1].map((side) => solid(new SphereGeometry(0.085, 30, 20), dark, { at: [side * 0.138, 0.03, 0.262], size: [1.12, 0.86, 0.34], turn: [0, side * 0.5, 0] })),
        bone([-0.06, 0.045, 0.3], [0.06, 0.045, 0.3], 0.012, dark),
        ...[-1, 1].map((side) => bone([side * 0.215, 0.05, 0.225], [side * 0.315, 0.06, 0.05], 0.01, dark)),
        ...[-1, 1].map((side) => solid(new CapsuleGeometry(0.008, 0.04, 6, 8), WHITE, { at: [side * 0.138 - 0.03, 0.055, 0.293], turn: [0, 0, -0.7], cast: false })),
      ],
      floor: [
        solid(new CylinderGeometry(0.46, 0.46, 0.13, 60), paint("#FFFFFF", { roughness: 0.3 }), { at: [0, 0.085, 0] }),
        solid(new TorusGeometry(0.46, 0.032, 12, 60), paint("#3B4660", { roughness: 0.5 }), { at: [0, 0.085, 0], turn: [Math.PI / 2, 0, 0] }),
        solid(new CapsuleGeometry(0.02, 0.12, 8, 14), glow("#36D39A", 1), { at: [0, 0.1, 0.465], turn: [0, 0, Math.PI / 2], cast: false }),
      ],
      lift: 0.15,
    };
  },
  /** Drum band: two sticks and a drum. */
  drummer: () => {
    const stick = paint("#E8B878", { roughness: 0.6 });
    const sticks = () => piece([bone([0, 0, -0.05], [0, 0.02, 0.24], 0.013, stick), solid(new SphereGeometry(0.024, 16, 12), stick, { at: [0, 0.022, 0.26] })], { at: [0, -0.5, 0.03], turn: [1.1, 0, 0] });
    return {
      left: [sticks()],
      right: [sticks()],
      head: [
        solid(new TorusGeometry(0.3, 0.02, 12, 40, Math.PI), paint("#36B8F0", { roughness: 0.4 }), { at: [0, 0.01, -0.02], size: [1.16, 1.06, 1] }),
        ...[-1, 1].map((side) => solid(new CylinderGeometry(0.085, 0.085, 0.06, 30), paint("#36B8F0", { roughness: 0.4 }), { at: [side * 0.345, -0.01, -0.01], turn: [0, 0, Math.PI / 2] })),
      ],
      floor: [-1, 1].map((side) => piece([drum(0.2, side < 0 ? "#FF6F91" : "#FFC93C")], { at: [side * 0.235, 0.16, 0.52], turn: [0.42, side * -0.1, 0] })),
    };
  },
  /** Balloon fair: one balloon, in reach. */
  balloon: () => ({
    floor: [piece([balloon(0.19, "#FF7A45")], { at: [-0.6, 0.98, 0.16], turn: [0, 0, 0.12] }), bone([-0.57, 0.73, 0.16], [-0.5, 0.03, 0.2], 0.005, paint(WHITE))],
  }),
  /** Foam walls: a headband and two small weights. */
  gym: () => {
    const band = paint("#FF6F91", { roughness: 0.9 });
    const weight = () => piece([bone([-0.09, 0, 0], [0.09, 0, 0], 0.018, paint("#B9C3CF", { roughness: 0.3 })), ...[-1, 1].map((side) => solid(new CylinderGeometry(0.06, 0.06, 0.055, 26), "#3A7BD5", { at: [side * 0.1, 0, 0], turn: [0, 0, Math.PI / 2] }))], { at: [0, -0.525, 0.03] });
    return {
      head: [solid(new TorusGeometry(0.262, 0.03, 14, 60), band, { at: [0, 0.135, 0.005], turn: [Math.PI / 2 + 0.12, 0, 0], size: [1.13, 0.98, 1.3] })],
      left: [weight()],
      right: [weight()],
    };
  },
  /** Hungry crocodile: an explorer who saved a shoe. */
  explorer: (fur) => {
    const straw = paint("#D9B27A", { roughness: 0.9 });
    const shoe = paint("#FF7A45", { roughness: 0.5 });
    return {
      head: [
        piece(
          [solid(new SphereGeometry(0.17, 34, 20, 0, Math.PI * 2, 0, Math.PI / 2), straw, { size: [1, 1.05, 1] }), solid(new CylinderGeometry(0.265, 0.28, 0.022, 48), straw, { at: [0, 0, 0] }), solid(new CylinderGeometry(0.174, 0.176, 0.045, 40), "#8A5B3D", { at: [0, 0.03, 0] })],
          { at: [0, 0.262, 0.01], turn: [-0.1, 0, 0] },
        ),
      ],
      body: [
        ...bent(-1, [-0.23, 0.42, 0.2], [-0.1, 0.33, 0.37], fur),
        ...bent(1, [0.23, 0.42, 0.2], [0.11, 0.4, 0.39], fur),
        piece(
          [
            solid(new SphereGeometry(0.11, 28, 20), shoe, { at: [-0.05, 0.01, 0], size: [1.35, 0.72, 0.85] }),
            bone([0.065, 0, 0], [0.075, 0.11, 0], 0.078, shoe),
            solid(new RoundedBoxGeometry(0.32, 0.045, 0.17, 4, 0.02), WHITE, { at: [-0.02, -0.055, 0] }),
            solid(new TorusGeometry(0.064, 0.02, 10, 30), WHITE, { at: [0.076, 0.16, 0], turn: [Math.PI / 2, 0, 0] }),
            ...[0, 1, 2].map((nth) => bone([-0.06 - nth * 0.035, 0.1 - nth * 0.012, -0.03], [-0.06 - nth * 0.035, 0.1 - nth * 0.012, 0.045], 0.008, paint(WHITE))),
          ],
          { at: [0.01, 0.41, 0.38], turn: [0.1, 0.1, 0.15] },
        ),
      ],
      hides: ["left", "right"],
    };
  },
  /** River gates: a life ring, a paddle and a sailor's hat. */
  sailor: () => ({
    head: [piece([solid(new CylinderGeometry(0.15, 0.13, 0.085, 40), WHITE), solid(new SphereGeometry(0.125, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2), WHITE, { at: [0, 0.03, 0], size: [1, 0.75, 1] }), solid(new TorusGeometry(0.137, 0.012, 10, 44), "#2F6FD0", { at: [0, -0.012, 0], turn: [Math.PI / 2, 0, 0] })], { at: [0.02, 0.305, 0.01], turn: [-0.06, 0, -0.14] })],
    body: Array.from({ length: 8 }, (_, index) => solid(new TorusGeometry(0.235, 0.068, 18, 20, Math.PI / 4), index % 2 ? WHITE : "#FF6A3D", { at: [0, 0.4, -0.01], turn: [Math.PI / 2, 0, (index * Math.PI) / 4] })),
    left: [piece([bone([0, -0.42, 0], [0, 0.42, 0], 0.016, paint("#E8B878")), ...[-1, 1].map((side) => solid(new SphereGeometry(0.085, 24, 18), "#FFC93C", { at: [0, side * 0.5, 0], size: [0.9, 1.5, 0.25] }))], { at: [0, -0.5, 0.05], turn: [0, 0, 2.05] })],
  }),

  /** One paw at the mouth. */
  wash: (fur) => ({ body: bent(-1, [-0.235, 0.6, 0.3], [-0.06, 0.79, 0.385], fur, [0.95, 1.2, 0.8]), hides: ["left"] }),
  /** If it fits, he sits. */
  box: (fur) => {
    const card = paint("#D3A26B", { roughness: 0.95 });
    const inside = paint("#B98550", { roughness: 0.95 });
    const wall = (size, at, turn = [0, 0, 0], material = card) => solid(new RoundedBoxGeometry(...size, 2, 0.008), material, { at, turn });
    return {
      floor: [
        wall([0.86, 0.42, 0.025], [0, 0.21, 0.33]),
        wall([0.86, 0.42, 0.025], [0, 0.21, -0.42], [0, 0, 0], inside),
        ...[-1, 1].map((side) => wall([0.025, 0.42, 0.75], [side * 0.42, 0.21, -0.045])),
        ...[-1, 1].map((side) => wall([0.2, 0.02, 0.73], [side * 0.5, 0.375, -0.045], [0, 0, side * -0.55])),
        wall([0.82, 0.02, 0.16], [0, 0.385, 0.395], [0.6, 0, 0]),
        solid(new RoundedBoxGeometry(0.1, 0.24, 0.006, 2, 0.002), paint("#EBCB9C"), { at: [0, 0.12, 0.345] }),
      ],
      body: [-1, 1].flatMap((side) => [bone([side * 0.1, 0.55, 0.1], [side * 0.15, 0.45, 0.34], 0.052, fur), bone([side * 0.15, 0.45, 0.34], [side * 0.155, 0.37, 0.42], 0.046, fur), paw([side * 0.155, 0.36, 0.43], [1, 1.05, 0.8], fur)]),
      hides: ["left", "right", "tail"],
    };
  },
  /** A ball of wool between the paws. */
  yarn: () => {
    const wool = paint("#F0506E", { roughness: 0.9 });
    const light = paint("#FF7D95", { roughness: 0.9 });
    return {
      floor: [
        piece([solid(new SphereGeometry(0.15, 30, 22), wool), ...Array.from({ length: 9 }, (_, index) => solid(new TorusGeometry(0.147, 0.011, 8, 44), index % 2 ? light : wool, { turn: [index * 0.7, index * 1.1, 0] }))], { at: [0, 0.16, 0.56] }),
        ...[[[0.14, 0.02, 0.6], [0.3, 0.015, 0.66]], [[0.3, 0.015, 0.66], [0.42, 0.015, 0.56]], [[0.42, 0.015, 0.56], [0.56, 0.015, 0.62]]].map(([from, to]) => bone(from, to, 0.011, wool)),
      ],
    };
  },
};
