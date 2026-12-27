// Rule-based suggestions; every returned `reason`/key is a locale key under rehabExercises.
// Score bands match the stability classes used for assessments (80 stable, 65 moderate).

const STABLE_FROM = 80;
const MODERATE_FROM = 65;
const ASYMMETRY_PERCENT = 5;
// Accuracy is 0 for a body that stays where it started, so an engaged run sits around 50-80.
const ACCURACY_LOW = 45;
const ACCURACY_HIGH = 75;

/** Three exercises ordered for today's session, derived from the latest assessment. */
export function buildProgram(latestAssessment) {
  if (!latestAssessment) {
    return [
      { gameType: "stability_challenge", reason: "baseline", difficulty: "intro" },
      { gameType: "weight_shift_trainer", reason: "transferIntro", difficulty: "intro" },
      { gameType: "reach_touch", reason: "coordinatedReach", difficulty: "intro" },
    ];
  }
  const results = latestAssessment.results ?? {};
  const score = latestAssessment.totalScore ?? STABLE_FROM;
  const postureScore = results.postureStabilityScore ?? score;
  const asymmetric = Math.max(results.shoulderAsymmetry ?? 0, results.hipAsymmetry ?? 0) > ASYMMETRY_PERCENT;
  return [
    {
      gameType: "stability_challenge",
      reason: postureScore < STABLE_FROM ? "improveStatic" : "consolidateStatic",
      difficulty: score < 72 ? "intro" : "standard",
    },
    { gameType: "weight_shift_trainer", reason: "improveTransfer", difficulty: score < MODERATE_FROM ? "intro" : "standard" },
    asymmetric
      ? { gameType: "reach_touch", reason: "improveCoordination", difficulty: "standard" }
      : { gameType: "path_following", reason: "improveTrajectory", difficulty: "standard" },
  ];
}

/** Up to three follow-up suggestions for a completed, measured run. */
export function sessionRecommendations(result) {
  const keys = [];
  if (result.score >= 85) keys.push("excellent");
  else if (result.score >= 70) keys.push("good");

  if (result.accuracy != null && result.accuracy < ACCURACY_LOW) keys.push("accuracyLow");
  else if (result.accuracy >= ACCURACY_HIGH && keys.length < 2) keys.push("accuracyHigh");

  if (result.stability != null && result.stability < 55) keys.push("stabilityLow");
  else if (result.stability >= 80 && keys.length < 2) keys.push("stabilityHigh");

  if (result.successRate != null && result.successRate < 50 && keys.length < 3) keys.push("successLow");
  if (result.reactionTimeMs > 1200 && keys.length < 3) keys.push("reactionSlow");

  return keys.length ? keys.slice(0, 3) : ["balanced"];
}
