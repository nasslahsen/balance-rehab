import { beforeEach, describe, expect, it } from "vitest";

import snapshot from "./snapshot.json";
import { applyWrite } from "./demoWrites.js";

const now = new Date(`${snapshot.generatedAt.slice(0, 10)}T20:00:00Z`);
let responses;

beforeEach(() => {
  responses = structuredClone(snapshot.responses);
});

const trial = (patientId, extra) => ({ patient_id: patientId, acquisition_mode: "webcam", test_type: "static", visual_condition: "eyes_open", total_balance_score: 90, posture_samples: [], sensor_samples: [], ...extra });

describe("the demo page's writes", () => {
  it("leads a new patient through a visit", () => {
    const patient = applyWrite(responses, "/patients", "POST", { full_name: "New Patient", patient_code: null }, now);
    expect(patient).toMatchObject({ status: "No sessions", patient_code: expect.stringMatching(/^BR-\d+$/) });
    const session = applyWrite(responses, "/sessions", "POST", trial(patient.id), now);
    expect(session.status).toBe("Stable");
    expect(responses["/patients"].find((item) => item.id === patient.id)).toMatchObject({ latest_score: 90, status: "Stable" });
    expect(responses["/dashboard/kpis"].total_patients).toBe(snapshot.responses["/patients"].length + 1);
    expect(applyWrite(responses, "/reports", "POST", { session_id: session.id, language: "en" }, now)).toMatchObject({ patient_id: patient.id, report_id: expect.stringMatching(/^R-\d+$/) });
  });

  it("leaves a simulated trial out of the patient's score", () => {
    const before = { ...responses["/patients"][0] };
    applyWrite(responses, "/sessions", "POST", trial(before.id, { acquisition_mode: "demo", total_balance_score: 5 }), now);
    expect(responses["/patients"][0]).toMatchObject({ latest_score: before.latest_score, status: before.status });
  });

  it("removes a patient with everything recorded for them", () => {
    const { id } = responses["/patients"][0];
    expect(applyWrite(responses, `/patients/${id}`, "DELETE", undefined, now)).toBeNull();
    for (const list of ["/sessions", "/reports", "/rehab-games"]) expect(responses[list].some((item) => item.patient_id === id)).toBe(false);
  });

  it("does not pretend to serve what needs the server", () => {
    expect(applyWrite(responses, "/esp32/connect", "POST", {}, now)).toBeUndefined();
  });

  it("agrees with the server's own dashboard figures", () => {
    applyWrite(responses, "/patients", "POST", { full_name: "X" }, now);
    const { average_score, visits_this_week, visits_today } = snapshot.responses["/dashboard/kpis"];
    expect(responses["/dashboard/kpis"].visits_today).toBe(visits_today);
    expect(Math.abs(responses["/dashboard/kpis"].visits_this_week - visits_this_week)).toBeLessThanOrEqual(2);
    expect(Math.abs(responses["/dashboard/kpis"].average_score - average_score)).toBeLessThan(1.5);
  });
});
