import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { buildResults } from "../../assessment/metrics.js";
import { sessionToApi } from "../../api/mappers.js";
import { visitPlan } from "../../clinical/visitPlan.js";
import { translations } from "../../i18n/index.js";
import { ReviewStep } from "./ReviewStep.jsx";

const t = translations.en;
const patient = { id: 7, fullName: "Test Patient", patientCode: "BR-0007", age: 70, pathology: "Stroke" };
const config = { acquisitionMode: "board", testType: "static", visualCondition: "eyes_closed", durationSeconds: 10, notes: "" };
const sensorSamples = Array.from({ length: 40 }, (_, index) => ({ t: index * 0.25, ap: Math.sin(index / 3), ml: 0.5 * Math.cos(index / 4) }));
const recording = { results: buildResults({ acquisitionMode: "board", sensorSamples }), recordedSeconds: 10, recordedAt: "2026-09-30T10:06:00Z" };
const eyesOpenTrial = {
  id: 41,
  patientId: 7,
  testType: "static",
  visualCondition: "eyes_open",
  createdAt: "2026-09-30T10:00:00Z",
  results: { acquisitionMode: "board", ellipseArea95: recording.results.ellipseArea95 / 2, swayVelocity: recording.results.swayVelocity / 4 },
};

function renderReview(props) {
  const handlers = { onSave: vi.fn().mockResolvedValue(undefined), onOpenReport: vi.fn(), onOpenRecord: vi.fn(), onStartRehab: vi.fn(), onAssess: vi.fn(), onRepeat: vi.fn() };
  render(<ReviewStep t={t} canWrite patient={patient} config={config} recording={recording} plan={visitPlan({ sessions: [] })} sessions={[]} savedSession={null} {...handlers} {...props} />);
  return handlers;
}

describe("ReviewStep", () => {
  it("shows the board indicators, including the standard posturography measures", () => {
    renderReview();
    expect(screen.getAllByText("95% ellipse area").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Mean sway velocity").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: t.assessment.swayShapeTitle })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: t.assessment.trajectoryTitle })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
  });

  it("gives the Romberg quotient against the eyes-open trial of the same visit", () => {
    renderReview({ sessions: [eyesOpenTrial] });
    const card = screen.getByRole("heading", { name: "Romberg quotient" }).closest("section");
    // Eyes closed over eyes open: the area doubled, the velocity quadrupled.
    expect(within(card).getByText("2")).toBeInTheDocument();
    expect(within(card).getByText("4")).toBeInTheDocument();
    expect(screen.queryByText(t.assessment.romberg.noPair)).not.toBeInTheDocument();
  });

  it("explains how to obtain the quotient when there is no paired trial", () => {
    renderReview();
    expect(screen.getByText(t.assessment.romberg.noPair)).toBeInTheDocument();
  });

  it("saves the session with the clinician impression and every indicator", async () => {
    const user = userEvent.setup();
    const { onSave } = renderReview();
    await user.type(screen.getByLabelText(t.assessment.impressionLabel), "Steady stance.");
    await user.click(screen.getByRole("button", { name: /Save session/ }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const payload = sessionToApi(onSave.mock.calls[0][0]);
    expect(payload).toMatchObject({
      patient_id: 7,
      acquisition_mode: "board",
      visual_condition: "eyes_closed",
      clinician_impression: "Steady stance.",
      ellipse_area_95: recording.results.ellipseArea95,
    });
    expect(payload.sensor_samples).toHaveLength(40);
  });

  it("leads on to the visit's next condition once the trial is saved", async () => {
    const saved = { ...eyesOpenTrial, id: 42, acquisitionMode: "board", createdAt: new Date().toISOString(), totalScore: 80, clinicianImpression: null };
    const { onAssess } = renderReview({ savedSession: saved, plan: visitPlan({ sessions: [saved] }) });
    expect(screen.getByText(t.assessment.sessionSaved)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save session/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: t.visitSteps.assessContinue }));
    expect(onAssess).toHaveBeenCalledWith(expect.objectContaining({ id: "static_eyes_closed" }));
  });

  it("cannot save without the server", () => {
    renderReview({ canWrite: false });
    expect(screen.getByRole("button", { name: /Save session/ })).toBeDisabled();
    expect(screen.getByText(t.assessment.saveUnavailableOffline)).toBeInTheDocument();
  });

  it("refuses to save or report a board trial whose data stopped early", () => {
    const interrupted = { ...recording, results: buildResults({ acquisitionMode: "board", sensorSamples: sensorSamples.slice(0, 12) }) };
    renderReview({ recording: interrupted });
    expect(screen.getByText(t.assessment.boardIncompleteTitle)).toBeInTheDocument();
    expect(screen.getByText(/covers 2 s of the 10 s test/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.assessment.saveSession })).toBeDisabled();
    expect(screen.getByRole("button", { name: t.assessment.openReport })).toBeDisabled();
  });

  it("lets a complete board trial be saved", () => {
    renderReview();
    expect(screen.queryByText(t.assessment.boardIncompleteTitle)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.assessment.saveSession })).toBeEnabled();
  });
});
