import { describe, expect, it } from "vitest";

import { densityGrid, directionShares, distanceShares } from "./swayMaps.js";

const at = (ap, ml) => ({ ap, ml, resultant: Math.hypot(ap, ml) });
const sum = (values) => values.reduce((total, value) => total + value, 0);

describe("sway maps", () => {
  it("puts the hottest cell where the samples are, front row first", () => {
    const grid = densityGrid([at(1.5, -1.5), at(1.5, -1.5), at(-1.5, 1.5)], 2, 8);
    expect(grid).toHaveLength(64);
    const hottest = grid.indexOf(1);
    expect(Math.floor(hottest / 8)).toBeLessThan(2);
    expect(hottest % 8).toBeLessThan(2);
  });

  it("counts the directions clockwise from the front", () => {
    const shares = directionShares([at(1, 0), at(1, 0), at(0, 1), at(-1, 0)]);
    expect(shares[0]).toBeCloseTo(0.5);
    expect(shares[4]).toBeCloseTo(0.25);
    expect(shares[8]).toBeCloseTo(0.25);
    expect(sum(shares)).toBeCloseTo(1);
  });

  it("shares the time between ten distances up to the largest", () => {
    const { max, shares } = distanceShares([at(0.1, 0), at(1, 0), at(2, 0), at(0, 2)]);
    expect(max).toBe(2);
    expect(shares[0]).toBeCloseTo(0.25);
    expect(shares[9]).toBeCloseTo(0.5);
    expect(sum(shares)).toBeCloseTo(1);
  });
});
