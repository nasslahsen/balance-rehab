export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function mean(values) {
  const finite = values.filter((value) => value != null).map(Number).filter(Number.isFinite);
  return finite.length ? finite.reduce((sum, value) => sum + value, 0) / finite.length : null;
}

export function round1(value) {
  return value == null ? null : Math.round(Number(value) * 10) / 10;
}

export function round2(value) {
  return value == null ? null : Math.round(Number(value) * 100) / 100;
}

export function byCreatedAtDesc(a, b) {
  return new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0);
}
