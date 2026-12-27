import { describe, expect, it } from "vitest";

import { rombergQuotients } from "./romberg.js";

const trial = (overrides) => ({
  id: 1,
  patientId: 7,
  testType: "static",
  visualCondition: "eyes_open",
  createdAt: "2026-09-30T10:00:00Z",
  results: { acquisitionMode: "board", ellipseArea95: 2, swayVelocity: 0.5 },
  ...overrides,
});

describe("rombergQuotients", () => {
  const eyesOpen = trial({});
  const eyesClosed = trial({
    id: 2,
    visualCondition: "eyes_closed",
    createdAt: "2026-09-30T10:05:00Z",
    results: { acquisitionMode: "board", ellipseArea95: 5, swayVelocity: 0.8 },
  });

  it("divides eyes closed by eyes open, whichever trial is the current one", () => {
    for (const [current, others] of [
      [eyesClosed, [eyesOpen]],
      [eyesOpen, [eyesClosed]],
    ]) {
      const romberg = rombergQuotients(current, others);
      expect(romberg.area).toBeCloseTo(2.5);
      expect(romberg.velocity).toBeCloseTo(1.6);
    }
  });

  it("picks the nearest opposite-vision trial of the same visit", () => {
    const earlier = trial({ id: 3, createdAt: "2026-09-30T08:00:00Z", results: { acquisitionMode: "board", ellipseArea95: 10, swayVelocity: 1 } });
    expect(rombergQuotients(eyesClosed, [earlier, eyesOpen]).partner.id).toBe(1);
  });

  it("ignores other patients, other test types, other visits and simulated recordings", () => {
    const unrelated = [
      trial({ id: 4, patientId: 8 }),
      trial({ id: 5, testType: "dynamic" }),
      trial({ id: 6, createdAt: "2026-09-28T10:00:00Z" }),
      trial({ id: 7, results: { acquisitionMode: "demo", ellipseArea95: 2, swayVelocity: 0.5 } }),
      trial({ id: 8, visualCondition: "eyes_closed" }),
    ];
    expect(rombergQuotients(eyesClosed, unrelated)).toBeNull();
  });

  it("leaves a quotient empty when a trial lacks the measure", () => {
    const webcamOnly = trial({ results: { acquisitionMode: "board", ellipseArea95: null, swayVelocity: 0.4 } });
    const romberg = rombergQuotients(eyesClosed, [webcamOnly]);
    expect(romberg.area).toBeNull();
    expect(romberg.velocity).toBeCloseTo(2);
  });
});
