import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { translations } from "../../i18n/index.js";
import { TrainingStep } from "./TrainingStep.jsx";

const t = translations.en;

beforeEach(() => {
  // jsdom has no canvas; the pose overlay is cleared on mount.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
});

afterEach(() => {
  vi.useRealTimers();
});

// React applies state changes when each act() ends, so time is advanced one second at a time.
async function advanceSeconds(seconds) {
  for (let second = 0; second < seconds; second += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
}

async function startSimulation(gameType) {
  const onComplete = vi.fn();
  const plan = { patientId: 3, gameType, difficulty: "intro", durationSeconds: 30 };
  render(<TrainingStep t={t} plan={plan} onBack={vi.fn()} onRestart={vi.fn()} onComplete={onComplete} />);
  // jsdom has no camera, so the arena offers the simulation.
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
  fireEvent.click(screen.getByRole("button", { name: t.rehabExercises.training.useSimulation }));
  return onComplete;
}

describe("TrainingStep", () => {
  it.each(["stability_challenge", "obstacle_avoidance", "reach_touch"])("%s: one start flow, one way back, and a scored run", async (gameType) => {
    const onComplete = await startSimulation(gameType);
    // Countdown with the goal, no separate start screen.
    expect(screen.getByText(t.rehabExercises.training.getReady)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Back/ }).map((button) => button.textContent)).toEqual([t.rehabExercises.training.backToSetup]);

    await advanceSeconds(34);
    expect(onComplete).toHaveBeenCalledTimes(1);
    const result = onComplete.mock.calls[0][0];
    expect(result).toMatchObject({ gameType, difficulty: "intro", acquisitionMode: "demo" });
    expect(result.score).toBeGreaterThan(60);
    expect(result.samples.length).toBeGreaterThan(100);
  });

  it("ends early from the toolbar", async () => {
    const onComplete = await startSimulation("squat_trainer");
    await advanceSeconds(10);
    fireEvent.click(screen.getAllByRole("button", { name: t.rehabExercises.training.endTraining })[0]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0].durationSeconds).toBe(7);
  });

  it.each(["balloon_pop", "squat_trainer", "weight_shift_trainer"])("%s: keeps the patient in the corner mirror", async (gameType) => {
    await startSimulation(gameType);
    expect(screen.getAllByText(t.rehabExercises.training.mirrorFigure).at(-1)).toBeInTheDocument();
    await advanceSeconds(5);
    expect(screen.getAllByText(t.rehabExercises.training.mirrorFigure).at(-1)).toBeInTheDocument();
  });

  it("starts straight in the simulation when that was chosen", () => {
    render(<TrainingStep t={t} plan={{ patientId: 3, gameType: "balance_maze", difficulty: "intro", durationSeconds: 30 }} startSimulated onBack={vi.fn()} onRestart={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByText(t.rehabExercises.training.simulationActive)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.rehabExercises.training.useSimulation })).not.toBeInTheDocument();
  });

  it("draws the player in the simulation, with no camera to show", async () => {
    await startSimulation("balloon_pop");
    expect(screen.getByText(t.rehabExercises.training.simulationActive)).toBeInTheDocument();
    await advanceSeconds(5);
    expect(screen.getAllByText(t.rehabExercises.training.simulatedBadge)[0]).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.rehabExercises.training.showCamera })).not.toBeInTheDocument();
  });
});
