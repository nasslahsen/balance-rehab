import { describe, expect, it } from "vitest";

import { groupVisits, recordedProtocols, trialWithChange, visitRomberg } from "./visits.js";

const trial = (id, day, testType, visualCondition, totalScore, extra = {}) => ({
  id,
  patientId: 1,
  createdAt: `2026-09-${String(day).padStart(2, "0")}T10:0${id % 10}:00`,
  testType,
  visualCondition,
  acquisitionMode: "board",
  totalScore,
  results: {},
  ...extra,
});

describe("visits", () => {
  const sessions = [
    trial(1, 1, "static", "eyes_open", 60, { results: { ellipseArea95: 4, swayVelocity: 1 } }),
    trial(2, 1, "static", "eyes_closed", 50, { results: { ellipseArea95: 10, swayVelocity: 2 } }),
    trial(3, 8, "static", "eyes_open", 70),
    trial(4, 8, "dynamic", "eyes_open", 40),
    trial(5, 8, "static", "eyes_open", 99, { acquisitionMode: "demo" }),
  ];

  it("groups one patient's trials of a day into one visit and leaves simulated trials out", () => {
    const visits = groupVisits(sessions);
    expect(visits).toHaveLength(2);
    expect(Object.keys(visits[0].trials)).toEqual(["static_eyes_open", "static_eyes_closed"]);
    expect(visits[1].trials.static_eyes_open.totalScore).toBe(70);
  });

  it("compares a protocol only with its own earlier trials", () => {
    const visits = groupVisits(sessions);
    expect(trialWithChange(visits, 1, "static_eyes_open").change).toBe(10);
    expect(trialWithChange(visits, 1, "dynamic_eyes_open").change).toBeNull();
    expect(recordedProtocols(visits).map((protocol) => protocol.id)).toEqual(["static_eyes_open", "static_eyes_closed", "dynamic_eyes_open"]);
  });

  it("gives the Romberg quotients of a visit with both vision conditions", () => {
    const [first, second] = groupVisits(sessions);
    expect(visitRomberg(first)).toMatchObject({ area: 2.5, velocity: 2 });
    expect(visitRomberg(second)).toBeNull();
  });
});
