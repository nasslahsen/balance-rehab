import { Delta } from "../../components/clinical/viz/Delta.jsx";
import { formatDate } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { formatMeasure } from "./assessmentFormat.js";

const SCORE_TOLERANCE = 2;
const MEASURE_TOLERANCE = 0.2;

const ROWS = [
  { key: "totalBalanceScore", sessionKey: "totalScore", unit: "score", higherIsBetter: true },
  { key: "postureStabilityScore", sessionKey: "postureScore", unit: "score", higherIsBetter: true },
  { key: "boardStabilityScore", sessionKey: "boardScore", unit: "score", higherIsBetter: true },
  { key: "meanResultantSway", unit: "cm", higherIsBetter: false },
  { key: "ellipseArea95", unit: "cm2", higherIsBetter: false },
  { key: "swayVelocity", unit: "cmPerSecond", higherIsBetter: false },
  { key: "trunkDeviation", unit: "degrees", higherIsBetter: false },
  { key: "shoulderAsymmetry", unit: "percent", higherIsBetter: false },
  { key: "hipAsymmetry", unit: "percent", higherIsBetter: false },
  { key: "bodyCenterDeviation", unit: "percent", higherIsBetter: false },
];

/** This trial against the previous one of the same protocol: each indicator's value and its change. */
export function SessionComparison({ t, results, previousSession }) {
  const rows = ROWS.map((row) => ({
    ...row,
    current: results[row.key],
    previous: previousSession[row.sessionKey] ?? previousSession.results?.[row.key],
  })).filter((row) => row.current != null && row.previous != null);
  if (!rows.length) return null;

  return (
    <>
      <p className="mt-0.5 text-xs text-ink-3">{interpolate(t.assessment.comparisonDescription, { date: formatDate(previousSession.createdAt) })}</p>
      <dl className="mt-3 divide-y divide-line-soft">
        {rows.map((row) => (
          <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto_4.5rem] items-baseline gap-3 py-1.5 text-sm">
            <dt className="truncate text-ink-2">{t.assessment.indicators[row.key]}</dt>
            <dd className="font-semibold tabular-nums text-ink">{formatMeasure(t, row.current, row.unit)}</dd>
            <dd className="text-right">
              <Delta
                value={row.current - row.previous}
                higherIsBetter={row.higherIsBetter}
                tolerance={row.unit === "score" ? SCORE_TOLERANCE : MEASURE_TOLERANCE}
                format={(value) => formatMeasure(t, value, row.unit === "score" ? "count" : row.unit)}
              />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
