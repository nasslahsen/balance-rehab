import { describe, expect, it } from "vitest";

import { landmarksForControl } from "../../../webcam/poseReplay.js";
import { DEFAULT_SHOULDERS, REST_HANDS } from "../engine/follower.js";
import { bend, figureJoints, restPosture } from "./character.js";

const STANDING = { body: { x: 0, y: 0 }, hands: REST_HANDS, squatDepth: 0, footLifted: false, feetTogether: false, shoulders: DEFAULT_SHOULDERS };
const jointsOf = (control, stage) => figureJoints(landmarksForControl({ ...STANDING, ...control }), restPosture(landmarksForControl(STANDING)), stage);

describe("the illustrated figure", () => {
  it.each([
    [1440, 900],
    [390, 585],
  ])("puts its hands where the exercise reads them on a %i x %i stage", (width, height) => {
    const hands = { left: { x: -0.6, y: 0.5 }, right: { x: 0.4, y: 0.7 } };
    const { arms } = jointsOf({ hands }, { width, height });
    for (const arm of arms) {
      expect(arm.hand.x).toBeCloseTo(((hands[arm.name].x + 1) / 2) * width, 0);
      expect(arm.hand.y).toBeCloseTo(((1 - hands[arm.name].y) / 2) * height, 0);
    }
  });

  it("keeps its feet on the ground in a squat and bends its knees outwards", () => {
    const stage = { width: 1200, height: 800 };
    const standing = jointsOf({}, stage);
    const squat = jointsOf({ squatDepth: 0.35 }, stage);
    expect(squat.legs[0].ankle.y).toBeCloseTo(standing.legs[0].ankle.y);
    expect(squat.hips.y).toBeGreaterThan(standing.hips.y + 40);
    expect(squat.legs[0].knee.x).toBeLessThan(standing.legs[0].knee.x);
    expect(squat.legs[1].knee.x).toBeGreaterThan(standing.legs[1].knee.x);
  });

  it("does not collapse when the patient leans towards the camera", () => {
    const stage = { width: 1200, height: 800 };
    const height = ({ hips, shoulders }) => hips.y - shoulders.y;
    expect(height(jointsOf({ body: { x: 0, y: -0.7 } }, stage))).toBeGreaterThan(height(jointsOf({}, stage)) * 0.85);
  });

  it("draws nothing until shoulders and hips are seen", () => {
    expect(restPosture([])).toBeNull();
    expect(figureJoints([], null, { width: 100, height: 100 })).toBeNull();
  });

  it("straightens a limb that cannot reach", () => {
    expect(bend({ x: 0, y: 0 }, { x: 0, y: 10 }, 3, 3, 1)).toEqual({ x: 0, y: 5 });
  });
});
