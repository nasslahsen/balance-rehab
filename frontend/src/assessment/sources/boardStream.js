import { api } from "../../api/client.js";
import { round } from "../metrics.js";
import { SourceError } from "./sourceError.js";

const POLL_INTERVAL_MS = 250;
const TRACE_LENGTH = 80;
const PREVIEW_LIMIT = 200;

/**
 * Live ESP32 samples from the backend's serial service. Packets are fetched by sequence
 * number, so each one is recorded exactly once; packets with an invalid sensor are kept
 * without sway so they count against sensor quality, as they do on the server.
 */
export class BoardStream {
  constructor() {
    this.samples = [];
    this.connected = false;
    this.recording = false;
    this.timer = null;
    this.polling = false;
    this.cursor = 0;
    this.originMs = null;
  }

  async open() {
    const status = await api.esp32Status().catch(() => null);
    if (!status?.connected) throw new SourceError("boardUnavailable");
    this.connected = true;
    // Zeroing needs one complete packet; before that the board keeps its previous baseline.
    await api.esp32Zero().catch(() => null);
    this.cursor = (await api.esp32Packets(0).catch(() => null))?.last_sequence ?? 0;
    this.timer = window.setInterval(() => this.poll(), POLL_INTERVAL_MS);
  }

  async poll() {
    if (this.polling) return;
    this.polling = true;
    try {
      const { packets, last_sequence: lastSequence, connected } = await api.esp32Packets(this.cursor);
      packets.forEach((packet) => this.record(packet));
      this.cursor = lastSequence;
      this.connected = connected;
    } catch {
      this.connected = false;
    } finally {
      this.polling = false;
    }
  }

  record(packet) {
    this.originMs ??= packet.timestamp_ms;
    const ap = packet.anterior_posterior_sway;
    const ml = packet.medial_lateral_sway;
    this.samples.push({
      t: round((packet.timestamp_ms - this.originMs) / 1000, 2),
      ap: ap ?? null,
      ml: ml ?? null,
      stability: packet.stability_score ?? null,
    });
    if (!this.recording && this.samples.length > PREVIEW_LIMIT) this.samples = this.samples.slice(-PREVIEW_LIMIT);
  }

  beginRecording() {
    this.samples = [];
    this.originMs = null;
    this.recording = true;
  }

  frame() {
    const valid = this.samples.filter((sample) => sample.ap != null && sample.ml != null);
    const latest = valid.at(-1);
    return {
      boardStability: latest?.stability ?? null,
      ap: latest?.ap ?? null,
      ml: latest?.ml ?? null,
      trace: valid.slice(-TRACE_LENGTH),
      boardConnected: this.connected,
      boardSampleCount: this.samples.length,
    };
  }

  close() {
    window.clearInterval(this.timer);
    this.timer = null;
  }
}
