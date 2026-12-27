import { scoreFill } from "../../../clinical/palette.js";

/** A labelled 0-100 bar: the label, the value text and a bar filled in the value's score band. */
export function MeterBar({ label, value, text, aside, color }) {
  const width = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-2">{label}</span>
        <span className="flex items-baseline gap-2">
          {aside}
          <span className="font-semibold tabular-nums text-ink">{text}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line-soft">
        {value == null ? null : <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: color ?? scoreFill(value) }} />}
      </div>
    </div>
  );
}
