import { COLORS, scoreFill } from "../../clinical/palette.js";
import { formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { isFiniteNumber } from "./patientModel.js";

const STABLE_TREND_POINTS = 2;

export function TrendIndicator({ t, trend }) {
  const copy = t.patientsPage;
  if (!isFiniteNumber(trend)) {
    return <span className="text-xs text-ink-3">{copy.noTrendYet}</span>;
  }
  const stable = Math.abs(trend) < STABLE_TREND_POINTS;
  const color = stable ? COLORS.axis : trend > 0 ? COLORS.green : COLORS.red;
  const arrow = stable ? "→" : trend > 0 ? "↑" : "↓";
  return (
    <span className="whitespace-nowrap text-xs font-medium tabular-nums" style={{ color }} title={copy.trendSinceFirst}>
      {arrow} {interpolate(copy.units.points, { value: `${trend > 0 ? "+" : ""}${formatNumber(trend)}` })}
    </span>
  );
}

const SPARKLINE_MIN_SPAN = 20;

/** Score history as a small line. The scale spans at least 20 points so small wobbles stay small. */
export function Sparkline({ data, width = 88, height = 28 }) {
  if (data.length < 2) return <span className="block" style={{ width, height }} aria-hidden />;
  const scores = data.map((point) => point.score);
  const middle = (Math.min(...scores) + Math.max(...scores)) / 2;
  const span = Math.max(SPARKLINE_MIN_SPAN, Math.max(...scores) - Math.min(...scores));
  const step = width / (data.length - 1);
  const y = (score) => height - 3 - ((score - (middle - span / 2)) / span) * (height - 6);
  const points = data.map((point, index) => `${(index * step).toFixed(1)},${y(point.score).toFixed(1)}`).join(" ");
  const last = data.at(-1);
  const color = scoreFill(last.score);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block overflow-visible" aria-hidden>
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={width} cy={y(last.score)} r="3" fill={color} />
    </svg>
  );
}
