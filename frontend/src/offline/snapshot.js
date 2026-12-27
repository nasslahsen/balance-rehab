import { applyWrite } from "./demoWrites.js";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?=$|T)/;

let snapshot;

async function loadSnapshot() {
  snapshot ??= import("./snapshot.json").then(({ default: data }) => {
    const offsetDays = daysBetween(data.generatedAt, localDateString(new Date()));
    const responses = shiftDates(data.responses, offsetDays);
    // Opened in the morning, the clinic's last visits would lie later today: end them yesterday.
    const latest = Math.max(...responses["/sessions"].map((session) => Date.parse(session.created_at)));
    return latest > Date.now() ? shiftDates(responses, -1) : responses;
  });
  return snapshot;
}

let signals;

/** The recorded samples of a snapshot session, unpacked from backend/scripts/export_offline_snapshot.py. */
async function snapshotSamples(sessionId) {
  signals ??= import("./snapshotSignals.json").then(({ default: data }) => data);
  const signal = (await signals)[sessionId];
  if (!signal) return {};
  const board = signal.source === "board";
  const [keys, scale] = board ? [["anterior_posterior_sway", "medial_lateral_sway"], 100] : [["body_center_x", "body_center_y"], 10_000];
  let time = 0;
  const samples = signal.gaps.map((gap, index) => {
    time += gap;
    return { timestamp_ms: time, [keys[0]]: signal.values[0][index] / scale, [keys[1]]: signal.values[1][index] / scale };
  });
  return board ? { sensor_samples: samples } : { posture_samples: samples };
}

export async function snapshotGet(path) {
  const responses = await loadSnapshot();
  if (path in responses) return responses[path];

  const reportData = path.match(/^\/sessions\/(\d+)\/report-data$/);
  if (reportData) {
    const session = responses["/sessions"].find((item) => item.id === Number(reportData[1]));
    const patient = responses["/patients"].find((item) => item.id === session?.patient_id);
    if (session && patient) return { patient, session: { sensor_samples: [], posture_samples: [], ...(await snapshotSamples(session.id)), ...session } };
  }

  if (path === "/ml/fall-risk/status") return { trained: false };
  return null;
}

export async function snapshotWrite(path, method, body) {
  return applyWrite(await loadSnapshot(), path, method, body);
}

function shiftDates(value, offsetDays) {
  if (Array.isArray(value)) return value.map((item) => shiftDates(item, offsetDays));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shiftDates(item, offsetDays)]));
  }
  if (typeof value === "string" && offsetDays !== 0) {
    const match = value.match(ISO_DATE);
    if (match) {
      const shifted = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offsetDays));
      return shifted.toISOString().slice(0, 10) + value.slice(10);
    }
  }
  return value;
}

function daysBetween(fromIsoDate, toIsoDate) {
  return Math.round((Date.parse(toIsoDate) - Date.parse(fromIsoDate)) / 86_400_000);
}

function localDateString(date) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
