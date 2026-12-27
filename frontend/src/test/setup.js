import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { cloneElement } from "react";
import { afterEach, vi } from "vitest";

// Pages are lazy-loaded chunks, which take longer than the default 1 s to appear under a parallel run.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no layout, so responsive charts would measure 0 × 0: render them at a fixed size.
vi.mock("recharts", async (importOriginal) => ({
  ...(await importOriginal()),
  ResponsiveContainer: ({ children }) => cloneElement(children, { width: 800, height: 400 }),
}));

// jsdom has no canvas either: drawings are skipped.
window.HTMLCanvasElement.prototype.getContext = () => null;

// jsdom has no WebGL: <model-viewer> stays an inert element in tests.
vi.mock("@google/model-viewer", () => ({}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
