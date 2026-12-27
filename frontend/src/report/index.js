import { jsPDF } from "jspdf";
import { buildSwayTrace } from "../analysis/swayTrace.js";
import { drawFooters, drawHeader } from "./header.js";
import { drawIndicatorsPage } from "./indicatorsPage.js";
import { logoReady } from "./logo.js";
import { drawProgressPage, reportVisits } from "./progressPage.js";
import { drawSummaryPage } from "./summaryPage.js";
import { drawSwayPage } from "./swayPage.js";
import { drawVisitPage } from "./visitPage.js";
import { isDemoSession, isoDay } from "./values.js";

const FIRST_PAGE_TOP = 50;
const PAGE_TOP = 28;

/**
 * Builds the session report in the language of `t` and returns the jsPDF document.
 * `history` is the patient's session list, for the page on progress over the visits.
 */
export function createSessionReport({ patient, session, romberg, visitTrials, history = [], clinician, t }) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const generatedAt = new Date();
  const sessionDate = session.createdAt ?? generatedAt;
  const isDemo = isDemoSession(session);
  const headerInfo = { t, patient, sessionDate, clinician };
  const ctx = {
    doc,
    y: FIRST_PAGE_TOP,
    newPage() {
      doc.addPage();
      drawHeader(doc, headerInfo, { compact: true });
      ctx.y = PAGE_TOP;
    },
  };
  const trace = buildSwayTrace(session.results);
  const page = { t, patient, session, romberg, visitTrials, sessionDate, clinician, generatedAt, isDemo, trace, visits: reportVisits(history, session) };

  drawHeader(doc, headerInfo);
  drawSummaryPage(ctx, page);
  if (page.visits.length > 1) {
    ctx.newPage();
    drawProgressPage(ctx, page);
  }
  if (visitTrials) {
    ctx.newPage();
    drawVisitPage(ctx, page);
  }
  ctx.newPage();
  drawSwayPage(ctx, page);
  if (trace.source !== "none") ctx.newPage();
  drawIndicatorsPage(ctx, page);
  drawFooters(doc, { t, generatedAt, isDemo });
  return doc;
}

/** The report as a file ready to show or save: { fileName, blob }. */
export async function buildSessionReport(content) {
  await logoReady;
  const { patient, session } = content;
  const doc = createSessionReport(content);
  return { fileName: `${patient.patientCode}_${isoDay(session.createdAt ?? new Date())}.pdf`, blob: doc.output("blob") };
}
