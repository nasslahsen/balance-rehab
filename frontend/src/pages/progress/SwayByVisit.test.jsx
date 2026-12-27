import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { buildResults } from "../../assessment/metrics.js";
import { translations } from "../../i18n/index.js";
import { SwayByVisit } from "./SwayByVisit.jsx";

const t = translations.en;

function trial(id, day, amplitude) {
  const sensorSamples = Array.from({ length: 60 }, (_, index) => ({ t: index * 0.25, ap: amplitude * Math.sin(index / 3), ml: amplitude * Math.cos(index / 4) }));
  const results = buildResults({ acquisitionMode: "board", sensorSamples });
  return { id, createdAt: `2026-09-${day}T10:00:00Z`, totalScore: 60 + id, results };
}

const full = [trial(1, 10, 2), trial(2, 20, 1)];
const listed = full.map((item) => ({ ...item, results: { ...item.results, sensorSamples: undefined } }));

describe("SwayByVisit", () => {
  it("draws every visit at one scale and opens the report of the chosen one", async () => {
    const onOpenReport = vi.fn();
    const { container } = render(<SwayByVisit t={t} trials={listed} onLoadSession={async (id) => full.find((item) => item.id === id)} onOpenReport={onOpenReport} />);
    const ellipses = () => [...container.querySelectorAll("path[fill-opacity]")].map((path) => Math.max(...path.getAttribute("d").match(/-?[\d.]+/g).map(Number)));
    await waitFor(() => expect(ellipses()).toHaveLength(2));
    const [first, last] = ellipses();
    expect(first / last).toBeCloseTo(2, 1);
    await userEvent.click(screen.getAllByRole("button")[1]);
    expect(onOpenReport).toHaveBeenCalledWith(listed[1]);
  });

  it("stays hidden until there are two visits to compare", () => {
    const { container } = render(<SwayByVisit t={t} trials={[listed[0]]} onLoadSession={vi.fn()} onOpenReport={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
