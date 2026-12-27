import { isSimulated } from "./modes.js";

/** Trials further apart than this are not treated as the same visit. */
export const SAME_VISIT_HOURS = 24;

const MEASURES = [
  { key: "ellipseArea95", name: "area" },
  { key: "swayVelocity", name: "velocity" },
];

/**
 * Romberg quotients (eyes closed / eyes open) for a session and the nearest opposite-vision trial
 * of the same patient and test type recorded within the same visit. Simulated recordings are only
 * paired with simulated recordings. Returns null when there is no such trial.
 */
export function rombergQuotients(session, sessions) {
  const results = session.results ?? {};
  const time = Date.parse(session.createdAt);
  const opposite = session.visualCondition === "eyes_closed" ? "eyes_open" : "eyes_closed";
  const simulated = isSimulated(results.acquisitionMode);
  const partner = sessions
    .filter(
      (other) =>
        other.id !== session.id &&
        other.patientId === session.patientId &&
        other.testType === session.testType &&
        other.visualCondition === opposite &&
        isSimulated(other.results?.acquisitionMode) === simulated &&
        Math.abs(Date.parse(other.createdAt) - time) <= SAME_VISIT_HOURS * 3600 * 1000,
    )
    .sort((a, b) => Math.abs(Date.parse(a.createdAt) - time) - Math.abs(Date.parse(b.createdAt) - time))[0];
  if (!partner) return null;

  const [closed, open] = opposite === "eyes_open" ? [results, partner.results] : [partner.results, results];
  const quotients = Object.fromEntries(MEASURES.map(({ key, name }) => [name, closed[key] > 0 && open[key] > 0 ? closed[key] / open[key] : null]));
  if (quotients.area == null && quotients.velocity == null) return null;
  return { ...quotients, partner };
}
