import { describe, expect, it } from "vitest";

import { measureRatio, visitBoardTrials } from "./visitTrials.js";

const trial = (id, testType, visualCondition, minute, overrides = {}) => ({
  id,
  patientId: 7,
  testType,
  visualCondition,
  createdAt: `2026-09-30T10:${String(minute).padStart(2, "0")}:00Z`,
  results: { acquisitionMode: "board", boardStabilityScore: 80, ellipseArea95: 2 },
  ...overrides,
});

const stableOpen = trial(1, "static", "eyes_open", 0);
const stableClosed = trial(2, "static", "eyes_closed", 5);
const unstableOpen = trial(3, "dynamic", "eyes_open", 10);

describe("visitBoardTrials", () => {
  it("gathers one trial per protocol, whichever trial the report is for", () => {
    const sessions = [unstableOpen, stableClosed, stableOpen];
    for (const session of sessions) {
      expect(visitBoardTrials(session, sessions)).toEqual({ static_eyes_open: stableOpen, static_eyes_closed: stableClosed, dynamic_eyes_open: unstableOpen });
    }
  });

  it("keeps the reported trial for its own protocol and the nearest one for the others", () => {
    const repeat = trial(4, "static", "eyes_open", 6);
    const later = trial(5, "static", "eyes_closed", 40);
    const trials = visitBoardTrials(stableOpen, [repeat, later, stableClosed, stableOpen]);
    expect(trials.static_eyes_open.id).toBe(1);
    expect(trials.static_eyes_closed.id).toBe(2);
  });

  it("works for a trial that has not been saved yet", () => {
    const unsaved = { ...stableClosed, id: undefined };
    expect(visitBoardTrials(unsaved, [stableOpen]).static_eyes_closed).toBe(unsaved);
  });

  it("ignores other patients, other visits, simulated and webcam-only trials", () => {
    const unrelated = [
      trial(6, "static", "eyes_closed", 5, { patientId: 8 }),
      trial(7, "static", "eyes_closed", 5, { createdAt: "2026-09-27T10:00:00Z" }),
      trial(8, "static", "eyes_closed", 5, { results: { acquisitionMode: "demo", boardStabilityScore: 80, ellipseArea95: 2 } }),
      trial(9, "static", "eyes_closed", 5, { results: { acquisitionMode: "webcam", boardStabilityScore: null, ellipseArea95: null } }),
    ];
    expect(visitBoardTrials(stableOpen, unrelated)).toBeNull();
  });
});

describe("measureRatio", () => {
  it("divides the second trial by the first, and is empty when a trial or its measure is missing", () => {
    const wider = trial(10, "static", "eyes_closed", 5, { results: { ellipseArea95: 5 } });
    expect(measureRatio(stableOpen, wider, "ellipseArea95")).toBeCloseTo(2.5);
    expect(measureRatio(stableOpen, undefined, "ellipseArea95")).toBeNull();
    expect(measureRatio(stableOpen, wider, "swayVelocity")).toBeNull();
  });
});
