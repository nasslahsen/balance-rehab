import { DEMO_SAMPLE_RATE_HZ, simulateSignals } from "../demoSignals.js";
import { buildResults, compositeScore } from "../metrics.js";

const TRACE_LENGTH = 80;

export class DemoAssessmentSource {
  constructor(config) {
    this.config = config;
    this.signals = { sensorSamples: [], postureSamples: [] };
  }

  async start() {
    this.signals = simulateSignals(this.config);
  }

  getStream() {
    return null;
  }

  beginRecording() {}

  getFrame(seconds) {
    const count = this.countUntil(seconds);
    const sensor = this.signals.sensorSamples[count - 1];
    const posture = this.signals.postureSamples[count - 1];
    return {
      balance: compositeScore(sensor.stability, posture.posture),
      posture: posture.posture,
      boardStability: sensor.stability,
      trunkInclination: posture.trunkInclination,
      ap: sensor.ap,
      ml: sensor.ml,
      unit: "cm",
      trace: this.signals.sensorSamples.slice(Math.max(0, count - TRACE_LENGTH), count),
      boardConnected: null,
      boardSampleCount: 0,
    };
  }

  getResults(seconds) {
    const count = this.countUntil(seconds);
    return buildResults({
      acquisitionMode: "demo",
      sensorSamples: this.signals.sensorSamples.slice(0, count),
      postureSamples: this.signals.postureSamples.slice(0, count),
    });
  }

  stop() {}

  countUntil(seconds) {
    return Math.min(this.signals.sensorSamples.length, Math.floor(seconds * DEMO_SAMPLE_RATE_HZ) + 1);
  }
}
