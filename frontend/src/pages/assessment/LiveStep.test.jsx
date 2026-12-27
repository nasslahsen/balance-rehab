import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { translations } from "../../i18n/index.js";
import { LiveStep } from "./LiveStep.jsx";

const recording = {
  phase: "recording",
  countdown: 0,
  elapsed: 4,
  frame: { ap: 0.4, ml: -0.2, trace: [], boardConnected: true, boardSampleCount: 18, boardStability: 92 },
  stream: null,
  poseState: null,
  ready: true,
};

describe("LiveStep", () => {
  it("renders inside the app's main landmark without adding a second one", () => {
    render(
      <main>
        <LiveStep t={translations.en} mode="board" durationSeconds={30} recording={recording} webcamMirrored onCancel={() => {}} />
      </main>,
    );
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("warns during the recording when board data stops arriving", () => {
    const interrupted = { ...recording, frame: { ...recording.frame, boardConnected: false } };
    render(<LiveStep t={translations.en} mode="board" durationSeconds={30} recording={interrupted} webcamMirrored onCancel={() => {}} />);
    expect(screen.getByText(translations.en.assessment.liveBoardInterrupted)).toBeInTheDocument();
  });

  it("shows no camera scores until the whole body is visible", () => {
    const frame = { balance: 44, posture: 35, trunkInclination: 28.7, ap: -3.8, ml: 9, unit: "%", trace: [{ ap: -3.8, ml: 9 }] };
    const waiting = { ...recording, phase: "calibration", ready: false, frame };
    const props = { t: translations.en, mode: "webcam", durationSeconds: 30, webcamMirrored: true, onCancel: () => {} };
    const readiness = { modelActive: true, fullBodyVisible: false };
    const { rerender } = render(<LiveStep {...props} recording={{ ...waiting, poseState: { readiness } }} />);
    expect(screen.queryByText("44")).not.toBeInTheDocument();
    expect(screen.queryByText("35")).not.toBeInTheDocument();
    expect(screen.getByText(translations.en.assessment.liveTraceEmpty)).toBeInTheDocument();

    rerender(<LiveStep {...props} recording={{ ...waiting, poseState: { readiness: { ...readiness, fullBodyVisible: true } } }} />);
    expect(screen.getByText("44")).toBeInTheDocument();
    expect(screen.getByText("35")).toBeInTheDocument();
  });
});
