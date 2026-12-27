import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../api/client.js";
import { BoardStream } from "./boardStream.js";

const packet = (sequence, ap, ml = 0) => ({
  sequence,
  timestamp_ms: 1000 + sequence * 210,
  anterior_posterior_sway: ap,
  medial_lateral_sway: ml,
  stability_score: ap == null ? null : 100 - 10 * Math.abs(ap),
});

describe("BoardStream", () => {
  let served;

  beforeEach(() => {
    vi.useFakeTimers();
    served = [packet(1, 0.1), packet(2, 0.2)];
    vi.spyOn(api, "esp32Status").mockResolvedValue({ connected: true });
    vi.spyOn(api, "esp32Zero").mockResolvedValue({});
    vi.spyOn(api, "esp32Packets").mockImplementation(async (after) => ({
      packets: served.filter((item) => item.sequence > after),
      last_sequence: served.at(-1).sequence,
      connected: true,
    }));
  });

  it("starts after the packets already buffered and records each new packet once", async () => {
    const stream = new BoardStream();
    await stream.open();
    stream.beginRecording();

    served.push(packet(3, 0.3), packet(4, null, null), packet(5, 0.5));
    await stream.poll();
    await stream.poll();
    stream.close();

    expect(stream.samples.map((sample) => sample.ap)).toEqual([0.3, null, 0.5]);
    expect(stream.samples.map((sample) => sample.t)).toEqual([0, 0.21, 0.42]);
  });

  it("shows only valid packets in the live frame", async () => {
    const stream = new BoardStream();
    await stream.open();
    served.push(packet(3, 0.4), packet(4, null, null));
    await stream.poll();
    stream.close();

    const frame = stream.frame();
    expect(frame.ap).toBe(0.4);
    expect(frame.trace.every((sample) => sample.ap != null)).toBe(true);
    expect(frame.boardSampleCount).toBe(2);
  });

  it("refuses to start without a connected board", async () => {
    api.esp32Status.mockResolvedValue({ connected: false });
    await expect(new BoardStream().open()).rejects.toMatchObject({ code: "boardUnavailable" });
  });
});
