/** What the review and the PDF report draw from the same sway samples ({ ap, ml, resultant }). */

export const DIRECTIONS = 16;
export const DISTANCE_STEPS = 10;

/**
 * Where the sway spends its time, on `size` × `size` cells over ±`extent`, front row first: each
 * sample is spread over a small area, then summed. Values run from 0 to 1.
 */
export function densityGrid(samples, extent, size) {
  const spread = 2 * (size * 0.04) ** 2;
  const place = (value) => ((value / extent + 1) / 2) * size - 0.5;
  const cells = Array.from({ length: size ** 2 }, (_, index) => {
    const column = index % size;
    const row = size - 1 - Math.floor(index / size);
    return samples.reduce((sum, sample) => sum + Math.exp(-((place(sample.ml) - column) ** 2 + (place(sample.ap) - row) ** 2) / spread), 0);
  });
  const max = Math.max(...cells);
  return cells.map((value) => (max > 0 ? value / max : 0));
}

/** Share of the time spent leaning in each direction, clockwise from the front. */
export function directionShares(samples) {
  const shares = new Array(DIRECTIONS).fill(0);
  samples.forEach(({ ap, ml }) => {
    shares[Math.round((Math.atan2(ml, ap) / (2 * Math.PI)) * DIRECTIONS + DIRECTIONS) % DIRECTIONS] += 1 / samples.length;
  });
  return shares;
}

/** Share of the time spent at each distance from the centre, in equal steps up to `max`. */
export function distanceShares(samples) {
  const max = Math.max(0.1, ...samples.map((sample) => sample.resultant));
  const shares = new Array(DISTANCE_STEPS).fill(0);
  samples.forEach((sample) => {
    shares[Math.min(DISTANCE_STEPS - 1, Math.floor((sample.resultant / max) * DISTANCE_STEPS))] += 1 / samples.length;
  });
  return { max, shares };
}
