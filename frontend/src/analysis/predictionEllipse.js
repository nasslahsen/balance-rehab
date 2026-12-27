/**
 * 95 % prediction ellipse of AP/ML sway points (mirrors compute_ellipse_area_95 in
 * backend/app/services/board_metrics.py), as recommended by Schubert & Kirchner (2014): the
 * ellipse expected to contain 95 % of the points, from their sample covariance S.
 * Area = π · k · √det(S), with k from predictionEllipseFactor.
 */
export const ELLIPSE_COVERAGE = 0.95;

/** 2(n − 1)(n + 1) / (n(n − 2)) · F(coverage; 2, n − 2); tends to χ²(coverage; 2) as n grows. */
export function predictionEllipseFactor(n, coverage = ELLIPSE_COVERAGE) {
  const m = n - 2;
  const fQuantile = (m / 2) * ((1 - coverage) ** (-2 / m) - 1);
  return ((2 * (n - 1) * (n + 1)) / (n * m)) * fQuantile;
}

export function predictionEllipse(points) {
  if (points.length < 3) return null;
  const meanAp = average(points.map((point) => point.ap));
  const meanMl = average(points.map((point) => point.ml));
  const denominator = points.length - 1;
  const varAp = points.reduce((sum, point) => sum + (point.ap - meanAp) ** 2, 0) / denominator;
  const varMl = points.reduce((sum, point) => sum + (point.ml - meanMl) ** 2, 0) / denominator;
  const cov = points.reduce((sum, point) => sum + (point.ap - meanAp) * (point.ml - meanMl), 0) / denominator;

  const k = predictionEllipseFactor(points.length);
  const halfTrace = (varAp + varMl) / 2;
  const spread = Math.sqrt(((varMl - varAp) / 2) ** 2 + cov ** 2);
  return {
    centerAp: meanAp,
    centerMl: meanMl,
    area: Math.PI * k * Math.sqrt(Math.max(0, varAp * varMl - cov * cov)),
    semiMajor: Math.sqrt(k * (halfTrace + spread)),
    semiMinor: Math.sqrt(k * Math.max(0, halfTrace - spread)),
    // Angle of the major axis from the ML axis towards anterior, in radians.
    angle: Math.atan2(2 * cov, varMl - varAp) / 2,
  };
}

/** `count` points on the ellipse outline, as { ap, ml }. */
export function ellipseOutline(ellipse, count = 72) {
  const cos = Math.cos(ellipse.angle);
  const sin = Math.sin(ellipse.angle);
  return Array.from({ length: count + 1 }, (_, index) => {
    const theta = (2 * Math.PI * index) / count;
    const major = ellipse.semiMajor * Math.cos(theta);
    const minor = ellipse.semiMinor * Math.sin(theta);
    return { ml: ellipse.centerMl + major * cos - minor * sin, ap: ellipse.centerAp + major * sin + minor * cos };
  });
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
