import { CylinderGeometry } from "three";

import { DRUM_BAND } from "./drumBand.js";
import { handSuccess, handTargets, lookAtTarget } from "./handTargets.js";
import { FOAM_WALLS } from "./foamWalls.js";
import { HUNGRY_CROCODILE } from "./hungryCrocodile.js";
import { PLAY, balloon, bush, groundRing, hills, paint, solid, tree } from "./kit.js";
import { PANCAKE_TOWER } from "./pancakeTower.js";
import { FLOOR, clouds, crowd, stand } from "./stands.js";

// The five standing games: the player faces the patient, on the board, and copies the movement.
// Each world has its look and a `build`, which returns what has to move.

export const MIRROR_WORLDS = {
  stability_challenge: PANCAKE_TOWER,

  balloon_pop: {
    sky: [[0, "#3FA9F5"], [0.5, "#9EDBFF"], [0.8, "#EAF8FF"]],
    fog: ["#DDF3FF", 9, 42],
    light: { sun: "#FFF6E6", strength: 2.1, sky: "#F0F9FF", ground: "#BFE8C4", at: [2.2, 4.4, 4] },
    shirt: "#FF7A45",
    success: handSuccess,
    look: lookAtTarget,
    host: { wear: "balloon", floor: -0.19 },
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
      const watch = crowd(scene, [[-2.5, -3.2, 3], [2.55, -3.2, 7], [-1.5, -3.7, 1], [1.55, -3.7, 5], [-3.5, -3.6, 9]]);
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

  reach_touch: DRUM_BAND,
  squat_trainer: FOAM_WALLS,
  single_leg_balance: HUNGRY_CROCODILE,
};
