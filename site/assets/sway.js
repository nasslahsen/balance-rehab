// The same calculation as frontend/src/analysis/predictionEllipse.js and backend/app/services/board_metrics.py:
// the ellipse expected to hold 95 % of the points. A point is [medial-lateral, anterior-posterior] in cm.
export function predictionEllipse(points) {
  const n = points.length;
  if (n < 3) return null;
  const mean = (axis) => points.reduce((sum, p) => sum + p[axis], 0) / n;
  const x = mean(0), y = mean(1);
  let xx = 0, yy = 0, xy = 0;
  for (const p of points) { xx += (p[0] - x) ** 2; yy += (p[1] - y) ** 2; xy += (p[0] - x) * (p[1] - y); }
  xx /= n - 1; yy /= n - 1; xy /= n - 1;
  const m = n - 2;
  const k = ((2 * (n - 1) * (n + 1)) / (n * m)) * (m / 2) * (0.05 ** (-2 / m) - 1);
  const half = (xx + yy) / 2, spread = Math.hypot((xx - yy) / 2, xy);
  return {
    x, y,
    major: Math.sqrt(k * (half + spread)),
    minor: Math.sqrt(k * Math.max(0, half - spread)),
    angle: Math.atan2(2 * xy, xx - yy) / 2,
    area: Math.PI * k * Math.sqrt(Math.max(0, xx * yy - xy * xy)),
  };
}

/** A smooth SVG path through the points. SVG's y axis points down, so anterior is drawn upwards. */
export function smoothPath(points) {
  if (points.length < 2) return "";
  const q = points.map(([x, y]) => [x, -y]);
  let d = `M${q[0][0]} ${q[0][1]}`;
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], e = q[Math.min(q.length - 1, i + 2)];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(2)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(2)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(2)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(2)} ${c[0].toFixed(2)} ${c[1].toFixed(2)}`;
  }
  return d;
}

export function placeEllipse(element, ellipse) {
  element.setAttribute("rx", ellipse ? ellipse.major : 0);
  element.setAttribute("ry", ellipse ? ellipse.minor : 0);
  if (ellipse) element.setAttribute("transform", `translate(${ellipse.x} ${-ellipse.y}) rotate(${(-ellipse.angle * 180) / Math.PI})`);
}
