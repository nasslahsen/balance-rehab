import { snapshotGet, snapshotWrite } from "../offline/snapshot.js";
import {
  patientFromApi,
  patientToApi,
  rehabSessionFromApi,
  rehabSessionToApi,
  reportFromApi,
  sessionFromApi,
  sessionToApi,
} from "./mappers.js";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/+$/, "");


export class ApiError extends Error {
  constructor(status, detail) {
    super(detail ?? `HTTP ${status}`);
    this.status = status;
  }
}

export class OfflineError extends Error {
  constructor() {
    super("Backend unreachable");
  }
}

/** Built for the public demo page: without a server, changes are kept in the page until it is reloaded. */
export const BROWSER_DEMO = import.meta.env.VITE_BROWSER_DEMO === "1";

let offline = false;

export function setOfflineMode(value) {
  offline = value;
}

async function request(path, { method = "GET", body } = {}) {
  if (offline) {
    if (method !== "GET") {
      if (!BROWSER_DEMO) throw new OfflineError();
      const result = await snapshotWrite(path, method, body);
      if (result === undefined) throw new OfflineError();
      return result;
    }
    const data = await snapshotGet(path);
    if (data == null) throw new ApiError(404);
    return data;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new OfflineError();
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof payload?.detail === "string" ? payload.detail : undefined);
  }
  return response.status === 204 ? null : response.json();
}

export async function probeHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export const api = {
  seedDemoData: (reset = false) => request(`/demo/seed?reset=${reset}`, { method: "POST" }),

  dashboard: async () => {
    const [kpis, clinicTrend, statusDistribution, recentAssessments] = await Promise.all([
      request("/dashboard/kpis"),
      request("/dashboard/clinic-trend?weeks=12"),
      request("/dashboard/patient-status-distribution"),
      request("/dashboard/recent-assessments?limit=8"),
    ]);
    return { kpis, clinicTrend, statusDistribution, recentAssessments };
  },

  patients: async () => (await request("/patients")).map(patientFromApi),
  createPatient: async (patient) => patientFromApi(await request("/patients", { method: "POST", body: patientToApi(patient) })),
  updatePatient: async (id, patient) => {
    const { patient_code: _code, ...changes } = patientToApi(patient);
    return patientFromApi(await request(`/patients/${id}`, { method: "PATCH", body: changes }));
  },
  deletePatient: (id) => request(`/patients/${id}`, { method: "DELETE" }),

  sessions: async () => (await request("/sessions")).map(sessionFromApi),
  createSession: async (session) => sessionFromApi(await request("/sessions", { method: "POST", body: sessionToApi(session) })),
  sessionReportData: async (id) => {
    const data = await request(`/sessions/${id}/report-data`);
    return { patient: patientFromApi(data.patient), session: sessionFromApi(data.session) };
  },

  reports: async () => (await request("/reports")).map(reportFromApi),
  createReport: async ({ sessionId, language }) => reportFromApi(await request("/reports", { method: "POST", body: { session_id: sessionId, language } })),

  rehabSessions: async () => (await request("/rehab-games")).map(rehabSessionFromApi),
  createRehabSession: async (session) => rehabSessionFromApi(await request("/rehab-games", { method: "POST", body: rehabSessionToApi(session) })),

  fallRiskStatus: () => request("/ml/fall-risk/status"),
  trainFallRiskModel: () => request("/ml/fall-risk/train", { method: "POST" }),

  esp32Ports: () => request("/esp32/ports"),
  esp32Status: () => request("/esp32/status"),
  esp32Connect: ({ port, baudRate }) => request("/esp32/connect", { method: "POST", body: { port, baud_rate: baudRate } }),
  esp32Disconnect: () => request("/esp32/disconnect", { method: "POST" }),
  esp32Packets: (after) => request(`/esp32/packets?after=${after}`),
  esp32Calibrate: (durationSeconds = 4) => request("/esp32/calibrate", { method: "POST", body: { duration_seconds: durationSeconds } }),
  esp32Zero: () => request("/esp32/zero", { method: "POST" }),
};
