// Single source of the interface colours, built on ten: F94144 F3722C F8961E F9844A F9C74F 90BE6D 43AA8B
// 4D908E 577590 277DA1. Fills use them as they are; text on white uses deeper shades of the same hues.
// tailwind.config.js reads TOKENS, charts and canvases read
// COLORS, the exercise screens read PLAY. The accent is reserved for the brand, actions and the first
// data series; clinical states use their own colours.
export const TOKENS = {
  canvas: "#F5F5F7",
  surface: "#FFFFFF",
  surfaceMuted: "#F5F5F7",
  line: "#E3E3E8",
  lineSoft: "#EFEFF2",
  lineStrong: "#D2D2D7",
  ink: "#1D1D1F",
  ink2: "#48484D",
  ink3: "#66666C",
  inkDisabled: "#A1A1A8",
  accent: "#4D908E",
  accentHover: "#35706E",
  accentSubtle: "#E6F1F1",
  nav: "#FBFBFD",
  // Text and icons drawn on accent fills, and the accent used as text (links, active labels).
  onAccent: "#FFFFFF",
  accentInk: "#35706E",
  // Filled buttons and markers: deep enough for white text (5:1).
  action: "#277DA1",
  actionHover: "#1F6685",
  onAction: "#FFFFFF",
  improving: "#23705A",
  improvingBg: "#E3F4EF",
  stable: "#1F6685",
  stableBg: "#E3F0F5",
  followUp: "#954E00",
  followUpBg: "#FEF0DD",
  declining: "#C4211F",
  decliningBg: "#FEE8E8",
  noData: "#4C6780",
  noDataBg: "#EFEFF2",
  // Borders of tinted status panels, and the pressed state of destructive buttons.
  improvingLine: "#B5DDD1",
  stableLine: "#B5D5E2",
  followUpLine: "#FCD4A2",
  decliningLine: "#FCBFC0",
  decliningHover: "#A01917",
  inkHover: "#333336",
  // Chart series beyond the status colours, the second-best score band and plot backgrounds.
  chartYellow: "#7D5A00",
  chartIndigo: "#577590",
  chartPlum: "#B0430B",
  chartSlate: "#4C6780",
  bandGood: "#48692E",
  plot: "#FFFFFF",
  // Live recording screens: page, camera field, dark overlays, sidebar, empty camera view.
  liveCanvas: "#F5F5F7",
  liveField: "#E1EAF3",
  liveOverlay: "#10243A",
  liveSidebar: "#FFFFFF",
  webcam: "#E6F1F3",
  webcamInk: "#10243A",
  webcamInk2: "#40536A",
  // Badges and lights: simulated data, recording, ready.
  simulated: "#F9C74F",
  simulatedInk: "#5E4300",
  recording: "#F94144",
  ready: "#43AA8B",
  // Fills for charts and status markers (graphics, 3:1 on white), brighter than the text colours above.
  improvingFill: "#43AA8B",
  stableFill: "#277DA1",
  followUpFill: "#F8961E",
  decliningFill: "#F94144",
  noDataFill: "#A9B8C6",
  fairFill: "#F9C74F",
  goodFill: "#90BE6D",
  series1: "#277DA1",
  series2: "#F8961E",
  series3: "#43AA8B",
  series4: "#F94144",
  series5: "#F9C74F",
  series6: "#4D908E",
  series7: "#F94144",
  // Exercise screens: the stage behind the camera image and the colours drawn on it.
  stage: "#10243A",
  playGood: "#3DDC84",
  playFrame: "#7CCBF2",
  playInk: "#1B6FA8",
  playMiss: "#FF5D73",
  playTarget: "#FFD23F",
  playLeft: "#2F80ED",
  playRight: "#FF8A2A",
  playNeutral: "#8CA0B8",
  playWall: "#F3722C",
  playWarn: "#FF9A3D",
};


export const COLORS = {
  red: TOKENS.declining,
  orange: TOKENS.followUp,
  yellow: TOKENS.chartYellow,
  green: TOKENS.improving,
  teal: TOKENS.accentInk,
  blue: TOKENS.stable,
  indigo: TOKENS.chartIndigo,
  plum: TOKENS.chartPlum,
  slate: TOKENS.chartSlate,
  ink: TOKENS.ink,
  axis: TOKENS.ink3,
  grid: TOKENS.lineSoft,
  plot: TOKENS.plot,
  surface: TOKENS.surface,
  cursor: TOKENS.surfaceMuted,
};

/** Colours drawn on the exercise stage, over the camera image. */
export const PLAY = {
  good: TOKENS.playGood,
  miss: TOKENS.playMiss,
  target: TOKENS.playTarget,
  left: TOKENS.playLeft,
  right: TOKENS.playRight,
  neutral: TOKENS.playNeutral,
  wall: TOKENS.playWall,
  warn: TOKENS.playWarn,
};

export const STATUS_COLORS = {
  Stable: TOKENS.stableFill,
  Improving: TOKENS.improvingFill,
  "Follow-up": TOKENS.followUpFill,
  Declining: TOKENS.decliningFill,
  "No sessions": TOKENS.noDataFill,
};

export const STATUS_TONES = {
  Stable: "active",
  Improving: "connected",
  "Follow-up": "warning",
  Declining: "danger",
};

const SCORE_BANDS = [
  [50, COLORS.red],
  [65, COLORS.orange],
  [75, COLORS.yellow],
  [85, TOKENS.bandGood],
  [Infinity, COLORS.green],
];

/** Score bands, low to high, for histograms that colour one bar per band. */
export const SCORE_BAND_COLORS = SCORE_BANDS.map(([, color]) => color);

/** The same bands as fills, for bars and other graphics. */
export const SCORE_BAND_FILLS = [TOKENS.decliningFill, TOKENS.followUpFill, TOKENS.fairFill, TOKENS.goodFill, TOKENS.improvingFill];

export function scoreColor(score) {
  if (score == null) return COLORS.slate;
  return SCORE_BANDS.find(([limit]) => score < limit)[1];
}

/** The fill of a score's band, for rings, bars and dots drawn as graphics. */
export function scoreFill(score) {
  if (score == null) return TOKENS.noDataFill;
  return SCORE_BAND_FILLS[SCORE_BANDS.findIndex(([limit]) => score < limit)];
}
