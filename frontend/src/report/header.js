import { interpolate } from "../i18n/index.js";
import { formatDateTime } from "../i18n/format.js";
import { drawLogo } from "./logo.js";
import { setFont, write } from "./primitives.js";
import { FILL, FOOTER_LINE_Y, INK, MARGIN, PAGE_W, RAINBOW } from "./theme.js";

const BAND_H = 40;

/** First page: a full-width blue band. Later pages: the same information in one light line. */
export function drawHeader(doc, { t, patient, sessionDate, clinician }, { compact = false } = {}) {
  const record = `${patient.patientCode} · ${formatDateTime(sessionDate)}`;
  if (compact) {
    rainbow(doc, 0, 2.4);
    drawLogo(doc, MARGIN, 9, 11);
    lines(doc, MARGIN + 14, "left", [[t.appName, 14, 13, INK.text], [t.reportTitle, 19, 9, INK.muted]]);
    lines(doc, PAGE_W - MARGIN, "right", [[patient.fullName, 14, 10, INK.text], [record, 19, 9, INK.muted]]);
    return;
  }
  doc.setFillColor(...FILL.blue);
  doc.rect(0, 0, PAGE_W, BAND_H, "F");
  rainbow(doc, BAND_H, 3);
  doc.setFillColor(...INK.white);
  doc.roundedRect(MARGIN, 9, 22, 22, 4, 4, "F");
  drawLogo(doc, MARGIN + 2.5, 11.5, 17);
  lines(doc, MARGIN + 28, "left", [
    [t.reportTitle, 16.5, 23, INK.white],
    [`${patient.fullName} · ${record}`, 24, 11, INK.white],
    [`${t.appName} · ${clinician.name}, ${clinician.role}`, 30, 9.5, INK.white],
  ]);
}

/** Lines of text at one edge, as [text, y, size, color]; the first one is bold. */
function lines(doc, x, align, rows) {
  rows.forEach(([text, y, size, color], index) => {
    setFont(doc, { size, bold: index === 0, color });
    write(doc, text, x, y, { align });
  });
}

function rainbow(doc, y, height) {
  const width = PAGE_W / RAINBOW.length;
  RAINBOW.forEach((color, index) => {
    doc.setFillColor(...color);
    doc.rect(index * width, y, width + 0.1, height, "F");
  });
}

export function drawFooters(doc, { t, generatedAt, isDemo }) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...INK.line);
    doc.line(MARGIN, FOOTER_LINE_Y, PAGE_W - MARGIN, FOOTER_LINE_Y);
    setFont(doc, { size: 8, color: INK.muted });
    write(doc, interpolate(t.reportFooter, { date: formatDateTime(generatedAt) }), MARGIN, FOOTER_LINE_Y + 6);
    write(doc, interpolate(t.reportPageCount, { page, pages }), PAGE_W - MARGIN, FOOTER_LINE_Y + 6, { align: "right" });
    if (isDemo) {
      setFont(doc, { size: 8, bold: true, color: INK.orange });
      write(doc, t.reportDemoFooter, MARGIN, FOOTER_LINE_Y + 11);
    }
  }
}
