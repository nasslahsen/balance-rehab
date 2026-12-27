import { describe, expect, it } from "vitest";

import { suggestLevel } from "./suggestLevel.js";

let day = 0;
const run = (difficulty, score, extra = {}) => ({ gameType: "reach_touch", difficulty, score, acquisitionMode: "webcam", createdAt: `2026-09-${String(++day).padStart(2, "0")}T10:00:00Z`, ...extra });

describe("suggestLevel", () => {
  it("uses the fallback level without measured runs of the exercise", () => {
    const others = [run("advanced", 90, { gameType: "path_following" }), run("advanced", 95, { acquisitionMode: "demo", gameType: "reach_touch" })];
    expect(suggestLevel(others, "reach_touch", "standard")).toEqual({ level: "standard", reason: "noHistory" });
  });

  it("moves up after two runs in a row at 78 or more at the current level", () => {
    expect(suggestLevel([run("intro", 80), run("intro", 78)], "reach_touch", "intro")).toMatchObject({ level: "standard", reason: "promote", from: "intro" });
  });

  it("does not move up when one of the two runs was at another level or under 78", () => {
    expect(suggestLevel([run("intro", 90), run("standard", 85)], "reach_touch", "intro")).toMatchObject({ level: "standard", reason: "stay", score: 85 });
    expect(suggestLevel([run("standard", 77), run("standard", 90)], "reach_touch", "intro")).toMatchObject({ level: "standard", reason: "stay" });
  });

  it("moves down after a run under 45, and stays at the lowest level", () => {
    expect(suggestLevel([run("standard", 80), run("standard", 44)], "reach_touch", "intro")).toMatchObject({ level: "intro", reason: "demote", score: 44 });
    expect(suggestLevel([run("intro", 30)], "reach_touch", "standard")).toMatchObject({ level: "intro", reason: "stay" });
  });

  it("stays at the highest level after two good advanced runs", () => {
    expect(suggestLevel([run("advanced", 90), run("advanced", 88)], "reach_touch", "intro")).toMatchObject({ level: "advanced", reason: "top" });
  });

  it("ignores simulated runs", () => {
    expect(suggestLevel([run("intro", 80), run("intro", 82), run("intro", 20, { acquisitionMode: "demo" })], "reach_touch", "intro")).toMatchObject({ level: "standard", reason: "promote" });
  });
});
