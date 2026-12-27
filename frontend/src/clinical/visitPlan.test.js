import { describe, expect, it } from "vitest";

import { visitPlan } from "./visitPlan.js";

const now = new Date(2026, 8, 30, 15);
const at = (hour, day = 30) => new Date(2026, 8, day, hour).toISOString();
const trial = (id, testType, visualCondition, extra) => ({ id, testType, visualCondition, acquisitionMode: "board", createdAt: at(10), ...extra });
const open = trial(1, "static", "eyes_open");
const closed = trial(2, "static", "eyes_closed", { createdAt: at(11) });
const run = { id: 5, acquisitionMode: "webcam", createdAt: at(12) };

describe("visitPlan", () => {
  it("starts with the static eyes-open trial when nothing was recorded today", () => {
    const plan = visitPlan({ sessions: [trial(9, "static", "eyes_open", { createdAt: at(10, 23) })], now });
    expect(plan).toMatchObject({ next: "assess", recordedCount: 0, reportSession: null });
    expect(plan.nextProtocol.id).toBe("static_eyes_open");
  });

  it("asks for eyes closed after eyes open, then for training, then for the report", () => {
    expect(visitPlan({ sessions: [open], now })).toMatchObject({ next: "assess", nextProtocol: { id: "static_eyes_closed" } });
    const assessed = visitPlan({ sessions: [closed, open], now });
    expect(assessed).toMatchObject({ next: "train", assessed: true, nextProtocol: { id: "dynamic_eyes_open" } });
    expect(assessed.reportSession).toBe(open);
    expect(visitPlan({ sessions: [open, closed], rehabSessions: [run], now }).next).toBe("report");
    const reports = [{ sessionId: 1, generatedAt: at(13) }];
    expect(visitPlan({ sessions: [open, closed], rehabSessions: [run], reports, now }).next).toBe("done");
  });

  it("does not take today's copy of an older visit's report for this visit's report", () => {
    const old = trial(9, "static", "eyes_open", { createdAt: at(10, 23) });
    expect(visitPlan({ sessions: [old, open, closed], reports: [{ sessionId: 9, generatedAt: at(13) }], now }).reported).toBe(false);
  });

  it("leaves simulated trials out unless asked", () => {
    const sessions = [{ ...open, acquisitionMode: "demo" }];
    expect(visitPlan({ sessions, now }).recordedCount).toBe(0);
    expect(visitPlan({ sessions, now, includeSimulated: true }).nextProtocol.id).toBe("static_eyes_closed");
  });
});
