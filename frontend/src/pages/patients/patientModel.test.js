import { describe, expect, it } from "vitest";

import { latestAssessmentFor } from "../rehabilitation/patientHistory.js";
import { translations } from "../../i18n/index.js";
import { buildPatientCard, filterPatients, referenceSessions, sortPatients, statusCounts } from "./patientModel.js";

const trial = (id, testType, visualCondition, totalScore, day) => ({
  id,
  patientId: 1,
  testType,
  visualCondition,
  totalScore,
  createdAt: `2026-09-${String(day).padStart(2, "0")}T10:00:00Z`,
});

const visits = [
  trial(1, "static", "eyes_open", 60, 1),
  trial(2, "static", "eyes_closed", 48, 1),
  trial(3, "static", "eyes_open", 70, 8),
  trial(4, "static", "eyes_closed", 55, 8),
  trial(5, "dynamic", "eyes_open", 62, 8),
];

describe("reference sessions", () => {
  it("tracks a patient on static eyes-open trials only", () => {
    expect(referenceSessions(visits).map((session) => session.id)).toEqual([1, 3]);
    const card = buildPatientCard({ id: 1 }, visits, []);
    expect(card.trend).toBe(10);
    expect(card.scoreHistory.map((point) => point.score)).toEqual([60, 70]);
    expect(latestAssessmentFor(1, visits).id).toBe(3);
  });

  it("leaves simulated trials out", () => {
    const withDemo = [...visits, { ...trial(6, "static", "eyes_open", 96, 9), acquisitionMode: "demo" }];
    expect(referenceSessions(withDemo).map((session) => session.id)).toEqual([1, 3]);
  });

  it("falls back to other trials when no eyes-open trial exists", () => {
    const eyesClosedOnly = visits.filter((session) => session.visualCondition === "eyes_closed");
    expect(referenceSessions(eyesClosedOnly).map((session) => session.id)).toEqual([2, 4]);
  });
});

describe("patient card rehabilitation summary", () => {
  it("ignores simulated runs", () => {
    const rehab = [
      { id: 1, patientId: 1, score: 61, acquisitionMode: "webcam", createdAt: "2026-09-02T10:00:00Z" },
      { id: 2, patientId: 1, score: 95, acquisitionMode: "demo", createdAt: "2026-09-03T10:00:00Z" },
    ];
    const card = buildPatientCard({ id: 1 }, visits, rehab);
    expect(card.rehabCount).toBe(1);
    expect(card.lastRehabScore).toBe(61);
  });
});

describe("patient list view", () => {
  const cards = [
    { id: 1, fullName: "Ava Martin", status: "Stable", latestScore: 80, lastAssessmentAt: "2026-09-01" },
    { id: 2, fullName: "Zoé Haddad", status: "Declining", latestScore: 41, lastAssessmentAt: "2026-09-20" },
    { id: 3, fullName: "Marc Petit", status: "Follow-up", latestScore: 58, lastAssessmentAt: "2026-09-10" },
    { id: 4, fullName: "Dina Saïd", status: "No sessions", latestScore: null, lastAssessmentAt: null },
  ];
  const ids = (list) => list.map((card) => card.id);

  it("counts and filters patients needing review as declining plus follow-up", () => {
    expect(statusCounts(cards)).toMatchObject({ all: 4, review: 2, Declining: 1, "Follow-up": 1, Stable: 1, Improving: 0 });
    expect(ids(filterPatients(cards, { query: "", status: "review" }, translations.en))).toEqual([2, 3]);
  });

  it("sorts by last assessment, name or lowest score, unassessed patients last", () => {
    expect(ids(sortPatients(cards, "recent", "en"))).toEqual([2, 3, 1, 4]);
    expect(ids(sortPatients(cards, "name", "en"))).toEqual([1, 4, 3, 2]);
    expect(ids(sortPatients(cards, "score", "en"))).toEqual([2, 3, 1, 4]);
  });
});
