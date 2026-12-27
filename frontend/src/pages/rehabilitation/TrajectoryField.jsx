import { COLORS, TOKENS } from "../../clinical/palette.js";

const WIDTH = 620;
const HEIGHT = 400;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;
// Pixels per field unit: small movements are enlarged, the whole field still fits.
const SCALE = { min: 110, max: 240 };
const MARGIN = { x: 45, y: 62 };

// The trace is coloured by time, from its start to its end.
const START = [59, 141, 242];
const END = [255, 107, 94];
const PIECES = 48;

function colorAt(share) {
  return `rgb(${START.map((from, index) => Math.round(from + (END[index] - from) * share)).join(" ")})`;
}

function piecesOf(points) {
  const size = Math.max(1, Math.ceil(points.length / PIECES));
  const pieces = [];
  for (let start = 0; start < points.length - 1; start += size) pieces.push({ points: points.slice(start, start + size + 1), share: start / points.length });
  return pieces;
}

function toSvgPath(points) {
  return points.map((point, index) => `${index ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
}

/** Marker trace (patient) against the target trace, in the same normalised field as the game. */
export function TrajectoryField({ copy, result, title }) {
  const samples = result.samples.filter((sample) => sample.markerX != null && sample.markerY != null);
  const reachOf = (keys) => Math.max(0.01, result.zoneRadius ?? 0, ...samples.flatMap((sample) => keys.map((key) => Math.abs(sample[key] ?? 0))));
  const fit = Math.min((CENTER_X - MARGIN.x) / reachOf(["markerX", "targetX"]), (CENTER_Y - MARGIN.y) / reachOf(["markerY", "targetY"]));
  const scale = Math.min(SCALE.max, Math.max(SCALE.min, fit));
  const marker = samples.map((sample) => ({ x: CENTER_X + sample.markerX * scale, y: CENTER_Y - sample.markerY * scale }));
  const target = samples.map((sample) => ({ x: CENTER_X + sample.targetX * scale, y: CENTER_Y - sample.targetY * scale }));
  const last = marker.at(-1);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-full w-full rounded-xl border border-line bg-surface" role="img" aria-label={title}>
      <defs>
        <pattern id="trajectoryGrid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke={COLORS.grid} strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="12" y="12" width={WIDTH - 24} height={HEIGHT - 24} rx="14" fill="url(#trajectoryGrid)" stroke={COLORS.grid} />
      <line x1={CENTER_X} x2={CENTER_X} y1="28" y2={HEIGHT - 28} stroke={TOKENS.lineStrong} strokeDasharray="5 5" />
      <line x1="28" x2={WIDTH - 28} y1={CENTER_Y} y2={CENTER_Y} stroke={TOKENS.lineStrong} strokeDasharray="5 5" />
      {result.zoneRadius ? (
        <circle cx={CENTER_X} cy={CENTER_Y} r={result.zoneRadius * scale} fill={COLORS.green} fillOpacity="0.12" stroke={COLORS.teal} strokeWidth="2" />
      ) : null}
      {target.length ? (
        <path d={toSvgPath(target)} fill="none" stroke={TOKENS.fairFill} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" opacity="0.3" />
      ) : null}
      {marker.length ? <path d={toSvgPath(marker)} fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" /> : null}
      {piecesOf(marker).map((piece) => (
        <path key={piece.share} d={toSvgPath(piece.points)} fill="none" stroke={colorAt(piece.share)} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <circle cx={CENTER_X} cy={CENTER_Y} r="4" fill={COLORS.ink} />
      {last ? <circle cx={last.x} cy={last.y} r="11" fill={colorAt(1)} stroke="white" strokeWidth="3.5" /> : null}
      <text x="28" y="46" fill={COLORS.slate} fontSize="11" fontWeight="700">
        {copy.review.fieldLabel}
      </text>
      <g transform={`translate(${WIDTH - 178} 42)`} fontSize="11" fontWeight="600" fill={COLORS.slate}>
        <text textAnchor="end" x="34">{copy.review.traceStart}</text>
        {Array.from({ length: 16 }, (_, index) => (
          <rect key={index} x={42 + index * 5} y="-7" width="5.5" height="7" fill={colorAt(index / 15)} />
        ))}
        <text x="130">{copy.review.traceEnd}</text>
      </g>
    </svg>
  );
}
