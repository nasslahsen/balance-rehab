import { describe, expect, it } from "vitest";

import { COLORS, SCORE_BAND_COLORS, STATUS_COLORS, TOKENS, scoreColor } from "./palette.js";

describe("clinical palette", () => {
  it("maps scores to their bands, low to high", () => {
    expect(scoreColor(null)).toBe(COLORS.slate);
    expect(scoreColor(20)).toBe(COLORS.red);
    expect(scoreColor(50)).toBe(COLORS.orange);
    expect(scoreColor(70)).toBe(COLORS.yellow);
    expect(scoreColor(84.9)).toBe(SCORE_BAND_COLORS[3]);
    expect(scoreColor(85)).toBe(COLORS.green);
    expect(scoreColor(100)).toBe(COLORS.green);
  });

  it("never uses the accent teal for a clinical state", () => {
    const stateColors = [...Object.values(STATUS_COLORS), ...SCORE_BAND_COLORS, TOKENS.improving, TOKENS.stable, TOKENS.followUp, TOKENS.declining];
    expect(stateColors).not.toContain(TOKENS.accent);
  });
});
