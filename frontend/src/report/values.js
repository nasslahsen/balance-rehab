import { interpolate } from "../i18n/index.js";
import { formatNumber } from "../i18n/format.js";

export function hasValue(value) {
  return value != null && value !== "" && Number.isFinite(Number(value));
}

/** Formats a stored number with its unit template (`t.reportUnits`), or a dash when missing. */
export function withUnit(t, value, unit, digits = 2) {
  if (!hasValue(value)) return formatNumber(null);
  return interpolate(t.reportUnits[unit], { value: formatNumber(value, digits) });
}

/** A change with its sign; the built-in PDF fonts have no real minus, so an en dash stands in. */
export function signed(value, digits = 1) {
  const text = formatNumber(Math.abs(value), digits);
  if (text === formatNumber(0)) return "±0";
  return `${value < 0 ? "–" : "+"}${text}`;
}

export function trackingQualityPercent(fraction) {
  return hasValue(fraction) ? Number(fraction) * 100 : null;
}

export function hasBoardIndicators(results) {
  return [results.meanSwayAp, results.meanSwayMl, results.meanResultantSway, results.swayVelocity].some(hasValue);
}

export function isDemoSession(session) {
  return Boolean(session.isDemo) || session.acquisitionMode === "demo" || session.results?.acquisitionMode === "demo";
}

export function isoDay(value) {
  const date = new Date(value);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
