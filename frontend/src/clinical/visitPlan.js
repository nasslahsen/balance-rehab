import { isSimulated } from "../assessment/modes.js";
import { PROTOCOLS, REFERENCE_PROTOCOL, dayKey, protocolId } from "./visits.js";

// The pair every visit needs: it gives the reference score and the Romberg quotient. The dynamic
// trials are offered next but never hold the visit back.
const ESSENTIAL = ["static_eyes_open", "static_eyes_closed"];

/**
 * Where today's visit stands, in the order it is worked through: assess, train, report.
 * `next` names the step to do now ("done" once all three are), `nextProtocol` the first condition
 * not recorded yet, and `reportSession` the trial the visit's report opens on. Simulated trials and
 * runs describe no patient, so they only count with `includeSimulated` (after a simulated run,
 * to walk through the rest of the visit).
 */
export function visitPlan({ sessions, rehabSessions = [], reports = [], now = new Date(), includeSimulated = false }) {
  const today = dayKey(now);
  const counts = (item) => (includeSimulated || !isSimulated(item.acquisitionMode)) && dayKey(item.createdAt) === today;
  const trials = {};
  for (const session of sessions.filter(counts).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))) {
    trials[protocolId(session.testType, session.visualCondition)] = session;
  }
  const recorded = Object.values(trials);
  const runs = rehabSessions.filter(counts);
  const recordedIds = new Set(sessions.filter(counts).map((session) => session.id));
  const reported = reports.some((report) => dayKey(report.generatedAt) === today && recordedIds.has(report.sessionId));
  const assessed = ESSENTIAL.every((id) => trials[id]);
  return {
    conditions: PROTOCOLS.map((protocol) => ({ ...protocol, trial: trials[protocol.id] ?? null })),
    recordedCount: recorded.length,
    nextProtocol: PROTOCOLS.find((protocol) => !trials[protocol.id]) ?? null,
    assessed,
    runs,
    trained: runs.length > 0,
    reported,
    reportSession: trials[REFERENCE_PROTOCOL] ?? recorded.at(-1) ?? null,
    next: !assessed ? "assess" : !runs.length ? "train" : !reported ? "report" : "done",
  };
}
