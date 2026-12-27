import { formatNumber } from "../../../i18n/format.js";

/**
 * A signed change with an arrow, green when it is an improvement and red when it is not.
 * Changes within `tolerance` read as no change.
 */
export function Delta({ value, higherIsBetter = true, tolerance = 0, format = (number) => formatNumber(number), className = "" }) {
  if (value == null || !Number.isFinite(value)) return null;
  const flat = Math.abs(value) <= tolerance;
  const better = higherIsBetter ? value > 0 : value < 0;
  const tone = flat ? "text-ink-3" : better ? "text-status-improving" : "text-status-declining";
  const arrow = flat ? "→" : value > 0 ? "↑" : "↓";
  return (
    <span className={`whitespace-nowrap text-xs font-medium tabular-nums ${tone} ${className}`}>
      {arrow} {value > 0 ? "+" : value < 0 ? "−" : ""}
      {format(Math.abs(value))}
    </span>
  );
}
