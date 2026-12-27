import { PROTOCOLS, protocolId } from "../clinical/visits.js";
import { isSimulated } from "./modes.js";
import { SAME_VISIT_HOURS } from "./romberg.js";

/**
 * The board trials recorded in the same visit as `session`, one per protocol (the nearest in time),
 * as { [protocolId]: session }, with `session` itself under its own protocol. Simulated recordings
 * are only grouped with simulated recordings. Returns null when there is nothing to compare.
 */
export function visitBoardTrials(session, sessions) {
  if (!hasBoardMeasures(session)) return null;
  const time = Date.parse(session.createdAt);
  const simulated = isSimulated(session.results.acquisitionMode);
  const distance = (other) => Math.abs(Date.parse(other.createdAt) - time);
  const candidates = sessions
    .filter(
      (other) =>
        other.patientId === session.patientId &&
        hasBoardMeasures(other) &&
        isSimulated(other.results.acquisitionMode) === simulated &&
        distance(other) <= SAME_VISIT_HOURS * 3600 * 1000,
    )
    .sort((a, b) => distance(a) - distance(b));

  const own = protocolId(session.testType, session.visualCondition);
  const trials = {};
  for (const { id } of PROTOCOLS) {
    const trial = id === own ? session : candidates.find((other) => protocolId(other.testType, other.visualCondition) === id);
    if (trial) trials[id] = trial;
  }
  return Object.keys(trials).length > 1 ? trials : null;
}

/** How many times larger a measure is in trial `to` than in trial `from`, or null when either lacks it. */
export function measureRatio(from, to, key) {
  const before = from?.results[key];
  const after = to?.results[key];
  return before > 0 && after > 0 ? after / before : null;
}

function hasBoardMeasures(session) {
  return session.results?.ellipseArea95 != null && session.results?.boardStabilityScore != null;
}
