import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../api/client.js";
import { useAssessmentRecording } from "./useAssessmentRecording.js";

// React re-renders (and schedules the next timer) only when an act() scope ends, so advance in steps.
async function advance(ms, step = 250) {
  for (let elapsed = 0; elapsed < ms; elapsed += step) await act(() => vi.advanceTimersByTimeAsync(step));
}

const config = (acquisitionMode) => ({ acquisitionMode, testType: "static", visualCondition: "eyes_open", durationSeconds: 10, notes: "" });

describe("useAssessmentRecording", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts down, records a demo session for the configured duration and hands over the results", async () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useAssessmentRecording({ config: config("demo"), onComplete }));

    await act(() => result.current.start());
    expect(result.current.phase).toBe("countdown");

    await advance(3000);
    expect(result.current.phase).toBe("recording");

    await advance(10_500);
    expect(result.current.phase).toBe("complete");

    await advance(1000);
    expect(onComplete).toHaveBeenCalledTimes(1);
    const { results, recordedSeconds } = onComplete.mock.calls[0][0];
    expect(recordedSeconds).toBe(10);
    expect(results.acquisitionMode).toBe("demo");
    expect(results.totalBalanceScore).toBeGreaterThan(0);
    expect(results.ellipseArea95).toBeGreaterThan(0);
  });

  it("reports a missing board instead of starting", async () => {
    vi.spyOn(api, "esp32Status").mockResolvedValue({ connected: false });
    const { result } = renderHook(() => useAssessmentRecording({ config: config("board"), onComplete: vi.fn() }));

    let started;
    await act(async () => {
      started = await result.current.start();
    });
    expect(started).toBe(false);
    expect(result.current.phase).toBe("idle");
    expect(result.current.error).toBe("boardUnavailable");
  });

  it("waits for board data, then records board packets", async () => {
    let sequence = 0;
    vi.spyOn(api, "esp32Status").mockResolvedValue({ connected: true });
    vi.spyOn(api, "esp32Zero").mockResolvedValue({});
    vi.spyOn(api, "esp32Packets").mockImplementation(async () => {
      sequence += 1;
      const packet = { sequence, timestamp_ms: sequence * 250, anterior_posterior_sway: 0.3, medial_lateral_sway: sequence % 2 ? 0.1 : -0.1, stability_score: 96.8 };
      return { packets: [packet], last_sequence: sequence, connected: true };
    });
    const onComplete = vi.fn();
    const { result } = renderHook(() => useAssessmentRecording({ config: config("board"), onComplete }));

    await act(() => result.current.start());
    expect(result.current.phase).toBe("positioning");

    await advance(16_000);
    expect(onComplete).toHaveBeenCalledTimes(1);
    const { results } = onComplete.mock.calls[0][0];
    expect(results.acquisitionMode).toBe("board");
    expect(results.sensorQuality).toBe(100);
    expect(results.sensorSamples.length).toBeGreaterThanOrEqual(38);
  });
});
