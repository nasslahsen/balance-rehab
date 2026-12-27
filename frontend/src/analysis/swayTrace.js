import { ellipseOutline, predictionEllipse } from "./predictionEllipse.js";

/**
 * Sway trajectory for plots (stabilogram, CoP-style map), built only from recorded samples.
 *
 * Board samples give AP/ML ultrasonic displacement in centimetres. Webcam-only sessions fall
 * back to the MediaPipe body-centre position, expressed in percent of the image frame, so
 * the unit is returned with the trace and must be shown on the axes.
 */
export function buildSwayTrace(results = {}) {
  const boardSamples = toTracePoints(results.sensorSamples ?? [], (sample) => [sample.ap, sample.ml]);
  const webcamSamples = toTracePoints(results.postureSamples ?? [], (sample) => [
    sample.bodyCenterY == null ? null : (0.5 - sample.bodyCenterY) * 100,
    sample.bodyCenterX == null ? null : (sample.bodyCenterX - 0.5) * 100,
  ]);
  const source = boardSamples.length ? "board" : webcamSamples.length ? "webcam" : "none";
  const points = center(source === "board" ? boardSamples : webcamSamples);
  return {
    source,
    unit: source === "webcam" ? "%" : "cm",
    simulated: results.acquisitionMode === "demo",
    samples: smooth(points),
    // From the unsmoothed board samples, like the ellipse-area indicator.
    ellipse: source === "board" ? predictionEllipse(points) : null,
  };
}

export function traceExtent(samples) {
  return Math.max(1, ...samples.flatMap((sample) => [Math.abs(sample.ap), Math.abs(sample.ml)]));
}

/** Half-width of a square AP/ML plot that holds the trace and its prediction ellipse. */
export function plotExtent({ samples, ellipse }) {
  return ellipse ? Math.max(traceExtent(samples), traceExtent(ellipseOutline(ellipse))) : traceExtent(samples);
}

function toTracePoints(samples, readAxes) {
  return samples
    .map((sample, index) => {
      const [ap, ml] = readAxes(sample).map((value) => (value == null ? NaN : Number(value)));
      if (!Number.isFinite(ap) || !Number.isFinite(ml)) return null;
      const t = Number.isFinite(Number(sample.t)) ? Number(sample.t) : index / 10;
      return { t, ap, ml };
    })
    .filter(Boolean);
}

function center(points) {
  if (!points.length) return points;
  const meanAp = points.reduce((sum, point) => sum + point.ap, 0) / points.length;
  const meanMl = points.reduce((sum, point) => sum + point.ml, 0) / points.length;
  return points.map((point) => ({ ...point, ap: point.ap - meanAp, ml: point.ml - meanMl }));
}

function smooth(points, halfWindow = 2) {
  return points.map((point, index) => {
    const window = points.slice(Math.max(0, index - halfWindow), index + halfWindow + 1);
    const ap = window.reduce((sum, item) => sum + item.ap, 0) / window.length;
    const ml = window.reduce((sum, item) => sum + item.ml, 0) / window.length;
    return { t: round(point.t, 2), ap: round(ap, 2), ml: round(ml, 2), resultant: round(Math.hypot(ap, ml), 2) };
  });
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
