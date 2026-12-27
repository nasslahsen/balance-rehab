import { directionShares, distanceShares } from "../analysis/swayMaps.js";
import { formatNumber } from "../i18n/format.js";
import { panel, polygon, polyline, setFont, write } from "./primitives.js";
import { FILL, INK, tint } from "./theme.js";
import { hasValue } from "./values.js";

const LINE_W = 0.7;

function axisLabel(doc, text, x, y, align = "center") {
  setFont(doc, { size: 7, color: INK.muted });
  write(doc, text, x, y, { align });
}

/** Visit dates under a chart, thinned from the last one when they would touch. */
function dateLabels(doc, labels, xOf, y) {
  doc.setFontSize(7);
  const widest = Math.max(...labels.map((label) => doc.getTextWidth(label))) + 1;
  const every = Math.max(1, Math.ceil(widest / (xOf(1) - xOf(0))));
  labels.forEach((label, index) => {
    if ((labels.length - 1 - index) % every === 0) axisLabel(doc, label, xOf(index), y);
  });
}

function dot(doc, x, y, radius, color) {
  doc.setFillColor(...INK.white);
  doc.circle(x, y, radius + 0.5, "F");
  doc.setFillColor(...color);
  doc.circle(x, y, radius, "F");
}

/**
 * Scores out of 100 over the visits: one coloured area with a value on every point.
 * `bands` are the shaded score ranges behind it, as { from, to, color, label }.
 */
export function scoreChart(doc, { x, y, width, height, title, labels, values, bands, colorOf }) {
  panel(doc, { x, y, width, height, title, color: FILL.blue });
  const floor = Math.max(0, Math.floor((Math.min(...values.filter(hasValue)) - 12) / 10) * 10);
  const plot = { x: x + 11, y: y + 12, width: width - 40, height: height - 21 };
  const py = (value) => plot.y + plot.height * (1 - (value - floor) / (100 - floor));
  const px = (index) => plot.x + 8 + ((plot.width - 16) * index) / Math.max(1, values.length - 1);

  bands.forEach(({ from, to, color, label }) => {
    const bottom = Math.max(floor, from);
    if (to <= floor) return;
    doc.setFillColor(...tint(color, 0.2));
    doc.rect(plot.x, py(to), plot.width, py(bottom) - py(to) - 0.4, "F");
    setFont(doc, { size: 7, color: INK.muted });
    write(doc, doc.splitTextToSize(label, 24), plot.x + plot.width + 2, (py(to) + py(bottom)) / 2 + 0.6);
    axisLabel(doc, formatNumber(to, 0), plot.x - 1.5, py(to) + 1, "right");
  });
  axisLabel(doc, formatNumber(floor, 0), plot.x - 1.5, py(floor) + 1, "right");

  const points = values.map((value, index) => [px(index), hasValue(value) ? py(value) : null]).filter(([, top]) => top != null);
  doc.setDrawColor(...FILL.blue);
  doc.setLineWidth(1);
  polyline(doc, points);
  doc.setLineWidth(0.2);
  dateLabels(doc, labels, px, plot.y + plot.height + 5);
  values.forEach((value, index) => {
    if (!hasValue(value)) return;
    dot(doc, px(index), py(value), 2, colorOf(value));
    setFont(doc, { size: 9, bold: true });
    write(doc, formatNumber(value, 0), px(index), py(value) - 4, { align: "center" });
  });
}

/** One bar per visit; the last one, today's, in the full colour. */
export function visitBars(doc, { x, y, width, height, title, labels, values, color, digits = 1, hint, reference }) {
  panel(doc, { x, y, width, height, title, color });
  const plot = { x: x + 5, y: y + 15, width: width - 10, height: height - (hint ? 27 : 23) };
  const max = Math.max(0.1, reference ?? 0, ...values.filter(hasValue));
  const base = plot.y + plot.height;
  const step = plot.width / values.length;
  const barW = Math.min(9, step * 0.72);
  dateLabels(doc, labels, (index) => plot.x + step * (index + 0.5), base + 4);
  values.forEach((value, index) => {
    const center = plot.x + step * (index + 0.5);
    const last = index === values.length - 1;
    if (hasValue(value)) {
      const barH = Math.max(0.6, (value / max) * plot.height);
      doc.setFillColor(...(last ? color : tint(color, 0.5)));
      doc.roundedRect(center - barW / 2, base - barH, barW, barH, Math.min(1, barH / 2), Math.min(1, barH / 2), "F");
      setFont(doc, { size: 7.5, bold: last });
      write(doc, formatNumber(value, digits), center, base - barH - 1.4, { align: "center" });
    }
  });
  doc.setDrawColor(...INK.line);
  doc.line(plot.x, base, plot.x + plot.width, base);
  if (reference) {
    doc.setDrawColor(...INK.muted);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(plot.x, base - (reference / max) * plot.height, plot.x + plot.width, base - (reference / max) * plot.height);
    doc.setLineDashPattern([], 0);
  }
  if (hint) axisLabel(doc, hint, x + width / 2, y + height - 3);
}

