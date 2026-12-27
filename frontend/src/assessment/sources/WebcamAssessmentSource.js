import { requestCameraStream } from "../../webcam/poseReplay.js";
import { buildResults, round } from "../metrics.js";
import { SourceError } from "./sourceError.js";

const RECORD_INTERVAL_SECONDS = 0.1;
const TRACE_LENGTH = 80;
const PERMISSION_ERRORS = new Set(["NotAllowedError", "SecurityError"]);

export class WebcamAssessmentSource {
  constructor() {
    this.stream = null;
    this.samples = [];
    this.trace = [];
    this.latest = null;
  }

  async start() {
    try {
      this.stream = await requestCameraStream();
    } catch (error) {
      throw new SourceError(PERMISSION_ERRORS.has(error?.name) ? "cameraDenied" : "cameraUnavailable");
    }
  }

  getStream() {
    return this.stream;
  }

  beginRecording() {
    this.samples = [];
  }

  previewPose(metrics) {
    this.latest = metrics;
    this.trace = [...this.trace, frameOffset(metrics.bodyCenter)].slice(-TRACE_LENGTH);
  }

  recordPose(metrics, seconds) {
    this.previewPose(metrics);
    const last = this.samples.at(-1);
    if (last && seconds - last.t < RECORD_INTERVAL_SECONDS) return;
    this.samples.push(postureSample(metrics, seconds, this.samples[0]));
  }

  getFrame() {
    const offset = this.trace.at(-1);
    return {
      balance: this.latest?.stabilityScore ?? null,
      posture: this.latest?.postureScore ?? null,
      boardStability: null,
      trunkInclination: this.latest?.trunkInclination ?? null,
      ap: offset?.ap ?? null,
      ml: offset?.ml ?? null,
      unit: "%",
      trace: this.trace,
      boardConnected: null,
      boardSampleCount: 0,
    };
  }

  getResults() {
    return buildResults({ acquisitionMode: "webcam", postureSamples: this.samples });
  }

  stop() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}

/** Body-centre offset from the image centre in percent of the frame, the webcam trace unit. */
function frameOffset(point) {
  return { ap: round((0.5 - point.y) * 100, 2), ml: round((point.x - 0.5) * 100, 2) };
}

function postureSample(metrics, seconds, first) {
  const { bodyCenter, shoulderCenter, hipCenter, headCenter } = metrics;
  const origin = first ? { x: first.bodyCenterX, y: first.bodyCenterY } : bodyCenter;
  return {
    t: round(seconds, 2),
    posture: metrics.postureScore,
    stability: metrics.stabilityScore,
    trunkInclination: metrics.trunkInclination,
    shoulderAsymmetry: metrics.shoulderAsymmetry,
    hipAsymmetry: metrics.hipAsymmetry,
    bodyCenterDeviation: metrics.bodyCenterDeviation,
    bodyCenterX: round(bodyCenter.x, 4),
    bodyCenterY: round(bodyCenter.y, 4),
    shoulderCenterX: round(shoulderCenter.x, 4),
    shoulderCenterY: round(shoulderCenter.y, 4),
    hipCenterX: round(hipCenter.x, 4),
    hipCenterY: round(hipCenter.y, 4),
    headCenterX: headCenter ? round(headCenter.x, 4) : null,
    headCenterY: headCenter ? round(headCenter.y, 4) : null,
    estimatedBodySway: round(Math.hypot(bodyCenter.x - origin.x, bodyCenter.y - origin.y) * 100, 2),
    handArmCompensation: metrics.handArmCompensation,
  };
}
