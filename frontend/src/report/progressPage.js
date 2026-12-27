import { isSimulated } from "../assessment/modes.js";
import { MODERATE_FROM, STABLE_FROM, stabilityClass } from "../clinical/narrative.js";
import { PROTOCOLS, dayKey, groupVisits, protocolId } from "../clinical/visits.js";
import { formatDate, formatNumber } from "../i18n/format.js";
import { interpolate } from "../i18n/index.js";
import { conditionLabel, testTypeLabel } from "../i18n/clinicalValues.js";
import { linesChart, scoreChart, visitBars } from "./charts.js";
import { sectionTitle, setFont, write } from "./primitives.js";
import { CONTENT_W, FILL, INK, MARGIN, severityColor } from "./theme.js";
import { hasValue, signed, withUnit } from "./values.js";

const GAP = 5;
const HALF_W = (CONTENT_W - GAP) / 2;
const MAX_VISITS = 10;
const TEST_COLORS = [FILL.blue, FILL.orange, FILL.green, FILL.red];

/** The visits up to the day of `session` that recorded the same test, oldest first, ending with the session itself. */
export function reportVisits(history, session) {
  if (!session.createdAt || isSimulated(session.acquisitionMode)) return [];
  const own = protocolId(session.testType, session.visualCondition);
  const day = dayKey(session.createdAt);
  const visits = groupVisits([...history.filter((item) => item.id !== session.id && dayKey(item.createdAt) <= day), session]);
  visits.at(-1).trials[own] = session;
  return visits.filter((visit) => visit.trials[own]).slice(-MAX_VISITS);
}

export function drawProgressPage(ctx, { t, session, visits }) {
  const { doc } = ctx;
  const own = protocolId(session.testType, session.visualCondition);
  const series = (key, protocol = own) => visits.map((visit) => visit.trials[protocol]?.results[key] ?? null);
  const labels = visits.map((visit) => formatDate(visit.date, { day: "numeric", month: "short" }));

  sectionTitle(ctx, t.reportProgressTitle);
  setFont(doc, { size: 9, color: INK.muted });
  const test = `${testTypeLabel(t, session.testType)}, ${conditionLabel(t, session.visualCondition)}`;
  write(doc, interpolate(t.reportProgressDescription, { count: visits.length, from: formatDate(visits[0].date), to: formatDate(visits.at(-1).date), test }), MARGIN, ctx.y + 1);
  ctx.y += 6;

  changeTiles(ctx, t, series);

  scoreChart(doc, {
    x: MARGIN, y: ctx.y, width: CONTENT_W, height: 66, title: t.reportProgressScore, labels, values: series("totalBalanceScore"),
    colorOf: (value) => severityColor(stabilityClass(Math.round(value))),
    bands: [
      { from: STABLE_FROM, to: 100, color: FILL.green, label: t.narrative.stable },
      { from: MODERATE_FROM, to: STABLE_FROM, color: FILL.yellow, label: t.narrative.moderateInstability },
      { from: 0, to: MODERATE_FROM, color: FILL.red, label: t.narrative.highInstability },
    ],
  });
  ctx.y += 66 + GAP;

  const bars = { width: HALF_W, height: 54, labels };
  visitBars(doc, { ...bars, x: MARGIN, y: ctx.y, title: t.reportProgressArea, values: series("ellipseArea95"), color: FILL.green, digits: 0 });
  visitBars(doc, { ...bars, x: MARGIN + HALF_W + GAP, y: ctx.y, title: t.reportProgressVelocity, values: series("swayVelocity"), color: FILL.yellow });
  ctx.y += 54 + GAP;

  const tests = PROTOCOLS.map((protocol, index) => ({
    values: series("totalBalanceScore", protocol.id),
    color: TEST_COLORS[index],
    label: `${protocol.testType === "static" ? t.reportVisitStable : t.reportVisitUnstable}, ${protocol.visualCondition === "eyes_open" ? t.reportEyesOpenShort : t.reportEyesClosedShort}`,
  })).filter(({ values }) => values.some(hasValue));
  linesChart(doc, { ...bars, height: 60, x: MARGIN, y: ctx.y, title: t.reportProgressTests, series: tests });
  const [open, closed] = ["eyes_open", "eyes_closed"].map((vision) => series("ellipseArea95", protocolId(session.testType, vision)));
  const romberg = open.map((value, index) => (value > 0 && closed[index] > 0 ? closed[index] / value : null));
  if (romberg.some(hasValue)) {
    visitBars(doc, { ...bars, height: 60, x: MARGIN + HALF_W + GAP, y: ctx.y, title: t.reportProgressRomberg, values: romberg, color: FILL.coral, reference: 1, hint: t.reportProgressRombergHint });
  }
  ctx.y += 60 + GAP;
}

function changeTiles(ctx, t, series) {
  const percent = (first, last) => (first > 0 && hasValue(last) ? `${signed((last / first - 1) * 100, 0)}%` : null);
  const ends = (key) => {
    const values = series(key).filter(hasValue);
    return [values[0], values.at(-1)];
  };
  const [score, area, velocity] = ["totalBalanceScore", "ellipseArea95", "swayVelocity"].map(ends);
  const tiles = [
    { label: t.reportScoreNow, value: withUnit(t, score[1], "score", 0), change: hasValue(score[1]) ? signed(Math.round(score[1]) - Math.round(score[0]), 0) : null, color: FILL.blue, ink: INK.white },
    { label: t.reportAreaNow, value: withUnit(t, area[1], "cm2", 0), change: percent(...area), color: FILL.green, ink: INK.text },
    { label: t.reportVelocityNow, value: withUnit(t, velocity[1], "cmPerSecond", 1), change: percent(...velocity), color: FILL.yellow, ink: INK.text },
  ].filter(({ value }) => value !== formatNumber(null));
  colorTiles(ctx, tiles.map(({ change, ...tile }) => ({ ...tile, note: change && interpolate(t.reportSinceFirst, { change }) })));
}

/** Solid colour tiles in one row, each with a label, a large value and an optional note. */
export function colorTiles(ctx, tiles) {
  const { doc } = ctx;
  const width = (CONTENT_W - 4 * (tiles.length - 1)) / tiles.length;
  tiles.forEach(({ label, value, note, color, ink }, index) => {
    const x = MARGIN + index * (width + 4);
    doc.setFillColor(...color);
    doc.roundedRect(x, ctx.y, width, 25, 3, 3, "F");
    setFont(doc, { size: 8.5, bold: true, color: ink });
    write(doc, label, x + 4, ctx.y + 6.5, { maxWidth: width - 6 });
    setFont(doc, { size: 17, bold: true, color: ink });
    write(doc, value, x + 4, ctx.y + 15.5);
    if (!note) return;
    setFont(doc, { size: 7.5, color: ink });
    write(doc, note, x + 4, ctx.y + 21);
  });
  if (tiles.length) ctx.y += 25 + GAP;
}
