import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { landmarksForControl } from "../../../webcam/poseReplay.js";
import { calibrate, controlFromLandmarks } from "../engine/control.js";
import { DEFAULT_SHOULDERS, REST_HANDS } from "../engine/follower.js";
import { EXERCISE_IDS } from "../exerciseCatalog.js";
import { bend } from "./buddy.js";
import { PLAYER, fieldToWorld, readBody, restPosture } from "./bodyPose.js";
import { WORLDS_3D } from "./GameStage.js";
import { mirrorPosture } from "./postures.js";

const STANDING = { body: { x: 0, y: 0 }, hands: REST_HANDS, squatDepth: 0, footLifted: false, feetTogether: false, shoulders: DEFAULT_SHOULDERS };
const poseOf = (control) => landmarksForControl({ ...STANDING, ...control });
const rest = restPosture(poseOf());
const bodyOf = (control, aspect) => readBody(poseOf(control), rest, aspect);

describe("the 3D player", () => {
  it.each([4 / 3, 16 / 9, 3 / 4])("has its hands on a target when the engine says so, for a %f camera", (aspect) => {
    const pose = poseOf({ hands: { left: { x: -0.6, y: 0.5 }, right: { x: 0.4, y: 0.7 } } });
    const read = controlFromLandmarks(pose, calibrate(poseOf()));
    const body = readBody(pose, rest, aspect);
    for (const side of ["left", "right"]) {
      const target = fieldToWorld(read.hands[side], rest, aspect);
      expect(body.hands[side].x).toBeCloseTo(target.x, 2);
      expect(body.hands[side].y).toBeCloseTo(target.y, 2);
    }
  });

  it("stands at its own height, whatever the distance to the camera", () => {
    const { hips, legs } = mirrorPosture(bodyOf());
    expect(hips.y).toBeGreaterThan(PLAYER.hip - 0.05);
    expect(legs.Left.ankle.y).toBeCloseTo(PLAYER.ankle);
  });

  it("goes down in a squat with its feet on the board and its arms forward", () => {
    const standing = mirrorPosture(bodyOf());
    const squat = mirrorPosture(bodyOf({ squatDepth: 0.35 }));
    expect(squat.hips.y).toBeLessThan(standing.hips.y - 0.1);
    expect(squat.legs.Left.ankle.y).toBeCloseTo(PLAYER.ankle);
    expect(squat.arms.Left.tip.z).toBeGreaterThan(0.3);
  });

  it("lifts one foot only when the patient does", () => {
    const { legs } = mirrorPosture(bodyOf({ footLifted: true }));
    expect([legs.Left, legs.Right].filter((leg) => leg.ankle.y > PLAYER.ankle + 0.05)).toHaveLength(1);
  });

  it("is not drawn until shoulders and hips are seen", () => {
    expect(restPosture([])).toBeNull();
    expect(readBody([], rest)).toBeNull();
  });

  it("bends a limb to its pole and keeps the length of both bones", () => {
    const [a, b] = [new Vector3(0, 1, 0), new Vector3(0, 0.3, 0)];
    const middle = bend(a, b, 0.4, 0.4, new Vector3(0, 0, 1));
    expect(middle.distanceTo(a)).toBeCloseTo(0.4);
    expect(middle.distanceTo(b)).toBeCloseTo(0.4);
    expect(middle.z).toBeGreaterThan(0.1);
  });

  it("has a world for every exercise", () => {
    expect(Object.keys(WORLDS_3D).sort()).toEqual([...EXERCISE_IDS].sort());
  });
});
