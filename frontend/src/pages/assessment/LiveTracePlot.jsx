import { COLORS } from "../../clinical/palette.js";

const WIDTH = 420;
const HEIGHT = 150;
const RADIUS = 58;
const MIN_EXTENT = { cm: 2, "%": 4 };

/** Recent AP/ML sway path, drawn around the first point of the window. */
export function LiveTracePlot({ t, trace, unit, label }) {
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;
  const origin = trace[0] ?? { ap: 0, ml: 0 };
  const offsets = trace.map((point) => ({ ap: point.ap - origin.ap, ml: point.ml - origin.ml }));
  const extent = Math.max(MIN_EXTENT[unit] ?? 1, ...offsets.flatMap((point) => [Math.abs(point.ap), Math.abs(point.ml)]));
  const scale = RADIUS / (extent * 1.25);
  const points = offsets.map((point) => ({ x: cx + point.ml * scale, y: cy - point.ap * scale }));
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const end = points.at(-1);
  const grid = COLORS.grid;
  const axis = COLORS.slate;
  const text = COLORS.blue;

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-full w-full rounded-lg" role="img" aria-label={label}>
      <rect x="1" y="1" width={WIDTH - 2} height={HEIGHT - 2} rx="12" fill={COLORS.plot} stroke={grid} />
      <circle cx={cx} cy={cy} r={RADIUS} fill="none" stroke={grid} strokeWidth="2" />
      <circle cx={cx} cy={cy} r={RADIUS * 0.55} fill="none" stroke={grid} strokeWidth="1.5" strokeDasharray="5 4" />
      <line x1={cx} y1="16" x2={cx} y2={HEIGHT - 16} stroke={axis} strokeWidth="1.5" strokeDasharray="4 4" />
      <line x1="20" y1={cy} x2={WIDTH - 20} y2={cy} stroke={axis} strokeWidth="1.5" strokeDasharray="4 4" />
      <text x={cx} y="13" textAnchor="middle" fill={text} fontSize="10" fontWeight="700">{t.assessment.axisAp}</text>
      <text x={WIDTH - 20} y={cy - 6} textAnchor="end" fill={text} fontSize="10" fontWeight="700">{t.assessment.axisMl}</text>
      {path ? <path d={path} fill="none" stroke={COLORS.teal} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /> : null}
      {end ? <circle cx={end.x} cy={end.y} r="5.5" fill={COLORS.red} stroke="#fff" strokeWidth="2" /> : null}
    </svg>
  );
}
