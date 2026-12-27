import { buildSwayTrace, traceExtent } from "../analysis/swayTrace.js";
import { measureRatio } from "../assessment/visitTrials.js";
import { formatNumber } from "../i18n/format.js";
import { interpolate } from "../i18n/index.js";
import { ensureSpace, noticeBox, panel, polyline, sectionTitle, setFont, table, tableHeight, wrap, write } from "./primitives.js";
import { CONTENT_W, FILL, INK, MARGIN, TINTS, tint } from "./theme.js";
import { hasValue, withUnit } from "./values.js";

const GAP = 6;
const PANEL_W = (CONTENT_W - GAP) / 2;
const PANEL_H = 91;
const CIRCLE_R = 17;
const CHART_W = (CONTENT_W - GAP * 2) / 3;
const CHART_H = 50;

const SURFACES = [
  { id: "static", title: "reportVisitStable", detail: "reportVisitStableDetail", color: FILL.blue, ink: INK.white },
  { id: "dynamic", title: "reportVisitUnstable", detail: "reportVisitUnstableDetail", color: FILL.orange, ink: INK.text },
];
const VISION = [
  { id: "eyes_open", label: "eyesOpen" },
  { id: "eyes_closed", label: "eyesClosed" },
];
const CHARTS = [
  { key: "boardStabilityScore", title: "reportVisitStability", digits: 0, max: 100 },
  { key: "ellipseArea95", title: "reportVisitArea", digits: 1 },
  { key: "swayVelocity", title: "reportVisitVelocity", digits: 1 },
];
const COMPARISONS = [
  ["reportVisitClosingStable", "static_eyes_open", "static_eyes_closed"],
  ["reportVisitClosingUnstable", "dynamic_eyes_open", "dynamic_eyes_closed"],
  ["reportVisitSurfaceOpen", "static_eyes_open", "dynamic_eyes_open"],
  ["reportVisitSurfaceClosed", "static_eyes_closed", "dynamic_eyes_closed"],
];

/** The whole visit on one page: stable and unstable board, eyes open and closed, at one scale. */
export function drawVisitPage(ctx, { t, visitTrials, isDemo }) {
  const { doc } = ctx;
  const traces = Object.fromEntries(Object.entries(visitTrials).map(([id, trial]) => [id, buildSwayTrace(trial.results)]));
  const extent = Math.max(...Object.values(traces).map(({ samples }) => traceExtent(samples)));

  sectionTitle(ctx, t.reportVisitTitle);
  const drawn = Object.values(traces).some(({ samples }) => samples.length > 1);
  const description = drawn ? interpolate(t.reportVisitDescription, { extent: withUnit(t, extent, "cm", 1) }) : t.reportVisitNoSignal;
  const lines = wrap(doc, description, CONTENT_W, 8.5);
  setFont(doc, { size: 8.5, color: INK.muted });
  write(doc, lines, MARGIN, ctx.y + 1, { lineHeightFactor: 1.3 });
  ctx.y += lines.length * 3.9 + 3;

  SURFACES.forEach((surface, index) => {
    surfacePanel(doc, { t, surface, visitTrials, traces, extent }, MARGIN + index * (PANEL_W + GAP), ctx.y);
  });
  ctx.y += PANEL_H + GAP;

  CHARTS.forEach((chart, index) => barChart(doc, { t, chart, visitTrials }, MARGIN + index * (CHART_W + GAP), ctx.y));
  ctx.y += CHART_H + GAP;

  comparisonTables(ctx, t, visitTrials);
  if (isDemo) noticeBox(ctx, { body: t.reportSimulatedSignal, tone: TINTS.warning });
}

function surfacePanel(doc, { t, surface, visitTrials, traces, extent }, x, y) {
  panel(doc, { x, y, width: PANEL_W, height: PANEL_H });
  doc.setFillColor(...surface.color);
  doc.roundedRect(x, y, PANEL_W, 12.5, 3, 3, "F");
  doc.rect(x, y + 6, PANEL_W, 6.5, "F");
  setFont(doc, { size: 11, bold: true, color: surface.ink });
  write(doc, t[surface.title], x + 5, y + 8);
  setFont(doc, { size: 8, color: surface.ink });
  write(doc, t[surface.detail], x + PANEL_W - 5, y + 8, { align: "right" });

  const cellW = PANEL_W / VISION.length;
  VISION.forEach((vision, index) => {
    const id = `${surface.id}_${vision.id}`;
    const trial = visitTrials[id];
    const centerX = x + cellW * (index + 0.5);
    setFont(doc, { size: 8.5, bold: true });
    write(doc, t[vision.label], centerX, y + 18, { align: "center" });
    footCircle(doc, centerX, y + 21 + CIRCLE_R, { samples: traces[id]?.samples, extent, color: surface.color });
    if (!trial) {
      setFont(doc, { size: 8.5, color: INK.muted });
      write(doc, t.reportVisitNotRecorded, centerX, y + 64, { align: "center" });
      return;
    }
    setFont(doc, { size: 15, bold: true });
    write(doc, withUnit(t, trial.results.boardStabilityScore, "score", 0), centerX, y + 64, { align: "center" });
    miniStabilogram(doc, { t, samples: traces[id].samples, extent }, centerX - cellW / 2 + 4, y + 70, cellW - 8, 16);
  });
}

