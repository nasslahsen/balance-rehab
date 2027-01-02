import { Color, DirectionalLight, Fog, Group, HemisphereLight, PCFSoftShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";

import { PLAY } from "../../../clinical/palette.js";
import { readBody, restPosture } from "./bodyPose.js";
import { Buddy, PEOPLE } from "./buddy.js";
import { Host } from "./host.js";
import { Bursts, dice, skyTexture } from "./kit.js";
import { MIRROR_WORLDS } from "./mirrorWorlds.js";
import { mirrorPosture, riderPosture } from "./postures.js";
import { ground } from "./course.js";
import { RIDE_WORLDS } from "./rideWorlds.js";

// One exercise drawn in 3D: its world, the player, the light and the camera. It draws whatever it
// is given and keeps no clock of its own, so a run can also be drawn frame by frame for a film.

export const WORLDS_3D = { ...MIRROR_WORLDS, ...RIDE_WORLDS };
const HAND_GAMES = new Set(["reach_touch", "balloon_pop"]);
// Pose results arrive about ten times a second; the player glides between them.
const SMOOTHING_SECONDS = 0.07;
const TRACKED = [11, 12, 15, 16, 19, 20, 23, 24, 27, 28];
// The panels over the picture cover about this much of its top.
const HEADROOM = 0.8;
// And the hint for the patient this much of its foot.
const FOOTROOM = 0.76;
const MIRROR_FRAME = [[-0.98, 0.1], [0.98, 0.1], [0, -0.16], [-0.5, 1.9], [0.5, 1.9]].map(([x, y]) => new Vector3(x, y, 0));
const PORTRAIT_FRAME = [[-0.5, 0.05], [0.5, 0.05], [0, 1.78], [0, -0.12]].map(([x, y]) => new Vector3(x, y, 0));

function glide(current, target, share) {
  if (!current) return target.map((point) => (point ? { ...point } : point));
  for (const index of TRACKED) {
    const to = target[index];
    if (!to) continue;
    const from = current[index] ?? to;
    current[index] = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, visibility: to.visibility };
  }
  return current;
}

export class GameStage {
  /** `portrait` draws only the player, on a transparent ground, for the small mirror. */
  constructor(canvas, { exerciseId, portrait = false, look = {} }) {
    this.world = portrait ? { light: { sun: "#FFF4E2", strength: 2.4, sky: "#EAF5FF", ground: "#C9B3A0", at: [1.5, 3, 3] }, build: () => () => {} } : (WORLDS_3D[exerciseId] ?? WORLDS_3D.stability_challenge);
    this.portrait = portrait;
    this.ride = !portrait && Boolean(this.world.place);
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: portrait, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(this.ride ? 32 : 24, 1, 0.1, 90);
    if (this.world.sky) this.scene.background = skyTexture(this.world.sky);
    if (this.world.fog) this.scene.fog = new Fog(new Color(this.world.fog[0]), this.world.fog[1] + 8, this.world.fog[2] + 8);
    this.light(this.world.light);

    this.player = new Buddy({
      ...PEOPLE[0],
      shirt: look.shirt ?? this.world.shirt ?? "#FF7A45",
      leggings: look.leggings ?? this.world.leggings,
      tail: this.world.tail,
      hands: HAND_GAMES.has(exerciseId) ? { left: PLAY.left, right: PLAY.right } : null,
    });
    this.rider = new Group();
    this.rider.add(this.player.object);
    if (this.ride) {
      this.rider.scale.setScalar(this.world.size);
      this.player.object.rotation.y = Math.PI;
    }
    this.scene.add(this.rider);
    this.updateWorld = this.world.build({ scene: this.scene, random: dice(7), rider: this.rider, player: this.player });
    this.host = !portrait && this.world.host ? new Host(this.world.host) : null;
    if (this.host) this.scene.add(this.host.object);
    this.bursts = new Bursts(this.scene);
    this.pose = null;
    this.rest = null;
    this.hits = 0;
    this.view = null;
    this.steer = { x: 0, y: 0, speed: 0, ahead: 0, at: null };
    this.size = { width: 0, height: 0 };
  }

