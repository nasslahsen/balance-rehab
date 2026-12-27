import { formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";

/** `unit` is a key of t.assessment.measure: cm, cm2, cmPerSecond, degrees, percent, score, seconds or count. */
export function formatMeasure(t, value, unit, digits = 1) {
  if (value == null || !Number.isFinite(Number(value))) return formatNumber(null);
  return interpolate(t.assessment.measure[unit], { value: formatNumber(value, digits) });
}

/** Unit label of a sway trace: centimetres for the board, percent of the image for the webcam. */
export function traceUnitLabel(t, unit) {
  return unit === "%" ? t.assessment.unitFramePercent : t.assessment.unitCm;
}

export function axisLabel(t, axis, unit) {
  return interpolate(t.assessment.axisWithUnit, { axis, unit: traceUnitLabel(t, unit) });
}

export function clampPercent(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(100, numeric)) : 0;
}

export function initials(name = "") {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Rows of a RombergPair: eyes open and closed values of each measure, with its quotient. */
export function rombergRows(t, romberg) {
  return [
    { label: t.assessment.romberg.area, open: romberg.open.ellipseArea95, closed: romberg.closed.ellipseArea95, quotient: romberg.area, format: (value) => formatMeasure(t, value, "cm2") },
    { label: t.assessment.romberg.velocity, open: romberg.open.swayVelocity, closed: romberg.closed.swayVelocity, quotient: romberg.velocity, format: (value) => formatMeasure(t, value, "cmPerSecond") },
  ].filter((row) => row.open != null && row.closed != null);
}

export function rombergLabels(t) {
  return { eyesOpen: t.eyesOpen, eyesClosed: t.eyesClosed, quotient: t.patientsPage.record.quotient };
}
