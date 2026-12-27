import { describe, expect, it } from "vitest";

import { buildResults } from "../assessment/metrics.js";
import { translations } from "../i18n/index.js";
import { createSessionReport } from "./index.js";

const patient = { patientCode: "BR-0007", fullName: "Test Patient", age: 70, sex: "female", pathology: "Stroke", dominantSide: "right" };
const clinician = { name: "Dr. Test", role: "Physiotherapist" };

function trial(id, testType, visualCondition, amplitude) {
  const sensorSamples = Array.from({ length: 60 }, (_, index) => ({ t: index * 0.25, ap: amplitude * Math.sin(index / 3), ml: amplitude * 0.5 * Math.cos(index / 4) }));
  const results = buildResults({ acquisitionMode: "board", sensorSamples });
  return { id, patientId: 7, testType, visualCondition, createdAt: "2026-09-30T10:00:00Z", durationSeconds: 15, acquisitionMode: "board", supportRing: "installed", results };
}

const stableOpen = trial(1, "static", "eyes_open", 0.5);
const report = (visitTrials, language) => createSessionReport({ patient, session: stableOpen, romberg: null, visitTrials, clinician, t: translations[language] });

describe("session report", () => {
  it.each(["en", "fr"])("adds exactly one visit page when the visit has several board trials (%s)", (language) => {
    const alone = report(null, language).getNumberOfPages();
    const partial = { static_eyes_open: stableOpen, dynamic_eyes_open: trial(3, "dynamic", "eyes_open", 1) };
    const full = { ...partial, static_eyes_closed: trial(2, "static", "eyes_closed", 0.8), dynamic_eyes_closed: trial(4, "dynamic", "eyes_closed", 2) };
    expect(report(partial, language).getNumberOfPages()).toBe(alone + 1);
    expect(report(full, language).getNumberOfPages()).toBe(alone + 1);
  });

  it.each(["en", "fr"])("adds one page of progress when the same test was recorded before (%s)", (language) => {
    const earlier = { ...trial(5, "static", "eyes_open", 1.5), createdAt: "2026-09-20T10:00:00Z" };
    const otherTest = { ...trial(6, "dynamic", "eyes_open", 1.5), createdAt: "2026-09-20T10:05:00Z" };
    const later = { ...trial(7, "static", "eyes_open", 0.4), createdAt: "2026-10-10T10:00:00Z" };
    const pages = (history) => createSessionReport({ patient, session: stableOpen, romberg: null, visitTrials: null, history, clinician, t: translations[language] }).getNumberOfPages();
    const alone = pages([]);
    expect(pages([earlier, otherTest, stableOpen])).toBe(alone + 1);
    expect(pages([otherTest, stableOpen, later])).toBe(alone);
  });

  it("still draws the visit page when the raw samples are not available", () => {
    const withoutSamples = (session) => ({ ...session, results: { ...session.results, sensorSamples: [] } });
    const trials = { static_eyes_open: withoutSamples(stableOpen), static_eyes_closed: withoutSamples(trial(2, "static", "eyes_closed", 0.8)) };
    expect(() => report(trials, "en")).not.toThrow();
  });
});
