import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setFormatLocale } from "../../i18n/format.js";
import { translations } from "../../i18n/index.js";
import { ExerciseStep } from "./ExerciseStep.jsx";
import { ReviewStep } from "./ReviewStep.jsx";

const patient = { id: 3, fullName: "Test Patient", patientCode: "BR-0003", pathology: "Stroke", status: "Stable" };
const plan = { patientId: 3, gameType: "weight_shift_trainer", difficulty: "standard", durationSeconds: 60 };
const program = [{ gameType: "weight_shift_trainer", reason: "improveTransfer", difficulty: "intro" }];

afterEach(() => setFormatLocale(translations.en.localeCode));

function renderExerciseStep(language, suggestion) {
  // The app sets the number format with the language (App.jsx).
  setFormatLocale(translations[language].localeCode);
  const handlers = { onSelectExercise: vi.fn(), onSelectDifficulty: vi.fn(), onSelectDuration: vi.fn(), onChangePatient: vi.fn(), onOpenRecord: vi.fn(), onStart: vi.fn() };
  render(<ExerciseStep t={translations[language]} patient={patient} plan={plan} program={program} suggestion={suggestion} history={[]} {...handlers} />);
  return handlers;
}

const reachResult = {
  patientId: 3,
  gameType: "reach_touch",
  difficulty: "intro",
  durationSeconds: 30,
  acquisitionMode: "webcam",
  score: 82,
  successRate: 83.3,
  accuracy: null,
  stability: 76.4,
  smoothness: null,
  reactionTimeMs: 950,
  exits: null,
  targetsHit: 10,
  targetsMissed: 2,
  trackingQuality: 98,
  trackedSeconds: 29.5,
  samples: [{ t: 0, markerX: 0.1, markerY: 0.2, targetX: 0.3, targetY: 0.4, inTarget: false }],
};

describe("exercise setup", () => {
  it("marks the suggested level, says why and states what the level asks", () => {
    renderExerciseStep("en", { level: "standard", reason: "promote", from: "intro", score: 81 });
    expect(screen.getByText("Suggested: Standard. The last two runs at Introductory scored 78 or more.")).toBeInTheDocument();
    expect(screen.getByText("Lean to each target, hold it for 1.5 s, then come back to the center. Each target waits 5 s.")).toBeInTheDocument();
    const levels = screen.getByRole("group", { name: "Difficulty" });
    expect(within(levels).getByRole("button", { name: /Standard/ })).toHaveTextContent("Suggested");
    expect(within(levels).getByRole("button", { name: /Advanced/ })).not.toHaveTextContent("Suggested");
  });

  it("says the same in French, with French number formatting", () => {
    renderExerciseStep("fr", { level: "intro", reason: "demote", from: "standard", score: 41 });
    expect(screen.getByText("Suggéré : Initiation. La dernière séance au niveau Standard a obtenu 41, moins de 45.")).toBeInTheDocument();
    expect(screen.getByText(/tenez 1,5 s/)).toBeInTheDocument();
  });

  it("puts the exercises the latest assessment recommends first, with their rank", () => {
    renderExerciseStep("en", { level: "intro", reason: "noHistoryProgram" });
    const cards = screen.getAllByRole("button").filter((button) => button.textContent.includes("Not tried yet"));
    expect(cards[0]).toHaveTextContent("Recommended 1");
    expect(cards[0]).toHaveTextContent("Weight shift");
  });

  it("shows each exercise's recent runs for this patient", () => {
    setFormatLocale(translations.en.localeCode);
    const history = [
      { id: 1, patientId: 3, gameType: "reach_touch", difficulty: "standard", score: 64, acquisitionMode: "webcam", createdAt: "2026-09-01T10:00:00Z" },
      { id: 2, patientId: 3, gameType: "reach_touch", difficulty: "standard", score: 71, acquisitionMode: "webcam", createdAt: "2026-09-08T10:00:00Z" },
      { id: 3, patientId: 3, gameType: "reach_touch", difficulty: "advanced", score: 99, acquisitionMode: "demo", createdAt: "2026-09-09T10:00:00Z" },
    ];
    render(<ExerciseStep t={translations.en} patient={patient} plan={plan} program={program} suggestion={{ level: "standard", reason: "noHistory" }} history={history} onSelectExercise={vi.fn()} onSelectDifficulty={vi.fn()} onSelectDuration={vi.fn()} onChangePatient={vi.fn()} onStart={vi.fn()} />);
    const card = screen.getAllByRole("button").find((button) => button.textContent.includes("Reach & touch"));
    // The simulated run is left out: last measured score 71 over two runs.
    expect(card).toHaveTextContent("71");
    expect(card).toHaveTextContent("2 runs");
    expect(card).not.toHaveTextContent("99");
  });

  it("marks only the card just chosen as selected, with no fading state in between", async () => {
    function Harness() {
      const [current, setCurrent] = useState(plan);
      const noop = vi.fn();
      return (
        <ExerciseStep
          t={translations.en}
          patient={patient}
          plan={current}
          program={program}
          suggestion={{ level: "intro", reason: "noHistoryProgram" }}
          history={[]}
          onSelectExercise={(gameType) => setCurrent((value) => ({ ...value, gameType }))}
          onSelectDifficulty={noop}
          onSelectDuration={noop}
          onChangePatient={noop}
          onStart={noop}
        />
      );
    }
    render(<Harness />);
    const cards = () => screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed") && button.textContent.includes("Not tried yet"));
    const pressed = () => cards().filter((card) => card.getAttribute("aria-pressed") === "true");
    expect(pressed()).toHaveLength(1);

    const other = cards().find((card) => card.getAttribute("aria-pressed") === "false");
    await userEvent.click(other);
    expect(pressed()).toEqual([other]);
    for (const card of cards()) expect(card.className).not.toMatch(/\btransition/);
  });

  it("starts the run from the exercise panel", async () => {
    const handlers = renderExerciseStep("en", { level: "intro", reason: "noHistoryProgram" });
    await userEvent.click(screen.getByRole("button", { name: /Begin training/ }));
    expect(handlers.onStart).toHaveBeenCalledTimes(1);
  });
});

