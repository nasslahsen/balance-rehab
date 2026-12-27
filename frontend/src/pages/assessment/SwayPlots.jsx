import { useEffect, useMemo, useRef } from "react";
import { CartesianGrid, Label, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { densityGrid, directionShares, distanceShares } from "../../analysis/swayMaps.js";
import { heatColor } from "../../clinical/heatScale.js";
import { COLORS, TOKENS } from "../../clinical/palette.js";
import { formatNumber } from "../../i18n/format.js";

const DENSITY_CELLS = 64;
const DENSITY_KEY = Array.from({ length: 12 }, (_, index) => `rgb(${heatColor(index / 11).join(",")})`);

/** Where the sway spends its time, seen from above with the front at the top. */
export function SwayDensityMap({ t, samples, extent }) {
  const canvas = useRef(null);
  const cells = useMemo(() => densityGrid(samples, extent, DENSITY_CELLS), [samples, extent]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const image = context.createImageData(DENSITY_CELLS, DENSITY_CELLS);
    cells.forEach((value, index) => image.data.set([...heatColor(value), 255], index * 4));
    context.putImageData(image, 0, 0);
  }, [cells]);

  return (
    <div>
      <div className="relative">
        <canvas ref={canvas} width={DENSITY_CELLS} height={DENSITY_CELLS} role="img" aria-label={t.assessment.densityTitle} className="block aspect-square w-full rounded-xl" />
        <span className="absolute inset-x-0 top-1/2 h-px bg-white/80" aria-hidden />
        <span className="absolute inset-y-0 left-1/2 w-px bg-white/80" aria-hidden />
      </div>
      <div className="mt-3 flex items-center gap-2 text-2xs font-semibold text-ink-3">
        <span>{t.assessment.densityLow}</span>
        <span className="flex h-2 flex-1 overflow-hidden rounded-full" aria-hidden>
          {DENSITY_KEY.map((color) => (
            <span key={color} className="flex-1" style={{ backgroundColor: color }} />
          ))}
        </span>
        <span>{t.assessment.densityHigh}</span>
      </div>
    </div>
  );
}

const ROSE_RADIUS = 108;

/** Share of the time spent leaning in each direction; the longest petal is the most frequent. */
export function LeanDirectionRose({ t, samples }) {
  const shares = directionShares(samples);
  const top = Math.max(...shares);
  const at = (turn, radius) => `${(radius * Math.sin(turn * 2 * Math.PI)).toFixed(1)} ${(-radius * Math.cos(turn * 2 * Math.PI)).toFixed(1)}`;
  return (
    <svg viewBox="-150 -132 300 264" className="block w-full" role="img" aria-label={t.assessment.directionTitle}>
      {[0.5, 1].map((share) => (
        <circle key={share} r={ROSE_RADIUS * share} fill="none" stroke={TOKENS.line} />
      ))}
      {shares.map((share, index) => {
        const radius = (share / top) * ROSE_RADIUS;
        const [from, to] = [(index - 0.44) / shares.length, (index + 0.44) / shares.length];
        return share ? <path key={index} d={`M0 0 L${at(from, radius)} A${radius} ${radius} 0 0 1 ${at(to, radius)} Z`} fill={TOKENS.series3} fillOpacity={share === top ? 1 : 0.5} /> : null;
      })}
      <g fontSize="12" fontWeight="600" fill={TOKENS.ink2}>
        <text y={-ROSE_RADIUS - 8} textAnchor="middle">{t.assessment.anteriorShort}</text>
        <text y={ROSE_RADIUS + 18} textAnchor="middle">{t.assessment.posteriorShort}</text>
        <text x={-ROSE_RADIUS - 7} y="4" textAnchor="end">{t.assessment.left}</text>
        <text x={ROSE_RADIUS + 7} y="4">{t.assessment.right}</text>
      </g>
      <text x={ROSE_RADIUS * 0.76} y={-ROSE_RADIUS * 0.76} fontSize="11" fill={TOKENS.ink3}>{formatNumber(top * 100, 0)}%</text>
    </svg>
  );
}

/** How far from the centre the sway stays: each bar is a share of the time. */
export function DistanceBars({ t, samples, unit }) {
  const { max, shares } = distanceShares(samples);
  const top = Math.max(...shares);
  return (
    <div className="flex h-full min-h-[14rem] flex-col" role="img" aria-label={t.assessment.distanceTitle}>
      <div className="flex flex-1 items-stretch gap-1 border-b border-line-strong">
        {shares.map((share, index) => (
          <div key={index} className="flex flex-1 flex-col justify-end">
            <span className={`text-center text-2xs tabular-nums ${share === top ? "font-bold text-ink" : "text-ink-3"}`}>{share < 0.005 ? "" : formatNumber(share * 100, 0)}</span>
            <span className="rounded-t" style={{ height: `${(share / top) * 86}%`, backgroundColor: TOKENS.playWall, opacity: share === top ? 1 : 0.5 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-2xs tabular-nums text-ink-3">
        {[0, 0.5, 1].map((part) => (
          <span key={part}>
            {formatNumber(max * part, 1)} {unit}
          </span>
        ))}
      </div>
    </div>
  );
}

/** AP and ML displacement over time on one chart, so the dominant direction stands out. */
export function SwayLineChart({ t, samples, series, yLabel }) {
  return (
    <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
      <LineChart data={samples} margin={{ top: 10, right: 16, bottom: 18, left: 4 }}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} tickFormatter={(value) => formatNumber(value, 0)}>
          <Label value={t.assessment.timeAxis} offset={-8} position="insideBottom" fill={COLORS.axis} fontSize={11} />
        </XAxis>
        <YAxis tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={44} tickFormatter={(value) => formatNumber(value, 1)}>
          <Label value={yLabel} angle={-90} position="insideLeft" fill={COLORS.axis} fontSize={11} style={{ textAnchor: "middle" }} />
        </YAxis>
        <ReferenceLine y={0} stroke={COLORS.axis} strokeDasharray="4 4" />
        {series.map((item) => (
          <Line key={item.dataKey} type="monotone" dataKey={item.dataKey} name={item.name} stroke={item.color} strokeWidth={2} dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
