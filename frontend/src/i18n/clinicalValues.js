// Clinical data values are stored in English (or as enum codes) and translated for display.
function clinicalValue(t, group, value) {
  if (value == null || value === "") return "–";
  const map = t.clinicalTerms[group];
  const raw = String(value);
  return map[raw] ?? map[raw.toLowerCase()] ?? map[raw.toLowerCase().replaceAll(" ", "_")] ?? raw;
}

export const pathologyLabel = (t, value) => clinicalValue(t, "pathologies", value);
export const goalLabel = (t, value) => clinicalValue(t, "goals", value);
export const testTypeLabel = (t, value) => clinicalValue(t, "testTypes", value);
export const conditionLabel = (t, value) => clinicalValue(t, "visualConditions", value);
export const sideLabel = (t, value) => clinicalValue(t, "sides", value);
export const sexLabel = (t, value) => clinicalValue(t, "sexes", value);
export const gameLabel = (t, value) => clinicalValue(t, "games", value);
export const acquisitionModeLabel = (t, value) => clinicalValue(t, "acquisitionModes", value);
export const supportRingLabel = (t, value) => clinicalValue(t, "supportRings", value);

export function statusLabel(t, status) {
  const labels = {
    Stable: t.statusStable,
    Improving: t.statusImproving,
    "Follow-up": t.statusFollowUp,
    Declining: t.statusDeclining,
    "No sessions": t.statusNoSessions,
  };
  return labels[status] ?? t.statusNoSessions;
}

/** "Static · Eyes open": a test type and vision condition, the unit scores are tracked in. */
export function protocolLabel(t, protocol) {
  return `${testTypeLabel(t, protocol.testType)} · ${conditionLabel(t, protocol.visualCondition)}`;
}
