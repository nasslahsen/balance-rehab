let locale = "en-US";

export function setFormatLocale(code) {
  locale = code;
}

export function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
  const date = toDate(value);
  return date ? date.toLocaleDateString(locale, options) : "–";
}

export function formatDateTime(value) {
  const date = toDate(value);
  return date ? date.toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";
}

export function formatNumber(value, maximumFractionDigits = 1) {
  const numeric = Number(value);
  if (value == null || !Number.isFinite(numeric)) return "–";
  return numeric.toLocaleString(locale, { maximumFractionDigits });
}

function toDate(value) {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
