// The writes of the public demo page, applied to the snapshot in memory. They answer like the
// server's endpoints do (backend/app/api), so the app runs a whole visit without one.

const TREND_DELTA = 5;
const TREND_WINDOW = 3;
const FOLLOW_UP_BELOW = 65;
const DAY_MS = 86_400_000;

/** The server's response, null for a deletion, or undefined for a request the demo cannot serve. */
export function applyWrite(responses, path, method, body, now = new Date()) {
  const patientId = Number(path.match(/^\/patients\/(\d+)$/)?.[1]);
  const patients = responses["/patients"];
  const createdAt = now.toISOString();

  if (method === "POST" && path === "/patients") {
    const patient = { ...body, patient_code: body.patient_code ?? nextCode(patients, "patient_code", "BR", 1063), id: nextId(patients), is_demo: false, latest_score: null, last_assessment_date: null, status: "No sessions", created_at: createdAt, updated_at: createdAt };
    patients.unshift(patient);
    refreshDashboard(responses, now);
    return patient;
  }
  if (method === "PATCH" && patientId) {
    const patient = patients.find((item) => item.id === patientId);
    return patient && Object.assign(patient, body, { updated_at: createdAt });
  }
  if (method === "DELETE" && patientId) {
    responses["/patients"] = patients.filter((item) => item.id !== patientId);
    for (const list of ["/sessions", "/reports", "/rehab-games"]) responses[list] = responses[list].filter((item) => item.patient_id !== patientId);
    refreshDashboard(responses, now);
    return null;
  }
  if (method === "POST" && path === "/sessions") {
    const earlier = responses["/sessions"].filter((item) => item.patient_id === body.patient_id && sameProtocol(item, body) && isMeasured(item)).sort(byDate);
    const simulated = body.acquisition_mode === "demo";
    const session = {
      ...body,
      id: nextId(responses["/sessions"]),
      is_demo: simulated,
      status: classify(body.total_balance_score, earlier.map((item) => item.total_balance_score)),
      session_status: simulated ? "demo" : "complete",
      sample_count: body.posture_samples.length,
      tracking_quality: null,
      created_at: createdAt,
      updated_at: createdAt,
    };
    responses["/sessions"].unshift(session);
    refreshPatient(responses, body.patient_id);
    refreshDashboard(responses, now);
    return session;
  }
  if (method === "POST" && path === "/rehab-games") {
    const session = { ...body, id: nextId(responses["/rehab-games"]), created_at: createdAt };
    responses["/rehab-games"].unshift(session);
    return session;
  }
  if (method === "POST" && path === "/reports") {
    const session = responses["/sessions"].find((item) => item.id === body.session_id);
    if (!session) return undefined;
    const report = { id: nextId(responses["/reports"]), report_id: nextCode(responses["/reports"], "report_id", "R", 2600), patient_id: session.patient_id, session_id: session.id, language: body.language, acquisition_mode: session.acquisition_mode, generated_at: createdAt };
    responses["/reports"].unshift(report);
    return report;
  }
  return undefined;
}

function nextId(items) {
  return Math.max(0, ...items.map((item) => item.id)) + 1;
}

function nextCode(items, field, prefix, floor) {
  const numbers = items.map((item) => Number(String(item[field]).match(new RegExp(`^${prefix}-(\\d+)$`))?.[1] ?? 0));
  return `${prefix}-${Math.max(floor, ...numbers) + 1}`;
}

function byDate(a, b) {
  return Date.parse(a.created_at) - Date.parse(b.created_at);
}

function sameProtocol(a, b) {
  return a.test_type === b.test_type && a.visual_condition === b.visual_condition;
}

function isMeasured(session) {
  return session.acquisition_mode !== "demo" && session.total_balance_score != null;
}

function isReference(session) {
  return session.test_type === "static" && session.visual_condition === "eyes_open";
}

// Same rule as classify_session in backend/app/services/clinical_status.py.
function classify(score, earlierScores) {
  if (score == null) return null;
  const recent = earlierScores.slice(-TREND_WINDOW);
  const baseline = mean(recent);
  if (baseline != null && score <= baseline - TREND_DELTA) return "Declining";
  if (baseline != null && score >= baseline + TREND_DELTA) return "Improving";
  return score < FOLLOW_UP_BELOW ? "Follow-up" : "Stable";
}

function refreshPatient(responses, patientId) {
  const scored = responses["/sessions"].filter((item) => item.patient_id === patientId && isMeasured(item)).sort(byDate);
  const reference = scored.filter(isReference);
  const headline = (reference.length ? reference : scored).at(-1);
  const patient = responses["/patients"].find((item) => item.id === patientId);
  if (patient && headline) Object.assign(patient, { latest_score: headline.total_balance_score, status: headline.status, last_assessment_date: scored.at(-1).created_at });
}

/** The dashboard figures a write can change; the weekly clinic trend keeps the snapshot's values. */
function refreshDashboard(responses, now) {
  const patients = responses["/patients"];
  const sessions = responses["/sessions"].filter(isMeasured);
  const age = (session) => (now.getTime() - Date.parse(session.created_at)) / DAY_MS;
  const day = (date) => new Date(date).toDateString();
  const reference = sessions.filter(isReference);
  const average = mean(reference.filter((session) => age(session) <= 30).map((session) => session.total_balance_score));
  const before = mean(reference.filter((session) => age(session) > 30 && age(session) <= 60).map((session) => session.total_balance_score));
  const trend = average == null || before == null ? 0 : average - before;
  const count = (status) => patients.filter((patient) => patient.status === status).length;
  Object.assign(responses["/dashboard/kpis"], {
    total_patients: patients.length,
    active_patients: new Set(sessions.filter((session) => age(session) <= 30).map((session) => session.patient_id)).size,
    average_score: average == null ? null : Math.round(average * 10) / 10,
    trend_value: Math.round(Math.abs(trend) * 10) / 10,
    trend_direction: trend >= 0 ? "up" : "down",
    visits_today: new Set(sessions.filter((session) => day(session.created_at) === day(now)).map((session) => session.patient_id)).size,
    visits_this_week: new Set(sessions.filter((session) => age(session) <= 7).map((session) => `${session.patient_id} ${day(session.created_at)}`)).size,
  });
  Object.assign(responses["/dashboard/patient-status-distribution"], { stable: count("Stable"), improving: count("Improving"), follow_up: count("Follow-up"), declining: count("Declining"), no_sessions: count("No sessions") });
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}
