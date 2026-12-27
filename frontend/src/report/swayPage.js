import { interpolate } from "../i18n/index.js";
import { formatNumber } from "../i18n/format.js";
import { directionRose, distanceBars } from "./charts.js";
import { drawDensity, drawStabilogram, drawTrajectory } from "./plots.js";
import { noticeBox, sectionTitle, setFont, wrap, write } from "./primitives.js";
import { CONTENT_W, FILL, INK, MARGIN, TINTS } from "./theme.js";

const GAP = 5;
const HALF_W = (CONTENT_W - GAP) / 2;

export function drawSwayPage(ctx, { t, trace, isDemo }) {
  const { doc } = ctx;
  sectionTitle(ctx, t.reportSwayAnalysis);

  if (trace.source === "none") {
    noticeBox(ctx, { title: t.reportNoSignalTitle, body: t.reportNoSignalBody, tone: TINTS.empty });
    return;
  }

  const source = trace.source === "board" ? t.reportSourceBoard : t.reportSourceWebcam;
  const description = interpolate(t.reportSignalDescription, { source, count: formatNumber(trace.samples.length, 0) });
  const lines = wrap(doc, `${description} ${t.reportSignalProcessing}`, CONTENT_W, 8.5);
  setFont(doc, { size: 8.5, color: INK.muted });
  write(doc, lines, MARGIN, ctx.y + 1, { lineHeightFactor: 1.3 });
  ctx.y += lines.length * 3.9 + 4;
  if (isDemo) noticeBox(ctx, { body: t.reportSimulatedSignal, tone: TINTS.warning });

  const plotTrace = { t, samples: trace.samples, ellipse: trace.ellipse, unitName: t.reportUnitNames[trace.unit === "cm" ? "cm" : "percent"] };
  const samples = trace.samples;
  const right = MARGIN + HALF_W + GAP;
  drawTrajectory(doc, plotTrace, MARGIN, ctx.y, HALF_W, 76);
  drawDensity(doc, plotTrace, right, ctx.y, HALF_W, 76);
  ctx.y += 76 + GAP;
  directionRose(doc, { t, samples, title: t.reportPlotRose, x: MARGIN, y: ctx.y, width: HALF_W, height: 62 });
  distanceBars(doc, { t, samples, title: interpolate(t.reportPlotDistance, { unit: plotTrace.unitName }), x: right, y: ctx.y, width: HALF_W, height: 62 });
  ctx.y += 62 + GAP;
  drawStabilogram(doc, plotTrace, { key: "ap", title: t.reportPlotAp, color: FILL.blue }, MARGIN, ctx.y, HALF_W, 48);
  drawStabilogram(doc, plotTrace, { key: "ml", title: t.reportPlotMl, color: FILL.orange }, right, ctx.y, HALF_W, 48);
}
