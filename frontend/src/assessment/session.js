import { isSimulated } from "./modes.js";

/**
 * Canonical session for `onSaveSession` (see sessionToApi in api/mappers.js). The status is
 * omitted: the backend classifies it against the patient's previous sessions.
 * `createdAt` and `isDemo` are only used when a report is downloaded before saving.
 */
export function buildSession({ patientId, config, results, recordedSeconds, recordedAt, clinicianImpression }) {
  return {
    patientId,
    createdAt: recordedAt,
    isDemo: isSimulated(results.acquisitionMode),
    testType: config.testType,
    supportRing: config.testType === "dynamic" ? "removed" : "installed",
    visualCondition: config.visualCondition,
    durationSeconds: Math.max(1, Math.round(recordedSeconds)),
    notes: config.notes.trim(),
    acquisitionMode: results.acquisitionMode,
    clinicianImpression: clinicianImpression.trim(),
    totalScore: results.totalBalanceScore,
    boardScore: results.boardStabilityScore,
    postureScore: results.postureStabilityScore,
    results,
  };
}
