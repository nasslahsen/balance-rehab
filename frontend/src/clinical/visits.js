import { isSimulated } from "../assessment/modes.js";

// A visit is every trial of one patient recorded on the same calendar day. Each protocol is
// tracked on its own: eyes closed and dynamic trials score lower by design, so a visit's
// trials are never averaged together or drawn on one line.
export const PROTOCOLS = [
  { id: "static_eyes_open", testType: "static", visualCondition: "eyes_open" },
  { id: "static_eyes_closed", testType: "static", visualCondition: "eyes_closed" },
  { id: "dynamic_eyes_open", testType: "dynamic", visualCondition: "eyes_open" },
  { id: "dynamic_eyes_closed", testType: "dynamic", visualCondition: "eyes_closed" },
];
export const REFERENCE_PROTOCOL = PROTOCOLS[0].id;

export function protocolId(testType, visualCondition) {
  return `${testType}_${visualCondition}`;
}

export function dayKey(date) {
  const value = new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

/**
 * Measured assessment sessions (the app's session objects) grouped into visits, oldest first:
 * { key, date, trials: { [protocolId]: session } }. When a protocol was recorded twice in a day
 * the later trial counts. Simulated sessions describe no patient and are left out.
 */
export function groupVisits(sessions) {
  const visits = new Map();
  const ordered = sessions.filter((session) => !isSimulated(session.acquisitionMode)).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  for (const session of ordered) {
    const key = dayKey(session.createdAt);
    const visit = visits.get(key) ?? { key, date: session.createdAt, trials: {} };
    visit.trials[protocolId(session.testType, session.visualCondition)] = session;
    visits.set(key, visit);
  }
  return [...visits.values()];
}

/** Protocols recorded at least once, in the fixed protocol order. */
export function recordedProtocols(visits) {
  return PROTOCOLS.filter((protocol) => visits.some((visit) => visit.trials[protocol.id]));
}

/** The visit's trial of `protocol`, and the change of its score since the previous visit that recorded it. */
export function trialWithChange(visits, index, protocol) {
  const trial = visits[index].trials[protocol];
  if (!trial) return { trial: null, change: null };
  const previous = visits
    .slice(0, index)
    .reverse()
    .find((visit) => visit.trials[protocol]?.totalScore != null)?.trials[protocol];
  const change = trial.totalScore != null && previous ? trial.totalScore - previous.totalScore : null;
  return { trial, change };
}

/** Romberg quotients of a visit (eyes closed over eyes open, same test type), when both trials exist. */
export function visitRomberg(visit, testType = "static") {
  const open = visit.trials[protocolId(testType, "eyes_open")]?.results;
  const closed = visit.trials[protocolId(testType, "eyes_closed")]?.results;
  if (!open || !closed) return null;
  const ratio = (key) => (open[key] > 0 && closed[key] > 0 ? closed[key] / open[key] : null);
  return { open, closed, area: ratio("ellipseArea95"), velocity: ratio("swayVelocity") };
}
