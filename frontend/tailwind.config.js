import { TOKENS } from "./src/clinical/palette.js";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  // Hover styles only on devices that can hover, so a tapped tile on a phone does not keep them.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        canvas: TOKENS.canvas,
        surface: { DEFAULT: TOKENS.surface, muted: TOKENS.surfaceMuted },
        line: { DEFAULT: TOKENS.line, soft: TOKENS.lineSoft, strong: TOKENS.lineStrong },
        ink: { DEFAULT: TOKENS.ink, 2: TOKENS.ink2, 3: TOKENS.ink3, disabled: TOKENS.inkDisabled, hover: TOKENS.inkHover },
        // The colour of the section on screen, set by AppShell (see layout/pageThemes.js).
        accent: { DEFAULT: "rgb(var(--accent) / <alpha-value>)", hover: TOKENS.accentHover, subtle: "rgb(var(--accent-subtle) / <alpha-value>)", ink: "rgb(var(--accent-ink) / <alpha-value>)" },
        "on-accent": TOKENS.onAccent,
        action: { DEFAULT: "rgb(var(--action) / <alpha-value>)", hover: "rgb(var(--action-hover) / <alpha-value>)" },
        "on-action": "rgb(var(--on-action) / <alpha-value>)",
        status: {
          improving: TOKENS.improving,
          "improving-bg": TOKENS.improvingBg,
          stable: TOKENS.stable,
          "stable-bg": TOKENS.stableBg,
          "follow-up": TOKENS.followUp,
          "follow-up-bg": TOKENS.followUpBg,
          declining: TOKENS.declining,
          "declining-bg": TOKENS.decliningBg,
          none: TOKENS.noData,
          "none-bg": TOKENS.noDataBg,
          "improving-line": TOKENS.improvingLine,
          "stable-line": TOKENS.stableLine,
          "follow-up-line": TOKENS.followUpLine,
          "declining-line": TOKENS.decliningLine,
          "declining-hover": TOKENS.decliningHover,
        },
        live: { canvas: TOKENS.liveCanvas, field: TOKENS.liveField, overlay: TOKENS.liveOverlay, sidebar: TOKENS.liveSidebar },
        webcam: { DEFAULT: TOKENS.webcam, ink: TOKENS.webcamInk, "ink-2": TOKENS.webcamInk2 },
        signal: { simulated: TOKENS.simulated, "simulated-ink": TOKENS.simulatedInk, recording: TOKENS.recording, ready: TOKENS.ready },
        nav: TOKENS.nav,
        stage: TOKENS.stage,
        "play-frame": TOKENS.playFrame,
        "play-ink": TOKENS.playInk,
        // Earlier names, kept so every screen resolves to the tokens above.
        rehab: {
          red: TOKENS.declining,
          orange: TOKENS.followUp,
          yellow: TOKENS.chartYellow,
          green: TOKENS.improving,
          teal: TOKENS.accentInk,
          blue: TOKENS.stable,
          ink: TOKENS.ink,
          muted: TOKENS.ink3,
          line: TOKENS.line,
          bg: TOKENS.canvas,
        },
      },
      fontFamily: {
        // San Francisco on Apple devices, Inter (its closest open relative) elsewhere.
        sans: ["-apple-system", "BlinkMacSystemFont", "Inter Variable", "Segoe UI", "sans-serif"],
      },
      fontSize: {
        // One scale for the whole app: 12 / 14 / 16 / 20 / 28 / 44. 2xs and 2xl are kept as aliases.
        "2xs": ["12px", "16px"],
        xs: ["12px", "16px"],
        sm: ["14px", "20px"],
        base: ["14px", "20px"],
        lg: ["16px", "24px"],
        xl: ["20px", "28px"],
        "2xl": ["20px", "28px"],
        "3xl": ["28px", "34px"],
        "4xl": ["44px", "48px"],
      },
      borderRadius: {
        // Radius grows with the size of the element: chips 6, controls 12, panels 16, banners 20.
        md: "6px",
        lg: "12px",
        xl: "16px",
        "2xl": "16px",
        "3xl": "20px",
      },
      boxShadow: {
        // White panels lift slightly off the page; floating layers cast a real shadow.
        sm: "none",
        clinical: "0 1px 2px rgba(20, 30, 60, 0.04), 0 8px 24px rgba(20, 30, 60, 0.05)",
        "clinical-lg": "0 12px 32px rgba(0, 0, 0, 0.12)",
        card: "0 12px 32px rgba(0, 0, 0, 0.12)",
      },
      letterSpacing: {
        kicker: "0.04em",
      },
    },
  },
  plugins: [],
};