/** The feet show orientation only: the trace is the tilt of the board, not a position under the feet. */
function footCircle(doc, centerX, centerY, { samples = [], extent, color }) {
  doc.setFillColor(...tint(color, 0.12));
  doc.circle(centerX, centerY, CIRCLE_R, "F");
  doc.setFillColor(...tint(color, 0.32));
  for (const side of [-1, 1]) drawFoot(doc, centerX, centerY, side);
  doc.setDrawColor(...color);
  doc.setLineWidth(0.7);
  doc.circle(centerX, centerY, CIRCLE_R, "S");
  doc.setLineWidth(0.2);
  doc.setDrawColor(...INK.line);
  doc.line(centerX - CIRCLE_R, centerY, centerX + CIRCLE_R, centerY);
  doc.line(centerX, centerY - CIRCLE_R, centerX, centerY + CIRCLE_R);
  if (samples.length < 2) return;

  // The circle's radius is the largest single-axis excursion of the visit; corners stay inside it.
  const scale = (CIRCLE_R * 0.98) / (extent * Math.SQRT2);
  doc.setDrawColor(...FILL.red);
  doc.setLineWidth(0.45);
  polyline(doc, samples.map((sample) => [centerX + sample.ml * scale, centerY - sample.ap * scale]));
  doc.setLineWidth(0.2);
}

/** A foot seen from above, toes up and slightly turned out: `side` is -1 for the left, 1 for the right. */
function drawFoot(doc, centerX, centerY, side) {
  const curves = [
    [0.4, -4, 0.2, -8, 1.2, -13],
    [0.8, -5.5, 6.6, -5.5, 6.4, 0.5],
    [-0.2, 5, -2.4, 8, -3, 13],
    [-0.6, 3.6, -4.8, 3.2, -4.6, -0.5],
  ];
  doc.lines(curves.map((curve) => curve.map((value, index) => (index % 2 ? value : value * side))), centerX + 4.4 * side, centerY + 8.5, [1, 1], "F", true);
}

/** Front/back sway over the trial, on the same scale in every condition. */
function miniStabilogram(doc, { t, samples, extent }, x, y, width, height) {
  doc.setDrawColor(...INK.grid);
  doc.rect(x, y, width, height, "S");
  doc.line(x, y + height / 2, x + width, y + height / 2);
  setFont(doc, { size: 6, color: INK.muted });
  write(doc, t.reportVisitTraceLabel, x, y - 1);
  if (samples.length < 2) return;
  const start = samples[0].t;
  const duration = samples.at(-1).t - start || 1;
  const px = (sample) => x + ((sample.t - start) / duration) * width;
  const py = (sample) => y + height / 2 - (sample.ap / extent) * (height / 2);
  doc.setDrawColor(...FILL.red);
  doc.setLineWidth(0.4);
  polyline(doc, samples.map((sample) => [px(sample), py(sample)]));
  doc.setLineWidth(0.2);
}

/** Stable and unstable bars side by side, for eyes open and for eyes closed. */
function barChart(doc, { t, chart, visitTrials }, x, y) {
  panel(doc, { x, y, width: CHART_W, height: CHART_H });
  setFont(doc, { size: 8.5, bold: true });
  write(doc, t[chart.title], x + CHART_W / 2, y + 6, { align: "center" });

  const valueOf = (surface, vision) => visitTrials[`${surface.id}_${vision.id}`]?.results[chart.key];
  const values = VISION.flatMap((vision) => SURFACES.map((surface) => valueOf(surface, vision))).filter(hasValue);
  const max = chart.max ?? Math.max(0.1, ...values);
  const baseline = y + CHART_H - 12;
  const plotH = 24;
  const barW = 9;
  const groupW = CHART_W / VISION.length;

  VISION.forEach((vision, group) => {
    const center = x + groupW * (group + 0.5);
    SURFACES.forEach((surface, index) => {
      const value = valueOf(surface, vision);
      const barX = center + (index ? 0.75 : -0.75 - barW);
      const height = hasValue(value) ? (value / max) * plotH : 0;
      doc.setFillColor(...surface.color);
      if (height) doc.roundedRect(barX, baseline - height, barW, height, Math.min(1, height / 2), Math.min(1, height / 2), "F");
      setFont(doc, { size: 7.5, bold: hasValue(value), color: hasValue(value) ? INK.text : INK.muted });
      write(doc, formatNumber(value ?? null, chart.digits), barX + barW / 2, baseline - height - 1.5, { align: "center" });
    });
    setFont(doc, { size: 7, color: INK.muted });
    write(doc, t[vision.label], center, baseline + 4, { align: "center" });
  });
  doc.setDrawColor(...INK.muted);
  doc.line(x + 4, baseline, x + CHART_W - 4, baseline);

  SURFACES.forEach((surface, index) => {
    const legendX = x + CHART_W / 2 + (index ? 4 : -22);
    doc.setFillColor(...surface.color);
    doc.rect(legendX, baseline + 6.6, 2.2, 2.2, "F");
    setFont(doc, { size: 6.5, color: INK.muted });
    write(doc, t[surface.title], legendX + 3.4, baseline + 8.6);
  });
}

function comparisonTables(ctx, t, visitTrials) {
  const rowsFor = (key) =>
    COMPARISONS.map(([label, from, to]) => [t[label], measureRatio(visitTrials[from], visitTrials[to], key)])
      .filter(([, ratio]) => ratio != null)
      .map(([label, ratio]) => [label, `× ${formatNumber(ratio, 1)}`]);
  const area = rowsFor("ellipseArea95");
  const velocity = rowsFor("swayVelocity");
  const height = Math.max(tableHeight(area), tableHeight(velocity));
  ensureSpace(ctx, height);
  table(ctx.doc, { x: MARGIN, y: ctx.y, width: PANEL_W, columns: [t.reportVisitAreaChange, t.reportVisitChange], rows: area });
  table(ctx.doc, { x: MARGIN + PANEL_W + GAP, y: ctx.y, width: PANEL_W, columns: [t.reportVisitVelocityChange, t.reportVisitChange], rows: velocity, color: FILL.orange });
  ctx.y += height + 4;
}
