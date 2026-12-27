import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { COLORS, TOKENS } from "../../../clinical/palette.js";
import { formatDate, formatNumber } from "../../../i18n/format.js";

export const TARGET_SCORE = 75;
export const FOLLOW_UP_SCORE = 65;

/**
 * Balance score per visit, one line per protocol so that eyes-closed or dynamic trials never
 * pull the reference line down. With a single protocol the line is drawn as a filled area.
 */
export function VisitScoreChart({ t, visits, protocols, height = 280 }) {
  const data = visits.map((visit) => ({
    key: visit.key,
    label: formatDate(visit.date, { day: "numeric", month: "short" }),
    date: visit.date,
    ...Object.fromEntries(protocols.map((protocol) => [protocol.id, visit.trials[protocol.id]?.totalScore ?? null])),
  }));
  const single = protocols.length === 1;
  return (
    <div>
      {/* Named above the plot: inside it, the names end up under the score line. */}
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-3">
        <ReferenceKey color={COLORS.axis} label={`${t.clinicalTarget} ${TARGET_SCORE}`} />
        <ReferenceKey color={TOKENS.followUpFill} label={`${t.followUpThreshold} ${FOLLOW_UP_SCORE}`} />
      </ul>
      <div style={{ height }}>
        <ResponsiveContainer initialDimension={{ width: 1, height: 1 }} width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={COLORS.grid} vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} minTickGap={20} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} width={30} />
            <Tooltip content={<VisitTooltip protocols={protocols} />} />
            <ReferenceLine y={TARGET_SCORE} stroke={COLORS.axis} strokeDasharray="4 4" />
            <ReferenceLine y={FOLLOW_UP_SCORE} stroke={TOKENS.followUpFill} strokeDasharray="4 4" />
            {protocols.map((protocol) =>
              single ? (
                <Area key={protocol.id} type="monotone" dataKey={protocol.id} name={protocol.label} stroke={protocol.color} strokeWidth={2.5} fill={protocol.color} fillOpacity={0.12} dot={{ r: 3, fill: protocol.color, strokeWidth: 0 }} connectNulls isAnimationActive={false} />
              ) : (
                <Line key={protocol.id} type="monotone" dataKey={protocol.id} name={protocol.label} stroke={protocol.color} strokeWidth={protocol.primary ? 2.5 : 1.75} dot={{ r: protocol.primary ? 3 : 2.5, fill: protocol.color, strokeWidth: 0 }} connectNulls isAnimationActive={false} />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ReferenceKey({ color, label }) {
  return (
    <li className="flex items-center gap-2">
      <span className="w-5 border-t-2 border-dashed" style={{ borderColor: color }} aria-hidden />
      {label}
    </li>
  );
}

function VisitTooltip({ active, payload, protocols }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{formatDate(point.date)}</p>
      {protocols.map((protocol) =>
        point[protocol.id] == null ? null : (
          <p key={protocol.id} className="flex items-center gap-1.5 text-ink-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: protocol.color }} aria-hidden />
            {protocol.label}: <span className="font-semibold text-ink">{formatNumber(point[protocol.id])}</span>
          </p>
        ),
      )}
    </div>
  );
}

/** One colour per protocol, the same on every chart. */
export const PROTOCOL_COLORS = {
  static_eyes_open: TOKENS.accent,
  static_eyes_closed: TOKENS.series2,
  dynamic_eyes_open: TOKENS.series1,
  dynamic_eyes_closed: TOKENS.series7,
};
