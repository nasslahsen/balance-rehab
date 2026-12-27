import { ellipseOutline } from "../analysis/predictionEllipse.js";
import { densityGrid } from "../analysis/swayMaps.js";
import { plotExtent } from "../analysis/swayTrace.js";
import { heatColor } from "../clinical/heatScale.js";
import { interpolate } from "../i18n/index.js";
import { formatNumber } from "../i18n/format.js";
import { panel, polygon, polyline, setFont, write } from "./primitives.js";
import { FILL, INK, tint } from "./theme.js";

const HEATMAP_CELLS = 64;

function tickLabel(doc, text, x, y, align = "left") {
  setFont(doc, { size: 6.2, color: INK.muted });
  write(doc, text, x, y, { align });
}

// jsPDF applies `align` along the page x axis even for rotated text, so centre it by hand.
function verticalLabel(doc, text, x, centerY) {
  setFont(doc, { size: 6.2, color: INK.muted });
  write(doc, text, x, centerY + doc.getTextWidth(text) / 2, { angle: 90 });
}

/** Square AP/ML plot area centred in a frame, with symmetric ±extent axes labelled in the trace unit. */
function squareAxes(doc, { t, unitName, extent, title, color }, x, y, width, height) {
  panel(doc, { x, y, width, height, title, color });
  const side = height - 21;
  const area = { x: x + 13, y: y + 11, size: side };
  const tick = (value) => formatNumber(value, 1);
  tickLabel(doc, tick(-extent), area.x, area.y + side + 4, "center");
  tickLabel(doc, tick(extent), area.x + side, area.y + side + 4, "center");
  tickLabel(doc, interpolate(t.reportAxisMl, { unit: unitName }), area.x + side / 2, area.y + side + 7.5, "center");
  tickLabel(doc, tick(extent), area.x - 1.5, area.y + 2, "right");
  tickLabel(doc, tick(-extent), area.x - 1.5, area.y + side, "right");
  verticalLabel(doc, interpolate(t.reportAxisAp, { unit: unitName }), x + 5, area.y + side / 2);
  return area;
}

function project(area, extent, sample) {
  const half = area.size / 2;
  return {
    x: area.x + half + (sample.ml / extent) * half,
    y: area.y + half - (sample.ap / extent) * half,
  };
}

const THIRDS = [FILL.blue, FILL.green, FILL.orange];

/** The path of the sway, one colour for each third of the recording. */
export function drawTrajectory(doc, trace, x, y, width, height) {
  const { t, samples, ellipse } = trace;
  const extent = plotExtent(trace);
  const area = squareAxes(doc, { ...trace, extent, title: t.reportPlotTrajectory, color: FILL.blue }, x, y, width, height);

  doc.setDrawColor(...INK.grid);
  for (let step = 1; step < 4; step += 1) {
    const offset = (area.size / 4) * step;
    doc.line(area.x + offset, area.y, area.x + offset, area.y + area.size);
    doc.line(area.x, area.y + offset, area.x + area.size, area.y + offset);
  }
  doc.setDrawColor(...INK.line);
  doc.rect(area.x, area.y, area.size, area.size, "S");

  const at = (sample) => {
    const point = project(area, extent, sample);
    return [point.x, point.y];
  };
  if (ellipse) {
    const outline = ellipseOutline(ellipse).map(at);
    doc.setFillColor(...tint(FILL.yellow, 0.22));
    polygon(doc, outline);
    doc.setDrawColor(...FILL.red);
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([1.4, 0.9], 0);
    polyline(doc, outline);
    doc.setLineDashPattern([], 0);
  }
  doc.setLineWidth(0.5);
  const start = samples[0].t;
  const duration = samples.at(-1).t - start || 1;
  const legendX = area.x + area.size + 3;
  THIRDS.forEach((color, index) => {
    const from = Math.floor((samples.length * index) / 3);
    const to = Math.floor((samples.length * (index + 1)) / 3);
    doc.setDrawColor(...color);
    polyline(doc, samples.slice(from, to + 1).map(at));
    doc.setFillColor(...color);
    doc.circle(legendX, area.y + 1.2 + index * 4.4, 1.1, "F");
    const seconds = [index, index + 1].map((part) => formatNumber((duration * part) / 3, 0)).join("–");
    tickLabel(doc, interpolate(t.reportUnits.seconds, { value: seconds }), legendX + 2, area.y + 2 + index * 4.4);
  });
  doc.setLineWidth(0.2);
  if (ellipse) {
    doc.setDrawColor(...FILL.red);
    doc.setLineWidth(0.5);
    doc.line(legendX - 1, area.y + 14.4, legendX + 1, area.y + 14.4);
    doc.setLineWidth(0.2);
    tickLabel(doc, t.reportEllipseLegend, legendX + 2, area.y + 15.2);
  }
}

