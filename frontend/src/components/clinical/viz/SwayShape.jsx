import { ellipseOutline, predictionEllipse } from "../../../analysis/predictionEllipse.js";
import { TOKENS } from "../../../clinical/palette.js";

const SIZE = 320;
const PAD_LEFT = 44;
const PAD_BOTTOM = 40;
const PAD = 14;
const FIELD = SIZE - PAD_LEFT - PAD;
const STEPS = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50];

/** A round grid step that gives 2 to 4 divisions on each side of zero. */
function gridStep(extent) {
  return STEPS.find((step) => extent / step <= 4) ?? STEPS.at(-1);
}

function formatTick(value) {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/**
 * Statokinesigram seen from above, at one true scale on both axes: the AP/ML path, its 95 %
 * prediction ellipse and the mean position, over a grid in the trace unit. `extent` is the
 * half-width the data needs; the field is rounded up to whole grid steps around it.
 */
export function SwayShape({ samples, ellipse, extent, labels }) {
  const shape = ellipse ?? (samples.length >= 3 ? predictionEllipse(samples) : null);
  const step = gridStep(extent);
  const half = Math.ceil((extent * 1.05) / step) * step;
  const scale = FIELD / 2 / half;
  const cx = PAD_LEFT + FIELD / 2;
  const cy = PAD + FIELD / 2;
  const x = (ml) => cx + ml * scale;
  const y = (ap) => cy - ap * scale;
  const toPath = (points) => points.map((point, index) => `${index ? "L" : "M"}${x(point.ml).toFixed(1)} ${y(point.ap).toFixed(1)}`).join(" ");
  const ticks = [];
  for (let value = -half; value <= half + step / 2; value += step) ticks.push(value);
  const mean = samples.length
    ? { ml: samples.reduce((sum, point) => sum + point.ml, 0) / samples.length, ap: samples.reduce((sum, point) => sum + point.ap, 0) / samples.length }
    : null;

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE - PAD + PAD_BOTTOM - PAD}`} className="h-full w-full" role="img" aria-label={labels.title}>
      <rect x={PAD_LEFT} y={PAD} width={FIELD} height={FIELD} fill={TOKENS.plot} stroke={TOKENS.line} />
      {ticks.map((value) => (
        <g key={value}>
          <line x1={x(value)} x2={x(value)} y1={PAD} y2={PAD + FIELD} stroke={value === 0 ? TOKENS.lineStrong : TOKENS.lineSoft} />
          <line x1={PAD_LEFT} x2={PAD_LEFT + FIELD} y1={y(value)} y2={y(value)} stroke={value === 0 ? TOKENS.lineStrong : TOKENS.lineSoft} />
          <text x={x(value)} y={PAD + FIELD + 14} textAnchor="middle" fontSize="10" fill={TOKENS.ink3}>{formatTick(value)}</text>
          <text x={PAD_LEFT - 6} y={y(value) + 3.5} textAnchor="end" fontSize="10" fill={TOKENS.ink3}>{formatTick(value)}</text>
        </g>
      ))}
      {shape ? <path d={`${toPath(ellipseOutline(shape))} Z`} fill={TOKENS.series2} fillOpacity="0.12" stroke={TOKENS.chartPlum} strokeWidth="1.75" /> : null}
      {samples.length > 1 ? <path d={toPath(samples)} fill="none" stroke={TOKENS.series1} strokeWidth="1.25" strokeOpacity="0.85" strokeLinejoin="round" /> : null}
      {mean ? (
        <g stroke={TOKENS.ink} strokeWidth="1.5">
          <line x1={x(mean.ml) - 5} x2={x(mean.ml) + 5} y1={y(mean.ap)} y2={y(mean.ap)} />
          <line x1={x(mean.ml)} x2={x(mean.ml)} y1={y(mean.ap) - 5} y2={y(mean.ap) + 5} />
        </g>
      ) : null}
      <text x={cx} y={PAD + FIELD + 32} textAnchor="middle" fontSize="11" fontWeight="600" fill={TOKENS.ink2}>{labels.ml}</text>
      <text x={12} y={cy} textAnchor="middle" fontSize="11" fontWeight="600" fill={TOKENS.ink2} transform={`rotate(-90 12 ${cy})`}>{labels.ap}</text>
      <text x={PAD_LEFT + FIELD - 6} y={PAD + 14} textAnchor="end" fontSize="10" fill={TOKENS.ink3}>{labels.anterior}</text>
      <text x={PAD_LEFT + 6} y={PAD + FIELD - 6} fontSize="10" fill={TOKENS.ink3}>{labels.posterior}</text>
    </svg>
  );
}
