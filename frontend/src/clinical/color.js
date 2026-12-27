const WHITE = [255, 255, 255];

export function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function mix(from, to, ratio) {
  return from.map((value, index) => Math.round(value + (to[index] - value) * ratio));
}

/** `color` mixed with white: 0 is white, 1 the full colour. */
export function tint(color, strength) {
  return mix(WHITE, color, strength);
}