/** Where the sway spends its time: each sample spread over a small area, then summed. */
export function drawDensity(doc, trace, x, y, width, height) {
  const { t, samples } = trace;
  const extent = plotExtent(trace);
  const area = squareAxes(doc, { ...trace, extent, title: t.reportPlotDensity, color: FILL.orange }, x, y, width, height);
  const cell = area.size / HEATMAP_CELLS;
  const cells = densityGrid(samples, extent, HEATMAP_CELLS);
  cells.forEach((value, index) => {
    doc.setFillColor(...heatColor(value));
    // A hair wider than the cell, so that no white line shows between two of them.
    doc.rect(area.x + (index % HEATMAP_CELLS) * cell, area.y + Math.floor(index / HEATMAP_CELLS) * cell, cell + 0.05, cell + 0.05, "F");
  });
  doc.setDrawColor(...INK.white);
  doc.line(area.x + area.size / 2, area.y, area.x + area.size / 2, area.y + area.size);
  doc.line(area.x, area.y + area.size / 2, area.x + area.size, area.y + area.size / 2);

  const legendX = area.x + area.size + 3;
  for (let step = 0; step < 20; step += 1) {
    doc.setFillColor(...heatColor(1 - step / 19));
    doc.rect(legendX, area.y + 4 + step * 1.2, 3, 1.25, "F");
  }
  tickLabel(doc, t.reportDensityHigh, legendX - 1, area.y + 2);
  tickLabel(doc, t.reportDensityLow, legendX - 1, area.y + 31);
}

/** Signal over time, with the area between the curve and zero filled. */
export function drawStabilogram(doc, trace, { key, title, color }, x, y, width, height) {
  const { t, samples, unitName } = trace;
  panel(doc, { x, y, width, height, title: interpolate(title, { unit: unitName }), color });

  const plot = { x: x + 11, y: y + 11, width: width - 15, height: height - 18 };
  const max = Math.max(0.1, ...samples.map((sample) => Math.abs(sample[key])));
  const zero = plot.y + plot.height / 2;
  const start = samples[0].t;
  const duration = samples.at(-1).t - start || 1;
  const points = samples.map((sample) => [plot.x + ((sample.t - start) / duration) * plot.width, zero - (sample[key] / max) * (plot.height / 2)]);

  doc.setFillColor(...tint(color, 0.3));
  polygon(doc, [[plot.x, zero], ...points, [plot.x + plot.width, zero]]);
  doc.setDrawColor(...INK.line);
  doc.line(plot.x, zero, plot.x + plot.width, zero);
  tickLabel(doc, formatNumber(max, 1), plot.x - 1.5, plot.y + 2, "right");
  tickLabel(doc, formatNumber(0), plot.x - 1.5, zero + 1, "right");
  tickLabel(doc, formatNumber(-max, 1), plot.x - 1.5, plot.y + plot.height, "right");
  tickLabel(doc, interpolate(t.reportUnits.seconds, { value: formatNumber(0) }), plot.x, y + height - 2.5);
  tickLabel(doc, t.reportAxisTime, plot.x + plot.width / 2, y + height - 2.5, "center");
  tickLabel(doc, interpolate(t.reportUnits.seconds, { value: formatNumber(duration, 0) }), plot.x + plot.width, y + height - 2.5, "right");

  doc.setDrawColor(...color);
  doc.setLineWidth(0.5);
  polyline(doc, points);
  doc.setLineWidth(0.2);
}
