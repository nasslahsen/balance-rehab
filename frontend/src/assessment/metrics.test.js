import { describe, expect, it } from "vitest";

import { buildResults, compositeScore, stabilityFromSway } from "./metrics.js";

const sample = (t, ap, ml) => ({ t, ap, ml });

describe("buildResults (mirrors backend/app/services/board_metrics.py)", () => {
  it("computes path length, mean velocity and the prediction-ellipse area", () => {
    const results = buildResults({
      acquisitionMode: "board",
      sensorSamples: [sample(0, 1, 0), sample(0.2, -1, 0), sample(0.4, 0, 1), sample(0.6, 0, -1)],
    });
    expect(results.pathLength).toBeCloseTo(2 + Math.SQRT2 + 2, 2);
    expect(results.swayVelocity).toBeCloseTo((4 + Math.SQRT2) / 0.6, 2);
    expect(results.ellipseArea95).toBeCloseTo(149.23, 2);
  });

  it("keeps packets with an invalid sensor out of the signal but counts them in sensor quality", () => {
    const results = buildResults({
      acquisitionMode: "board",
      sensorSamples: [sample(0, 0, 0), sample(0.2, 1, 0), sample(0.4, null, null), sample(0.6, 0, 1)],
    });
    expect(results.sensorQuality).toBe(75);
    expect(results.pathLength).toBeCloseTo(1 + Math.SQRT2, 2);
  });

  it("counts instability events with hysteresis", () => {
    // Around a zero mean: stability 60 (event), 68 (still in event), 75 (recovered), 60 (second event), 93.
    const results = buildResults({
      acquisitionMode: "board",
      sensorSamples: [4, -3.2, 2.5, -4, 0.7].map((ap, index) => sample(index * 0.2, ap, 0)),
    });
    expect(results.instabilityEvents).toBe(2);
  });

  it("measures sway from the trial's mean position, whatever the zeroed baseline", () => {
    const trial = [
      [0.5, 0],
      [-0.5, 0.4],
      [0.2, -0.4],
      [-0.2, 0],
    ];
    const centered = buildResults({ acquisitionMode: "board", sensorSamples: trial.map(([ap, ml], index) => sample(index * 0.2, ap, ml)) });
    const offset = buildResults({ acquisitionMode: "board", sensorSamples: trial.map(([ap, ml], index) => sample(index * 0.2, ap + 3, ml - 2)) });
    for (const key of ["boardStabilityScore", "meanResultantSway", "meanSwayAp", "maxResultantSway", "ellipseArea95", "swayVelocity", "instabilityEvents"]) {
      expect(offset[key]).toBe(centered[key]);
    }
    expect(centered.meanResultantSway).toBeLessThan(0.5);
  });

  it("reports no board indicators without board samples", () => {
    const results = buildResults({ acquisitionMode: "webcam", postureSamples: [{ posture: 80, trunkInclination: 3 }] });
    expect(results.availableMetrics).toEqual({ board: false, posture: true });
    expect(results.ellipseArea95).toBeNull();
    expect(results.totalBalanceScore).toBe(80);
  });
});

describe("scores", () => {
  it("penalises 10 points per centimetre of resultant sway", () => {
    expect(stabilityFromSway(3, 4)).toBe(50);
    expect(stabilityFromSway(30, 40)).toBe(0);
  });

  it("weights board 0.6 and posture 0.4", () => {
    expect(compositeScore(80, 60)).toBe(72);
    expect(compositeScore(null, 60)).toBe(60);
  });
});
