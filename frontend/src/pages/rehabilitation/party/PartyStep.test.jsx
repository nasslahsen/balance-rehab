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

  // One game is left out, for this patient.
  press(new RegExp(text.games.single_leg_balance.name));
  press(t.rehabExercises.preview.simulate);
  for (let round = 1; round <= 3; round += 1) {
    press(text.roll);
    await wait(8);
    expect(screen.queryByText(text.games.single_leg_balance.how)).not.toBeInTheDocument();
    press(text.play);
    await wait(36);
    press(round < 3 ? text.nextRound : text.toPodium);
  }
  expect(document.body.textContent).not.toMatch(/undefined|NaN|\{/);
  await act(async () => press(text.save.other.replace("{count}", "3")));
  const saved = onSave.mock.calls[0][0];
  expect(saved).toHaveLength(3);
  saved.forEach((result) => expect(result).toMatchObject({ patientId: 3, difficulty: "standard", acquisitionMode: "demo" }));
  expect(screen.getByRole("button", { name: text.saved })).toBeDisabled();
}, 30000);
