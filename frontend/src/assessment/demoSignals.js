import { postureScore } from "../webcam/poseMetrics.js";
import { round, stabilityFromSway } from "./metrics.js";

export const DEMO_SAMPLE_RATE_HZ = 10;

const BASE_SWAY_CM = 0.9;
const WEBCAM_PER_CM = 0.004;

/**
 * Simulated board and posture signals for demo mode: slow postural oscillation, a drifting
 * baseline, measurement noise and a few brief perturbations. They are shaped like recorded
 * samples so the same indicator code runs on them, and are always labelled as simulated.
 */
export function simulateSignals({ testType, visualCondition, durationSeconds }) {
  const amplitude = BASE_SWAY_CM * (testType === "dynamic" ? 1.8 : 1) * (visualCondition === "eyes_closed" ? 1.4 : 1);
  const phase = Array.from({ length: 4 }, () => Math.random() * 2 * Math.PI);
  const stance = {
    lean: (Math.random() - 0.5) * 0.04,
    trunk: 2 + Math.random() * 3,
    shoulder: 1 + Math.random() * 2.5,
    hip: 1 + Math.random() * 2.5,
  };
  const perturbations = Array.from({ length: Math.round((Math.random() * 2 * durationSeconds) / 30) }, () => ({
    at: Math.random() * durationSeconds,
    gain: 2 + Math.random() * 2,
  }));

  const sensorSamples = [];
  const postureSamples = [];
  let driftAp = 0;
  let driftMl = 0;

  for (let index = 0; index <= durationSeconds * DEMO_SAMPLE_RATE_HZ; index += 1) {
    const t = index / DEMO_SAMPLE_RATE_HZ;
    const gain = perturbations.reduce((current, item) => (Math.abs(t - item.at) < 0.8 ? Math.max(current, item.gain) : current), 1);
    driftAp = driftAp * 0.98 + noise(0.05 * amplitude);
    driftMl = driftMl * 0.98 + noise(0.05 * amplitude);
    const ap = gain * amplitude * oscillation(t, 0.23, 0.61, phase[0], phase[1]) + driftAp + noise(0.08 * amplitude);
    const ml = gain * amplitude * 0.8 * oscillation(t, 0.19, 0.53, phase[2], phase[3]) + driftMl + noise(0.08 * amplitude);
    sensorSamples.push({ t: round(t, 2), ap: round(ap, 3), ml: round(ml, 3), stability: stabilityFromSway(ap, ml) });
    postureSamples.push(simulatedPosture(t, ap, ml, stance));
  }

  return { sensorSamples, postureSamples };
}

function simulatedPosture(t, ap, ml, stance) {
  const bodyCenterX = 0.5 + stance.lean + ml * WEBCAM_PER_CM;
  const bodyCenterY = 0.52 - ap * WEBCAM_PER_CM;
  const metrics = {
    trunkInclination: round(Math.abs(stance.trunk + ap * 0.5 + noise(0.2)), 1),
    shoulderAsymmetry: round(Math.abs(stance.shoulder + noise(0.2)), 1),
    hipAsymmetry: round(Math.abs(stance.hip + noise(0.2)), 1),
    bodyCenterDeviation: round(Math.abs(bodyCenterX - 0.5) * 100, 1),
  };
  return {
    t: round(t, 2),
    posture: postureScore(metrics),
    ...metrics,
    bodyCenterX: round(bodyCenterX, 4),
    bodyCenterY: round(bodyCenterY, 4),
    shoulderCenterX: round(bodyCenterX, 4),
    shoulderCenterY: round(bodyCenterY - 0.15, 4),
    hipCenterX: round(bodyCenterX, 4),
    hipCenterY: round(bodyCenterY + 0.15, 4),
  };
}

function oscillation(t, slowHz, fastHz, slowPhase, fastPhase) {
  return 0.7 * Math.sin(2 * Math.PI * slowHz * t + slowPhase) + 0.3 * Math.sin(2 * Math.PI * fastHz * t + fastPhase);
}

function noise(scale) {
  return (Math.random() * 2 - 1) * scale;
}
