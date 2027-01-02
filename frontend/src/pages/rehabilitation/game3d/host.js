import { CylinderGeometry, Group, MathUtils, TorusGeometry, Vector3 } from "three";

import { solid } from "./kit.js";
import { Tabby } from "./tabby.js";

// Silver, the host of every game. He greets the player, cheers for every success and encourages when
// one takes a while. In between he only sits and watches, so that he never draws the eye.

const JOY = 1.4;
const GREETING = 2.6;
const PATIENCE = 9;
const WAVE = 2.2;
// How each success looks, in turn.
const CHEERS = [
  { mood: "bliss", lift: 1 },
  { mood: "open", tongue: true, lift: 1 },
  { mood: "wow", ears: "tall", lift: 0.7 },
  { mood: "bliss", tongue: true, lift: 1 },
];
// What the paws do in an outfit that keeps them busy.
const BUSY = { drummer: "drum", gym: "press", balloon: "bat" };

/** Follows a game and says how Silver sits at each moment. */
export function createHosting(wear = null) {
  let before = 0;
  let joy = 0;
  let count = 0;
  let quiet = 0;
  return ({ hits, elapsed, dt }) => {
    if (hits < before) count = 0;
    if (hits > before) {
      joy = JOY;
      count += 1;
      quiet = 0;
    }
    before = hits;
    joy = Math.max(0, joy - dt);
    quiet = elapsed > 0 ? quiet + dt : 0;
    if (joy > 0) {
      const { lift, ...face } = CHEERS[count % CHEERS.length];
      const share = MathUtils.clamp(Math.min(joy * 4, (JOY - joy) * 7), 0, 1);
      return { ...face, wear, [BUSY[wear] ?? "cheer"]: lift * share, hop: Math.abs(Math.sin((JOY - joy) * 7)) * 0.22 * share };
    }
    if (elapsed < GREETING) return { mood: "open", wear, wave: MathUtils.clamp((GREETING - elapsed) * 3, 0, 1) };
    if (quiet > PATIENCE) {
      // A friendly wave: keep going.
      const left = quiet - PATIENCE;
      if (left > WAVE) quiet = 0;
      return { mood: "open", wear, wave: MathUtils.clamp(Math.min(left, WAVE - left) * 4, 0, 1) };
    }
    return { mood: "open", wear };
  };
}

// Where he stands in the picture, from -1 to 1, clear of the hint and the buttons.
const SPOT = { x: 0.96, foot: -0.7 };
const HEIGHT = 0.5;
const TALL = 1.5;
const WIDE = 1.15;

/** Silver on a little stage of his own, always in the lower right corner of the picture. */
export class Host {
  constructor({ wear = null, floor = -0.13, leg = 0 } = {}) {
    this.floor = floor;
    this.hosting = createHosting(wear);
    this.cat = new Tabby();
    this.object = new Group();
    this.object.add(
      this.cat.object,
      solid(new CylinderGeometry(0.5, 0.5, 0.1, 48), "#FFFFFF", { at: [0, -0.05, 0] }),
      solid(new CylinderGeometry(0.46, 0.5, 0.2, 48), "#FF7A45", { at: [0, -0.2, 0] }),
      solid(new TorusGeometry(0.5, 0.03, 12, 48), "#FFC93C", { at: [0, -0.3, 0], turn: [Math.PI / 2, 0, 0] }),
    );
    if (leg) this.object.add(solid(new CylinderGeometry(0.1, 0.1, leg, 24), "#FFFFFF", { at: [0, -0.3 - leg / 2, 0] }));
  }

  /** Keeps his place and his size in the picture, whatever its shape. */
  place(camera) {
    const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const height = Math.min(HEIGHT, 0.56 * camera.aspect);
    const x = SPOT.x - ((height / TALL) * WIDE) / 2 / camera.aspect;
    const ray = new Vector3(x, SPOT.foot, 0.5).unproject(camera).sub(camera.position).normalize();
    const reach = ray.y < 0 ? Math.min(40, (this.floor - camera.position.y) / ray.y) : 40;
    this.object.position.copy(camera.position).addScaledVector(ray, reach);
    const depth = reach * ray.dot(camera.getWorldDirection(new Vector3()));
    const scale = (height * depth * tangent) / TALL;
    this.object.scale.setScalar(scale);
    this.object.position.y += 0.3 * scale;
    // Towards the camera, and a little towards the player.
    this.object.rotation.y = Math.atan2(camera.position.x - this.object.position.x, camera.position.z - this.object.position.z) - 0.22;
  }

  update(state) {
    this.cat.pose(this.hosting(state), state.time);
  }
}
