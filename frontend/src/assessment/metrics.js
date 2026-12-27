import { predictionEllipse } from "../analysis/predictionEllipse.js";

/**
 * Assessment indicators computed from recorded samples. The rules mirror
 * backend/app/services/board_metrics.py, posture_metrics.py and clinical_status.py so the
 * bilan shown before saving matches what the server stores.
 */

const SWAY_PENALTY_PER_CM = 10;
const UNSTABLE_BELOW = 65;
const RECOVERED_ABOVE = 70;
const BOARD_WEIGHT = 0.6;
const POSTURE_WEIGHT = 0.4;

const EMPTY_BOARD_INDICATORS = {
  boardStabilityScore: null,
  meanSwayAp: null,
  meanSwayMl: null,
  maxSwayAp: null,
  maxSwayMl: null,
  meanResultantSway: null,
  maxResultantSway: null,
  rmsSway: null,
  pathLength: null,
  sensorQuality: null,
  swayVelocity: null,
  ellipseArea95: null,
  instabilityEvents: null,
};

export function stabilityFromSway(ap, ml) {
  return round(Math.max(0, Math.min(100, 100 - Math.hypot(ap, ml) * SWAY_PENALTY_PER_CM)), 1);
}

export function compositeScore(boardScore, postureScore) {
  if (boardScore != null && postureScore != null) return round(boardScore * BOARD_WEIGHT + postureScore * POSTURE_WEIGHT, 1);
  return boardScore ?? postureScore ?? null;
}

/**
 * Valid samples with sway relative to the trial's mean position (Prieto et al., 1996), as on the
 * server: the live baseline is zeroed from one packet, so the board's tilt at that instant would
 * otherwise add a constant offset to every distance and to the score.
 */
function centeredOnMeanPosition(sensorSamples) {
  const valid = sensorSamples.filter((sample) => Number.isFinite(sample.ap) && Number.isFinite(sample.ml));
  if (!valid.length) return [];
  const meanAp = mean(valid.map((sample) => sample.ap));
  const meanMl = mean(valid.map((sample) => sample.ml));
  return valid.map((sample) => {
    const ap = sample.ap - meanAp;
    const ml = sample.ml - meanMl;
    return { ...sample, ap, ml, stability: stabilityFromSway(ap, ml) };
  });
}

function boardIndicators(sensorSamples) {
  const samples = centeredOnMeanPosition(sensorSamples);
  if (!samples.length) return EMPTY_BOARD_INDICATORS;

  const ap = samples.map((sample) => Math.abs(sample.ap));
  const ml = samples.map((sample) => Math.abs(sample.ml));
  const resultant = samples.map((sample) => Math.hypot(sample.ap, sample.ml));
  const pathLength = samples.slice(1).reduce((sum, sample, index) => sum + Math.hypot(sample.ap - samples[index].ap, sample.ml - samples[index].ml), 0);
  const span = samples.length > 1 ? samples.at(-1).t - samples[0].t : 0;

  return {
    boardStabilityScore: round(mean(samples.map((sample) => sample.stability)), 1),
    meanSwayAp: round(mean(ap), 2),
    meanSwayMl: round(mean(ml), 2),
    maxSwayAp: round(Math.max(...ap), 2),
    maxSwayMl: round(Math.max(...ml), 2),
    meanResultantSway: round(mean(resultant), 2),
    maxResultantSway: round(Math.max(...resultant), 2),
    rmsSway: round(Math.sqrt(mean(resultant.map((value) => value * value))), 2),
    pathLength: round(pathLength, 2),
    sensorQuality: round((100 * samples.length) / sensorSamples.length, 1),
    swayVelocity: round(span > 0 ? pathLength / span : 0, 2),
    ellipseArea95: samples.length >= 3 ? round(predictionEllipse(samples).area, 2) : null,
    instabilityEvents: countInstabilityEvents(samples),
  };
}

function postureIndicators(postureSamples) {
  return {
    postureStabilityScore: averageOf(postureSamples, "posture"),
    trunkDeviation: averageOf(postureSamples, "trunkInclination"),
    shoulderAsymmetry: averageOf(postureSamples, "shoulderAsymmetry"),
    hipAsymmetry: averageOf(postureSamples, "hipAsymmetry"),
    bodyCenterDeviation: averageOf(postureSamples, "bodyCenterDeviation"),
  };
}

export function buildResults({ acquisitionMode, sensorSamples = [], postureSamples = [] }) {
  const board = boardIndicators(sensorSamples);
  const posture = postureIndicators(postureSamples);
  return {
    acquisitionMode,
    availableMetrics: { board: board.boardStabilityScore != null, posture: posture.postureStabilityScore != null },
    totalBalanceScore: compositeScore(board.boardStabilityScore, posture.postureStabilityScore),
    ...board,
    ...posture,
    sampleCount: postureSamples.length,
    trackingQuality: trackingQuality(postureSamples),
    boardSeconds: sensorSamples.length ? round(sensorSamples.at(-1).t - sensorSamples[0].t, 1) : null,
    sensorSamples,
    postureSamples,
  };
}

/** Share of posture samples with a usable pose, from 0 to 1 (0 without posture samples). */
function trackingQuality(postureSamples) {
  if (!postureSamples.length) return 0;
  const usable = postureSamples.filter((sample) => sample.posture != null || sample.bodyCenterX != null).length;
  return round(usable / postureSamples.length, 3);
}

function countInstabilityEvents(samples) {
  let events = 0;
  let inEvent = false;
  samples.forEach((sample) => {
    if (!inEvent && sample.stability < UNSTABLE_BELOW) {
      events += 1;
      inEvent = true;
    } else if (inEvent && sample.stability > RECOVERED_ABOVE) {
      inEvent = false;
    }
  });
  return events;
}

function averageOf(samples, key) {
  const values = samples.map((sample) => sample[key]).filter(Number.isFinite);
  return values.length ? round(mean(values), 1) : null;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
