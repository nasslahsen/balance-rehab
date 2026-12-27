import { TOKENS } from "../../../clinical/palette.js";
import { formatNumber } from "../../../i18n/format.js";

/**
 * Eyes open and eyes closed side by side for each measure, as two bars on a shared scale, with
 * the quotient (closed / open) at the end of the row. A long second bar is a large quotient.
 */
export function RombergPair({ rows, labels }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 text-xs text-ink-3">
        <Key color={TOKENS.series1} label={labels.eyesOpen} />
        <Key color={TOKENS.series2} label={labels.eyesClosed} />
      </div>
      {rows.map((row) => {
        const max = Math.max(row.open ?? 0, row.closed ?? 0) || 1;
        return (
          <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-4">
            <div>
              <p className="mb-1.5 text-sm text-ink-2">{row.label}</p>
              <Bar value={row.open} max={max} color={TOKENS.series1} text={row.format(row.open)} />
              <Bar value={row.closed} max={max} color={TOKENS.series2} text={row.format(row.closed)} />
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold tabular-nums text-ink">{row.quotient == null ? "–" : formatNumber(row.quotient, 2)}</p>
              <p className="text-2xs text-ink-3">{labels.quotient}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Bar({ value, max, color, text }) {
  return (
    <div className="mb-1 flex items-center gap-2">
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line-soft">
        <div className="h-full rounded-full" style={{ width: `${value == null ? 0 : (value / max) * 100}%`, backgroundColor: color }} />
      </div>
      <span className="w-20 shrink-0 text-right text-xs tabular-nums text-ink-2">{text}</span>
    </div>
  );
}

function Key({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}
