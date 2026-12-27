import { describe, expect, it } from "vitest";

import { sessionFromApi } from "../api/mappers.js";
import { buildSwayTrace } from "../analysis/swayTrace.js";
import snapshot from "./snapshot.json";
import { snapshotGet } from "./snapshot.js";

const recorded = (mode) => snapshot.responses["/sessions"].find((session) => session.acquisition_mode === mode);
const traceOf = async ({ id }) => buildSwayTrace(sessionFromApi((await snapshotGet(`/sessions/${id}/report-data`)).session).results);

describe("the offline demo's recordings", () => {
  it("draws the same sway area as the one the server stored", async () => {
    const session = recorded("combined");
    const trace = await traceOf(session);
    expect(trace.source).toBe("board");
    expect(Math.abs(trace.ellipse.area / session.ellipse_area_95 - 1)).toBeLessThan(0.01);
    expect(trace.samples.at(-1).t).toBeCloseTo(session.duration_seconds, 0);
  });

  it("keeps the body centre of a webcam trial", async () => {
    const trace = await traceOf(recorded("webcam"));
    expect(trace.source).toBe("webcam");
    expect(trace.samples.length).toBeGreaterThan(100);
  });
});