describe("exercise review", () => {
  function renderReview(result = reachResult, language = "en") {
    setFormatLocale(translations[language].localeCode);
    render(
      <ReviewStep
        t={translations[language]}
        canWrite
        patient={patient}
        result={result}
        history={[]}
        saveState="idle"
        onSave={vi.fn()}
        onRepeat={vi.fn()}
        onChooseAnother={vi.fn()}
        onOpenProfile={vi.fn()}
      />,
    );
  }

  it("opens with what the run achieved and shows only the exercise's indicators", () => {
    renderReview();
    expect(screen.getByText("10 of 12 targets touched")).toBeInTheDocument();
    expect(screen.getByText("Success")).toBeInTheDocument();
    expect(screen.queryByText("Accuracy")).not.toBeInTheDocument();
    expect(screen.queryByText("Smoothness")).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
  });

  it("explains how the score is computed for this exercise", () => {
    renderReview();
    const panel = screen.getByText("How this score is computed").closest("details");
    expect(panel).toHaveTextContent("Score = Success × (0.6 + 0.4 × Quality)");
    expect(panel).toHaveTextContent("Success: share of targets touched before they timed out");
    expect(panel).toHaveTextContent("0 at the time limit (5 s)");
    expect(panel).toHaveTextContent("Stability: 100 when the body center stays put");
  });

  it("reports held time for the hold exercises, in French too", () => {
    const stillness = { ...reachResult, gameType: "stability_challenge", successRate: 90, stability: 80, reactionTimeMs: null, targetsHit: null, targetsMissed: null, exits: 2, heldSeconds: 27, trackedSeconds: 30 };
    renderReview(stillness, "fr");
    expect(screen.getByText("27 s sur 30 s dans le cercle")).toBeInTheDocument();
    expect(screen.getByText("Comment ce score est calculé").closest("details")).toHaveTextContent("Score = Réussite × (0,6 + 0,4 × Qualité)");
  });
});
