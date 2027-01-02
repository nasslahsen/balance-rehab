import { describe, expect, it } from "vitest";

import { createHosting } from "./host.js";

const run = (hosting, seconds, { from = 0, hits = 0 } = {}) => {
  let pose = null;
  for (let t = 0; t < seconds; t += 0.05) pose = hosting({ hits, elapsed: from + t, dt: 0.05 });
  return pose;
};

describe("Silver, the host of the games", () => {
  it("greets the player, then sits still", () => {
    const hosting = createHosting();
    expect(run(hosting, 1).wave).toBe(1);
    const resting = run(hosting, 4, { from: 1 });
    expect(resting.wave ?? 0).toBe(0);
    expect(resting.hop ?? 0).toBe(0);
  });

  it("cheers for a success, and calms down", () => {
    const hosting = createHosting();
    run(hosting, 4);
    expect(run(hosting, 0.6, { from: 4, hits: 1 }).cheer).toBeGreaterThan(0.5);
    expect(run(hosting, 2, { from: 4.6, hits: 1 }).cheer).toBeUndefined();
  });

  it("plays his own instrument in the drum game", () => {
    const hosting = createHosting("drummer");
    run(hosting, 4);
    expect(run(hosting, 0.6, { from: 4, hits: 1 }).drum).toBeGreaterThan(0.5);
  });

  it("waves when a success takes a while", () => {
    const hosting = createHosting();
    expect(run(hosting, 10.2).wave).toBe(1);
  });
});