  light({ sun, strength, sky, ground: below, at }) {
    this.scene.add(new HemisphereLight(sky, new Color(below).lerp(new Color("#FFFFFF"), 0.6), 1.85));
    const key = new DirectionalLight(sun, strength);
    const reach = this.ride ? 6.5 : 2.6;
    key.position.set(...at).multiplyScalar(this.ride ? 1.6 : 1.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 30 });
    key.shadow.normalBias = this.ride ? 0.03 : 0.012;
    key.shadow.radius = 5;
    const rim = new DirectionalLight("#DCEBFF", 1.3);
    rim.position.set(-at[0], at[1], -at[2]);
    // A soft light from the camera, so that the face never falls into shadow.
    const front = new DirectionalLight("#FFFFFF", 1);
    front.position.set(0, 2, 8);
    this.scene.add(key, rim, front);
  }

  resize(width, height, ratio = 1) {
    if (!width || !height || (this.size.width === width && this.size.height === height && this.size.ratio === ratio)) return;
    this.size = { width, height, ratio };
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.frameCamera();
  }

  /** Moves the camera back along its line of sight until everything that matters is in the picture. */
  frameCamera() {
    const { camera, world } = this;
    const points = this.portrait ? PORTRAIT_FRAME : (world.frame ?? MIRROR_FRAME);
    const target = world.look?.isVector3 ? world.look : new Vector3(0, this.ride ? 0.1 : 0.9, 0);
    const pitch = world.pitch ?? 0.07;
    const sight = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const top = this.portrait ? 0.96 : HEADROOM;
    const foot = this.portrait ? 0.96 : FOOTROOM;
    const fits = (distance, shift) => {
      camera.position.copy(target).addScaledVector(sight, distance);
      camera.position.y += shift;
      camera.lookAt(target.x, target.y + shift, target.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      const seen = points.map((point) => point.clone().project(camera));
      return { left: Math.min(...seen.map((p) => p.x)), right: Math.max(...seen.map((p) => p.x)), low: Math.min(...seen.map((p) => p.y)), high: Math.max(...seen.map((p) => p.y)) };
    };
    let [near, far] = [2, 60];
    let shift = 0;
    for (let round = 0; round < 24; round += 1) {
      const distance = (near + far) / 2;
      const box = fits(distance, shift);
      if (box.right <= 0.96 && box.left >= -0.96 && box.high - box.low <= top + foot) far = distance;
      else near = distance;
    }
    // Then up or down, to leave the top for the panels.
    for (let round = 0; round < 6; round += 1) {
      const box = fits(far, shift);
      const spare = top + foot - (box.high - box.low);
      shift += ((box.low + foot - spare * 0.4) * far * Math.tan(((camera.fov / 2) * Math.PI) / 180)) / 1;
    }
    fits(far, shift);
    this.host?.place(camera);
    this.halfWidth = far * Math.tan(((camera.fov / 2) * Math.PI) / 180) * camera.aspect;
  }

  /**
   * Draws one moment: the landmarks with the shape of their image, the engine's view, the number
   * of successes so far, the clock of the run and the clock of the picture, in seconds.
   */
  draw({ landmarks, aspect, view = null, hits = 0, elapsed = 0, time = 0, dt = 1 / 60 }) {
    if (landmarks?.length) {
      this.pose = glide(this.pose, landmarks, 1 - Math.exp(-dt / SMOOTHING_SECONDS));
      this.rest ??= restPosture(landmarks);
    }
    const body = this.pose && this.rest ? readBody(this.pose, this.rest, aspect) : null;
    const state = { view, body, rest: this.rest ?? { scale: 2.23, ankleY: 0.9 }, aspect, elapsed, time, dt, halfWidth: this.halfWidth, steer: this.steer };
    const posture = this.ride ? this.ridePosture(state) : body ? mirrorPosture(body, { time, look: this.world.look?.isVector3 ? null : this.world.look?.(state), active: HAND_GAMES.has(view?.exerciseId) || Boolean(view?.targets) }) : null;
    this.rider.visible = Boolean(posture);
    if (posture && !this.ride) this.world.adapt?.(posture, state);
    if (posture) this.player.pose(posture, dt, time);
    state.posture = posture;
    state.rider = this.ride ? this.rider.position : null;
    state.hits = hits;
    this.updateWorld(state);
    this.host?.update(state);
    if (hits > this.hits && view) {
      this.player.cheer();
      const burst = this.world.success?.(this.view, view, state);
      if (burst) this.bursts.add(burst.point, this.ride ? 1.7 : 1, burst.color);
    }
    this.hits = hits;
    this.view = view;
    this.bursts.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** In the steered games the player stands on the board that the patient steers. */
  ridePosture({ view, dt, time }) {
    const { steer, world, rider } = this;
    const toWorld = world.toWorld ?? ground;
    const point = (view && world.place(view)) ?? { x: steer.x, y: steer.y };
    const share = 1 - Math.exp(-dt / 0.09);
    const before = { x: steer.x, y: steer.y };
    steer.x += (point.x - steer.x) * share;
    steer.y += (point.y - steer.y) * share;
    const ease = 1 - Math.exp(-dt / 0.16);
    steer.speed += ((steer.x - before.x) / dt - steer.speed) * ease;
    steer.ahead += ((steer.y - before.y) / dt - steer.ahead) * ease;
    rider.position.copy(toWorld(steer)).add(new Vector3(0, world.hold ? 0 : 0.1 + 0.02 * Math.sin(time * 2.2), 0));
    const lean = Math.max(-1, Math.min(1, steer.x * 0.55 + steer.speed * 1.2));
    const ahead = Math.max(-1, Math.min(1, steer.y * 0.55 + steer.ahead * 1.2));
    rider.rotation.set(-ahead * 0.16, -lean * (world.hold ? 0.16 : 0.3), -lean * 0.17, "YXZ");
    return riderPosture({ lean, ahead, speed: Math.hypot(steer.speed, steer.ahead), time, hold: world.hold?.(this.player) ?? null });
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
