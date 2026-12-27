import { TOKENS } from "../../clinical/palette.js";

const SIZE = 560;
const RADIUS = 220;
const MIN_EXTENT = { cm: 2, "%": 4 };
const RECENT_SHARE = 0.3;
const DIAGONAL = Math.SQRT1_2;

/**
 * The recent AP/ML sway path, large, on the dark recording viewport. The older part of the window
 * is drawn faint and the last 30 % at full strength, so the eye follows where the body is now.
 * Rings mark one half and the full extent of the window, labelled in the trace unit.
 */
export function LiveSwayField({ t, trace, unit, label }) {
  const c = SIZE / 2;
  const origin = trace[0] ?? { ap: 0, ml: 0 };
  const offsets = trace.map((point) => ({ ap: point.ap - origin.ap, ml: point.ml - origin.ml }));
  const raw = Math.max(MIN_EXTENT[unit] ?? 1, ...offsets.flatMap((point) => [Math.abs(point.ap), Math.abs(point.ml)]));
  const extent = Math.ceil(raw);
  const scale = RADIUS / extent;
  const points = offsets.map((point) => ({ x: c + point.ml * scale, y: c - point.ap * scale }));
  const toPath = (list) => list.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const split = Math.max(0, Math.floor(points.length * (1 - RECENT_SHARE)));
  const end = points.at(-1);
  const ring = "rgba(255,255,255,0.14)";
  const labelFill = "rgba(255,255,255,0.62)";
  const unitText = unit === "%" ? "%" : ` ${unit}`;
  const copy = t.assessment;

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" role="img" aria-label={label}>
      <circle cx={c} cy={c} r={RADIUS} fill="rgba(255,255,255,0.03)" stroke={ring} strokeWidth="1.5" />
      <circle cx={c} cy={c} r={RADIUS / 2} fill="none" stroke={ring} strokeWidth="1.5" strokeDasharray="4 6" />
      <line x1={c} y1={c - RADIUS - 14} x2={c} y2={c + RADIUS + 14} stroke={ring} strokeWidth="1" />
      <line x1={c - RADIUS - 14} y1={c} x2={c + RADIUS + 14} y2={c} stroke={ring} strokeWidth="1" />
      <text x={c} y={c - RADIUS - 22} textAnchor="middle" fill={labelFill} fontSize="15" fontWeight="600">{copy.anteriorShort}</text>
      <text x={c} y={c + RADIUS + 34} textAnchor="middle" fill={labelFill} fontSize="15" fontWeight="600">{copy.posteriorShort}</text>
      <text x={c - RADIUS - 24} y={c + 5} textAnchor="end" fill={labelFill} fontSize="15" fontWeight="600">{copy.leftShort}</text>
      <text x={c + RADIUS + 24} y={c + 5} textAnchor="start" fill={labelFill} fontSize="15" fontWeight="600">{copy.rightShort}</text>
      <text x={c + (RADIUS / 2) * DIAGONAL + 6} y={c + (RADIUS / 2) * DIAGONAL + 16} fill={labelFill} fontSize="13">{`${extent / 2}${unitText}`}</text>
      <text x={c + RADIUS * DIAGONAL + 6} y={c + RADIUS * DIAGONAL + 16} fill={labelFill} fontSize="13">{`${extent}${unitText}`}</text>
      {points.length > 1 ? (
        <>
          <path d={toPath(points.slice(0, split + 1))} fill="none" stroke={TOKENS.accent} strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d={toPath(points.slice(split))} fill="none" stroke={TOKENS.accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
      {end ? (
        <>
          <circle cx={end.x} cy={end.y} r="14" fill="#fff" fillOpacity="0.16" />
          <circle cx={end.x} cy={end.y} r="7" fill="#fff" stroke={TOKENS.stage} strokeWidth="2" />
        </>
      ) : null}
    </svg>
  );
}
