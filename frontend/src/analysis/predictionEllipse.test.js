import { describe, expect, it } from "vitest";

import { ellipseOutline, predictionEllipse, predictionEllipseFactor } from "./predictionEllipse.js";

describe("predictionEllipseFactor", () => {
  it("matches the backend values: F tables and the chi-square limit", () => {
    expect(predictionEllipseFactor(4)).toBeCloseTo(71.25, 6);
    expect(predictionEllipseFactor(30)).toBeCloseTo(((2 * 29 * 31) / (30 * 28)) * 3.3404, 3);
    expect(predictionEllipseFactor(100_000)).toBeCloseTo(5.9915, 3);
  });
});

describe("predictionEllipse", () => {
  it("gives the closed-form area of the backend test case", () => {
    const ellipse = predictionEllipse([
      { ap: 1, ml: 0 },
      { ap: -1, ml: 0 },
      { ap: 0, ml: 1 },
      { ap: 0, ml: -1 },
    ]);
    expect(ellipse.area).toBeCloseTo((Math.PI * 71.25 * 2) / 3, 6);
    expect(Math.PI * ellipse.semiMajor * ellipse.semiMinor).toBeCloseTo(ellipse.area, 6);
  });

  it("orients the major axis along correlated sway", () => {
    const points = [-2, -1, 0, 1, 2].map((value, index) => ({ ap: value + (index % 2) * 0.1, ml: value }));
    const ellipse = predictionEllipse(points);
    expect(ellipse.angle).toBeCloseTo(Math.PI / 4, 1);
    expect(ellipse.semiMinor).toBeLessThan(ellipse.semiMajor / 10);
  });

  it("needs three points", () => {
    expect(predictionEllipse([{ ap: 0, ml: 0 }, { ap: 1, ml: 1 }])).toBeNull();
  });

  it("draws a closed outline on the ellipse", () => {
    const ellipse = { centerAp: 0, centerMl: 0, semiMajor: 2, semiMinor: 1, angle: 0 };
    const outline = ellipseOutline(ellipse, 8);
    expect(outline).toHaveLength(9);
    expect(outline[0].ml).toBeCloseTo(2);
    expect(outline.at(-1).ml).toBeCloseTo(outline[0].ml);
    outline.forEach((point) => expect((point.ml / 2) ** 2 + point.ap ** 2).toBeCloseTo(1));
  });
});
