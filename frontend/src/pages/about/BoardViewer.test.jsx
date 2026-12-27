import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { translations } from "../../i18n/index.js";
import { BoardViewer } from "./BoardViewer.jsx";

async function renderViewer(language = "en") {
  const copy = translations[language].aboutPage.boardViewer;
  const { container } = render(<BoardViewer copy={copy} />);
  const viewer = await waitFor(() => {
    const element = container.querySelector("model-viewer");
    if (!element) throw new Error("model-viewer not rendered yet");
    return element;
  });
  // The element's 3D API, which jsdom cannot provide.
  viewer.play = vi.fn();
  viewer.getCameraOrbit = () => ({ theta: 0.5, phi: 1.2, radius: 0.7 });
  return { copy, viewer };
}

describe("BoardViewer", () => {
  it("shows the bundled board model, turning slowly with free orbit and zoom", async () => {
    const { viewer } = await renderViewer();
    expect(viewer.getAttribute("src")).toMatch(/balance-board\.glb/);
    expect(viewer).toHaveAttribute("alt", "3D model of the balance board");
    expect(viewer).toHaveAttribute("camera-controls");
    expect(viewer).toHaveAttribute("auto-rotate");
    expect(viewer).toHaveAttribute("min-camera-orbit", "auto 0deg auto");
    expect(viewer).toHaveAttribute("max-camera-orbit", "auto 180deg 300%");
    expect(viewer.getAttribute("shadow-intensity")).not.toBe("0");
  });

  it("stops turning on its own once the visitor moves the board", async () => {
    const { viewer } = await renderViewer();
    viewer.dispatchEvent(new CustomEvent("camera-change", { detail: { source: "automatic" } }));
    expect(viewer).toHaveAttribute("auto-rotate");
    viewer.dispatchEvent(new CustomEvent("camera-change", { detail: { source: "user-interaction" } }));
    await waitFor(() => expect(viewer).not.toHaveAttribute("auto-rotate"));
  });

  it("plays the explode animation, then labels only the sensors and the ESP32", async () => {
    const user = userEvent.setup();
    const { copy, viewer } = await renderViewer("fr");
    const labels = Object.values(copy.labels).map((label) => screen.getByText(label));
    expect(labels).toHaveLength(5);
    for (const label of labels) expect(label).toHaveClass("opacity-0");

    await user.click(screen.getByRole("button", { name: "Éclaté" }));
    expect(screen.getByRole("button", { name: "Éclaté" })).toHaveAttribute("aria-pressed", "true");
    expect(viewer.animationName).toBe("explode");
    // Once, from the start, never looping: model-viewer then holds the last frame.
    await waitFor(() => expect(viewer.play).toHaveBeenCalledTimes(1));
    expect(viewer.play).toHaveBeenCalledWith({ repetitions: 1 });
    expect(viewer.currentTime).toBe(0);
    await waitFor(() => expect(labels[0]).toHaveClass("opacity-100"), { timeout: 3000 });
    expect(viewer.play).toHaveBeenCalledTimes(1);
    expect(viewer.textContent).not.toMatch(/\d\s?mm|°/);

    // Pressing the active view again does nothing.
    await user.click(screen.getByRole("button", { name: "Éclaté" }));
    expect(viewer.play).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Assemblé" }));
    expect(viewer.animationName).toBe("assemble");
    await waitFor(() => expect(viewer.play).toHaveBeenCalledTimes(2));
    expect(viewer.play).toHaveBeenLastCalledWith({ repetitions: 1 });
    expect(labels[0]).toHaveClass("opacity-0");
  });
});
