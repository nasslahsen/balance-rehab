import { interpolate } from "../i18n/index.js";

/**
 * Plain-language reading of an assessment, generated in the active UI language each time it
 * is shown (nothing is stored), from the indicators in `results` and the test protocol.
 */

export const STABLE_FROM = 80;
export const MODERATE_FROM = 65;
const HIGH_AP_SWAY_CM = 3;
const HIGH_ML_SWAY_CM = 2.5;
const TRUNK_DEVIATION_DEG = 6;
const ASYMMETRY_PERCENT = 5;
const BODY_CENTER_PERCENT = 8;
const DYNAMIC_LIMITED_BELOW = 70;
const EYES_CLOSED_LIMITED_BELOW = 75;

export function stabilityClass(score) {
  if (score == null) return null;
  if (score >= STABLE_FROM) return "Stable";
  if (score >= MODERATE_FROM) return "Moderate instability";
  return "High instability";
}

export function stabilityClassLabel(t, score) {
  const labels = {
    Stable: t.narrative.stable,
    "Moderate instability": t.narrative.moderateInstability,
    "High instability": t.narrative.highInstability,
  };
  return labels[stabilityClass(score)] ?? t.narrative.notAvailable;
}

export function interpretation(t, results, protocol) {
  const phrases = {
    Stable: t.narrative.statusStable,
    "Moderate instability": t.narrative.statusModerate,
    "High instability": t.narrative.statusHigh,
  };
  const status = phrases[stabilityClass(results.totalBalanceScore)];
  if (!status) return t.narrative.noScore;
  const condition = protocol.testType === "dynamic" ? t.narrative.dynamicCondition : t.narrative.staticCondition;
  if (results.acquisitionMode === "demo") return interpolate(t.narrative.demoInterpretation, { status, condition });
  if (results.acquisitionMode === "webcam") return interpolate(t.narrative.webcamInterpretation, { status });
  return interpolate(t.narrative.interpretation, { status, condition });
}

export function recommendations(t, results, protocol) {
  const score = results.totalBalanceScore;
  const items = [
    results.meanSwayMl > HIGH_ML_SWAY_CM && t.narrative.recoLateralSway,
    results.meanSwayAp > HIGH_AP_SWAY_CM && t.narrative.recoAnteriorPosteriorSway,
    results.trunkDeviation > TRUNK_DEVIATION_DEG && t.narrative.recoTrunkDeviation,
    results.shoulderAsymmetry > ASYMMETRY_PERCENT && t.narrative.recoShoulderAsymmetry,
    results.hipAsymmetry > ASYMMETRY_PERCENT && t.narrative.recoHipAsymmetry,
    protocol.testType === "dynamic" && score < DYNAMIC_LIMITED_BELOW && t.narrative.recoDynamicLimited,
    protocol.visualCondition === "eyes_closed" && score < EYES_CLOSED_LIMITED_BELOW && t.narrative.recoEyesClosed,
  ].filter(Boolean);
  return items.length ? items : [t.narrative.recoStable];
}

export function postureWarnings(t, metrics) {
  const warnings = [
    metrics.trunkDeviation > TRUNK_DEVIATION_DEG && t.narrative.warningTrunkDeviation,
    metrics.shoulderAsymmetry > ASYMMETRY_PERCENT && t.narrative.warningShoulderAsymmetry,
    metrics.hipAsymmetry > ASYMMETRY_PERCENT && t.narrative.warningHipAsymmetry,
    metrics.bodyCenterDeviation > BODY_CENTER_PERCENT && t.narrative.warningBodyCenterDeviation,
  ].filter(Boolean);
  return warnings.length ? warnings : [t.narrative.warningWithinRange];
}
