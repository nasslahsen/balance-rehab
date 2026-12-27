import { hexToRgb, mix, tint } from "./color.js";
import { TOKENS } from "./palette.js";

const YELLOW = hexToRgb(TOKENS.fairFill);
const RED = hexToRgb(TOKENS.series4);

/** One warm scale for the sway density, from pale yellow to dark red, in the app and in the report. */
const HEAT = [tint(YELLOW, 0.12), tint(YELLOW, 0.6), YELLOW, hexToRgb(TOKENS.series2), hexToRgb(TOKENS.playWall), RED, mix(RED, hexToRgb(TOKENS.ink), 0.45)];

/** The [r, g, b] colour of an intensity from 0 to 1. */
export function heatColor(intensity) {
  const place = Math.min(0.9999, Math.max(0, intensity)) * (HEAT.length - 1);
  return mix(HEAT[Math.floor(place)], HEAT[Math.floor(place) + 1], place % 1);
}