/** Several scores out of 100 over the visits, each named under the chart with its last value. */
export function linesChart(doc, { x, y, width, height, title, labels, series }) {
  panel(doc, { x, y, width, height, title, color: FILL.orange });
  const all = series.flatMap(({ values }) => values.filter(hasValue));
  const floor = Math.max(0, Math.floor((Math.min(...all) - 5) / 10) * 10);
  const legendRows = Math.ceil(series.length / 2);
  const plot = { x: x + 10, y: y + 13, width: width - 15, height: height - 22 - legendRows * 5 };
  const py = (value) => plot.y + plot.height * (1 - (value - floor) / (100 - floor));
  const px = (index) => plot.x + 3 + ((plot.width - 6) * index) / Math.max(1, labels.length - 1);
  [floor, (floor + 100) / 2, 100].forEach((value) => {
    doc.setDrawColor(...INK.grid);
    doc.line(plot.x, py(value), plot.x + plot.width, py(value));
    axisLabel(doc, formatNumber(value, 0), plot.x - 1.5, py(value) + 1, "right");
  });
  dateLabels(doc, labels, px, plot.y + plot.height + 4.5);
  series.forEach(({ values, color }) => {
    const points = values.map((value, index) => [px(index), hasValue(value) ? py(value) : null]).filter(([, top]) => top != null);
    doc.setDrawColor(...color);
    doc.setLineWidth(LINE_W);
    polyline(doc, points);
    doc.setLineWidth(0.2);
    points.forEach(([cx, cy]) => dot(doc, cx, cy, 0.9, color));
  });
  series.forEach(({ values, color, label }, index) => {
    const lx = x + 6 + (index % 2) * (width / 2 - 2);
    const ly = plot.y + plot.height + 10.5 + Math.floor(index / 2) * 5;
    doc.setFillColor(...color);
    doc.circle(lx, ly - 1, 1.2, "F");
    setFont(doc, { size: 7.5 });
    write(doc, label, lx + 2.6, ly);
    setFont(doc, { size: 7.5, bold: true });
    write(doc, formatNumber(values.filter(hasValue).at(-1) ?? null, 0), lx + width / 2 - 9, ly, { align: "right" });
  });
}

/** Share of time spent leaning in each of 16 directions, front at the top. */
export function directionRose(doc, { x, y, width, height, title, t, samples }) {
  panel(doc, { x, y, width, height, title, color: FILL.green });
  const sectors = directionShares(samples);
  const top = Math.max(...sectors);
  const cx = x + width / 2;
  const cy = y + 10 + (height - 12) / 2;
  const radius = (height - 25) / 2;
  doc.setDrawColor(...INK.line);
  [0.5, 1].forEach((share) => doc.circle(cx, cy, radius * share, "S"));
  sectors.forEach((share, index) => {
    const length = (share / top) * radius;
    const at = (turn, r) => [cx + r * Math.sin(turn * 2 * Math.PI), cy - r * Math.cos(turn * 2 * Math.PI)];
    const from = (index - 0.44) / 16;
    const arc = Array.from({ length: 7 }, (_, step) => at(from + (0.88 / 16) * (step / 6), length));
    doc.setFillColor(...(share === top ? FILL.green : tint(FILL.green, 0.55)));
    polygon(doc, [[cx, cy], ...arc]);
  });
  setFont(doc, { size: 7.5, bold: true });
  write(doc, t.reportFront, cx, cy - radius - 1.6, { align: "center" });
  write(doc, t.reportBack, cx, cy + radius + 3.8, { align: "center" });
  write(doc, t.reportLeft, cx - radius - 2, cy + 1, { align: "right" });
  write(doc, t.reportRight, cx + radius + 2, cy + 1);
  axisLabel(doc, `${formatNumber(top * 100, 0)}%`, cx + radius * 0.74, cy - radius * 0.74, "left");
}

/** How far from the centre the sway stays, as a share of the time in ten equal steps. */
export function distanceBars(doc, { x, y, width, height, title, t, samples }) {
  panel(doc, { x, y, width, height, title, color: FILL.coral });
  const { max, shares } = distanceShares(samples);
  const plot = { x: x + 5, y: y + 16, width: width - 10, height: height - 29 };
  const top = Math.max(...shares);
  const base = plot.y + plot.height;
  const step = plot.width / 10;
  shares.forEach((share, index) => {
    const barH = (share / top) * plot.height;
    doc.setFillColor(...(share === top ? FILL.coral : tint(FILL.coral, 0.5)));
    doc.rect(plot.x + step * index + 0.4, base - barH, step - 0.8, barH, "F");
    if (share < 0.005) return;
    setFont(doc, { size: 7, bold: share === top });
    write(doc, formatNumber(share * 100, 0), plot.x + step * (index + 0.5), base - barH - 1.2, { align: "center" });
  });
  doc.setDrawColor(...INK.line);
  doc.line(plot.x, base, plot.x + plot.width, base);
  [0, 0.5, 1].forEach((part) => axisLabel(doc, formatNumber(max * part, 1), plot.x + plot.width * part, base + 4, part === 0 ? "left" : part === 1 ? "right" : "center"));
  axisLabel(doc, t.reportShareOfTime, x + width / 2, y + height - 3);
}
