import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { translations } from "../../../i18n/index.js";
import { PartyStep } from "./PartyStep.jsx";

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
});
afterEach(() => vi.useRealTimers());

const wait = async (seconds) => {
  for (let second = 0; second < seconds; second += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
};

it.each(["en", "fr"])("plays a whole party and saves its measured runs (%s)", async (language) => {
  const t = translations[language];
  const text = t.rehabExercises.party;
  const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
  const onSave = vi.fn().mockResolvedValue();
  render(<PartyStep t={t} patientId={3} levelFor={() => "standard"} canWrite onSave={onSave} onLeave={vi.fn()} />);

  // The games are played in the order in which they are chosen; one of the first three is left out.
  press(new RegExp(text.games.reach_touch.name));
  press(new RegExp(text.games.squat_trainer.name));
  const order = ["stability_challenge", "obstacle_avoidance", "squat_trainer"];
  press(t.rehabExercises.preview.simulate);
  for (let round = 1; round <= 3; round += 1) {
    expect(screen.getByText(text.games[order[round - 1]].how)).toBeInTheDocument();
    press(text.play);
    await wait(36);
    press(round < 3 ? text.next.replace("{game}", text.games[order[round]].name) : text.toPodium);
  }
  expect(document.body.textContent).not.toMatch(/undefined|NaN|\{/);
  await act(async () => press(text.save.other.replace("{count}", "3")));
  const saved = onSave.mock.calls[0][0];
  expect(saved).toHaveLength(3);
  saved.forEach((result) => expect(result).toMatchObject({ patientId: 3, difficulty: "standard", acquisitionMode: "demo" }));
  expect(screen.getByRole("button", { name: text.saved })).toBeDisabled();
}, 30000);
