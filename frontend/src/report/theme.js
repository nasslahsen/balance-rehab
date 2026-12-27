import { hexToRgb, mix, tint } from "../clinical/color.js";
import { COLORS, TOKENS } from "../clinical/palette.js";

export const PAGE_W = 210;
export const MARGIN = 15;
export const CONTENT_W = PAGE_W - MARGIN * 2;
export const FOOTER_LINE_Y = 278;
export const CONTENT_BOTTOM = 272;

export { mix, tint };

export const INK = {
  primary: hexToRgb(COLORS.teal),
  blue: hexToRgb(COLORS.blue),
  orange: hexToRgb(COLORS.orange),
  yellow: hexToRgb(COLORS.yellow),
  red: hexToRgb(COLORS.red),
  green: hexToRgb(COLORS.green),
  grid: hexToRgb(COLORS.grid),
  text: [30, 41, 59],
  muted: [100, 116, 139],
  line: [203, 213, 225],
  soft: [248, 250, 252],
  white: [255, 255, 255],
};

/** The interface's bright fills, for shapes; text on them is INK.text, or white on blue. */
export const FILL = {
  blue: hexToRgb(TOKENS.series1),
  orange: hexToRgb(TOKENS.series2),
  green: hexToRgb(TOKENS.series3),
  red: hexToRgb(TOKENS.series4),
  yellow: hexToRgb(TOKENS.fairFill),
  lime: hexToRgb(TOKENS.goodFill),
  coral: hexToRgb(TOKENS.playWall),
};
export const RAINBOW = [FILL.red, FILL.coral, FILL.orange, FILL.yellow, FILL.lime, FILL.green, FILL.blue];

export const TINTS = {
  info: { fill: [239, 246, 255], border: [191, 219, 254], text: [30, 64, 175] },
  warning: { fill: [255, 247, 237], border: hexToRgb(COLORS.orange), text: [154, 52, 18] },
  empty: { fill: [255, 247, 247], border: hexToRgb(COLORS.red), text: hexToRgb(COLORS.red) },
};

const SEVERITY_COLORS = {
  Stable: FILL.green,
  "Moderate instability": FILL.yellow,
  "High instability": FILL.red,
};

export function severityColor(stabilityClass) {
  return SEVERITY_COLORS[stabilityClass] ?? INK.muted;
}
