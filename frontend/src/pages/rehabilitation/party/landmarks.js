import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { candle, strawberry } from "../game3d/cakeIcing.js";
import { cymbal, drum } from "../game3d/drumBand.js";
import { makeWall } from "../game3d/foamWalls.js";
import { crocodile } from "../game3d/hungryCrocodile.js";
import { balanceBoard, balloon, glow, groundDisc, paint, solid } from "../game3d/kit.js";
import { THICK, pancake, topping } from "../game3d/pancakeTower.js";
import { iceShape, penguin } from "../game3d/penguinIceberg.js";

// A small model of every mini game, which stands beside its spaces on the board. Each is about 1.5
// wide, stands on y = 0 and looks towards +z.

const BLUE = "#37B8EE";
const put = (group, child, at, size = 1, turn = 0) => {
  child.position.set(...at);
  child.scale.setScalar(size);
  child.rotation.y = turn;
  group.add(child);
  return child;
};

const BUILD = {
  stability_challenge(group, random) {
    group.add(solid(new RoundedBoxGeometry(0.95, 0.42, 0.45, 4, 0.05), "#FF7A45", { at: [0, 0.21, 0] }));
    for (let index = 0; index < 7; index += 1) put(group, pancake(random), [Math.sin(index * 1.7) * 0.02, 0.45 + index * THICK, 0]);
    put(group, topping(), [0, 0.43 + 7 * THICK, 0]);
  },
  weight_shift_trainer(group) {
    group.add(groundDisc(1.05, paint(BLUE, { roughness: 0.3 })));
    group.children[0].position.y = 0.02;
    put(group, iceShape(0.85, "#E6F4FB", 0.5), [0, 0.3, 0]);
    put(group, penguin(1).group, [-0.3, 0.3, 0.1], 1, 0.3);
    put(group, penguin(1).group, [0.25, 0.3, -0.15], 1.15, -0.2);
    put(group, penguin(1).group, [0.4, 0.3, 0.35], 0.75, -0.5);
  },
  path_following(group, random) {
    group.add(solid(new CylinderGeometry(0.95, 0.85, 0.06, 50), "#5AB8EC", { at: [0, 0.05, 0] }));
    group.add(solid(new CylinderGeometry(0.78, 0.78, 0.5, 50), "#F2C078", { at: [0, 0.32, 0] }), solid(new CylinderGeometry(0.785, 0.785, 0.1, 50), "#FF8FA8", { at: [0, 0.3, 0] }));
    group.add(solid(new CylinderGeometry(0.81, 0.81, 0.12, 50), "#FFF3E2", { at: [0, 0.6, 0] }));
    for (let index = 0; index < 11; index += 1) {
      const angle = (index / 11) * Math.PI * 2;
      const length = 0.06 + random() * 0.12;
      group.add(solid(new CapsuleGeometry(0.11, length, 6, 12), "#FFF3E2", { at: [Math.sin(angle) * 0.73, 0.55 - length / 2, Math.cos(angle) * 0.73] }));
      if (index % 2) put(group, strawberry(), [Math.sin(angle) * 0.6, 0.65, Math.cos(angle) * 0.6], 0.8);
    }
    for (const [x, color] of [[-0.22, "#5AB8EC"], [0, "#FFC93C"], [0.22, "#62C77A"]]) put(group, candle(color).group, [x, 0.65, 0], 0.75);
  },
  balance_maze(group) {
    group.add(solid(new RoundedBoxGeometry(1.9, 0.05, 1.3, 3, 0.02), "#8ED3F4", { at: [0, 0.03, 0] }));
    const robot = new Group();
    robot.add(solid(new CylinderGeometry(0.5, 0.5, 0.16, 50), paint("#FFFFFF", { roughness: 0.3 }), { at: [0, 0.14, 0] }), solid(new TorusGeometry(0.5, 0.03, 10, 50), paint("#2F3E63"), { at: [0, 0.12, 0], turn: [Math.PI / 2, 0, 0] }));
    for (const side of [-1, 1]) robot.add(solid(new CapsuleGeometry(0.03, 0.05, 6, 10), glow("#36D0F0", 0.9), { at: [side * 0.11, 0.17, 0.49], cast: false }));
    put(robot, balanceBoard(0.36), [0, 0.26, 0]);
    put(group, robot, [-0.3, 0, 0.05], 1, 0.35);
    for (const [x, y, z, color, turn] of [[0.62, 0.2, -0.3, "#FF7A6B", 0.3], [0.62, 0.5, -0.3, "#FFC93C", 0.8], [0.3, 0.2, -0.5, "#62C77A", 0.1], [0.75, 0.2, 0.15, "#B69CF0", 0.6]]) group.add(solid(new RoundedBoxGeometry(0.3, 0.3, 0.3, 3, 0.05), color, { at: [x, y, z], turn: [0, turn, 0] }));
  },
  reach_touch(group) {
    group.add(solid(new CylinderGeometry(1, 1.05, 0.12, 50), "#F7C98B", { at: [0, 0.06, 0] }));
    ["#FFC93C", "#FF6F91"].forEach((color, index) => group.add(solid(new TorusGeometry(0.72 + index * 0.17, 0.09, 14, 50, Math.PI), color, { at: [0, 0.12, -0.45 - index * 0.06] })));
    const bass = put(group, drum(0.34, "#5AB8EC"), [0, 0.48, 0.1]);
    bass.rotation.x = -0.1;
    for (const side of [-1, 1]) {
      group.add(solid(new CylinderGeometry(0.018, 0.018, 0.8, 10), "#FFFFFF", { at: [side * 0.52, 0.5, 0] }));
      const plate = put(group, cymbal(0.24), [side * 0.52, 0.9, 0]);
      plate.rotation.x = -1.15;
    }
  },
  balloon_pop(group) {
    [[-0.4, 1.15, 0, "#FF7A45"], [0.38, 1.25, 0.05, "#36A8F0"], [0, 1.6, -0.1, "#FFC93C"], [0.02, 0.95, 0.15, "#FF6F91"]].forEach(([x, y, z, color]) => {
      group.add(solid(new CylinderGeometry(0.008, 0.008, y, 6), "#FFFFFF", { at: [x / 2, y / 2, z / 2], turn: [0, 0, -x / y] }));
      put(group, balloon(0.3, color), [x, y, z]);
    });
    group.add(solid(new RoundedBoxGeometry(0.5, 0.3, 0.5, 4, 0.06), "#FFFFFF", { at: [0, 0.15, 0] }), solid(new BoxGeometry(0.1, 0.31, 0.51), "#FF7A45", { at: [0, 0.155, 0] }));
  },
  squat_trainer(group) {
    group.add(solid(new RoundedBoxGeometry(2, 0.12, 1.1, 3, 0.04), BLUE, { at: [0, 0.06, 0] }), solid(new RoundedBoxGeometry(1.1, 0.16, 1.2, 3, 0.04), "#FFFFFF", { at: [0, 0.08, 0] }));
    const wall = makeWall(0.25);
    wall.foam.color.set("#FF6F91");
    put(group, wall.group, [0, 0.18, -0.1], 0.5);
  },
  single_leg_balance(group) {
    group.add(groundDisc(1.05, paint(BLUE, { roughness: 0.3 })));
    group.children[0].position.y = 0.02;
    const croc = crocodile();
    croc.upper.rotation.x = -0.5;
    put(group, croc.group, [-0.25, 0.1, -0.1], 0.95, 0.75);
    group.add(solid(new CylinderGeometry(0.2, 0.24, 0.4, 24), "#C58B5A", { at: [0.68, 0.2, 0.4] }));
    put(group, balanceBoard(0.3), [0.68, 0.43, 0.4]);
  },
  obstacle_avoidance(group) {
    group.add(solid(new RoundedBoxGeometry(1.5, 0.05, 1.9, 3, 0.02), paint(BLUE, { roughness: 0.3 }), { at: [0, 0.03, 0] }));
    for (const [x, length, z] of [[-0.45, 0.5, -0.35], [0.56, 0.28, -0.35], [-0.56, 0.28, 0.5], [0.42, 0.56, 0.5]]) group.add(solid(new CapsuleGeometry(0.11, length, 8, 18), "#B9733F", { at: [x, 0.14, z], turn: [0, 0, Math.PI / 2] }));
    group.add(solid(new CapsuleGeometry(0.17, 0.62, 10, 24), "#FF7A45", { at: [0.02, 0.13, 0.12], turn: [Math.PI / 2, 0, 0.3], size: [1, 1, 0.4] }));
    for (const x of [0.2, -0.1]) group.add(solid(new CylinderGeometry(0.014, 0.014, 0.6, 8), "#FFFFFF", { at: [x + 0.1, 0.35, -0.35] }), solid(new BoxGeometry(0.16, 0.1, 0.012), "#62C77A", { at: [x + 0.18, 0.6, -0.35] }));
  },
};

export function landmark(id, random) {
  const group = new Group();
  BUILD[id](group, random);
  return group;
}
