import { createContext } from "react";

// Every section of the app has one colour, used for everything you can act on in it: `fill` is the
// colour itself, on its banner, buttons, tiles and menu entry, and `on` the text over it; `pressed`
// is its hover, `tint` marks selections, `ink` is a shade deep enough for text on white and `wash`
// its pale background. Every text pair reads at 4.5:1 or more.
export const PAGE_THEMES = {
  dashboard: { fill: "#277DA1", on: "#FFFFFF", tint: "#277DA1", ink: "#1F6685", pressed: "#1F6685", wash: "#E3F0F5" },
  patients: { fill: "#43AA8B", on: "#1D1D1F", tint: "#43AA8B", ink: "#23705A", pressed: "#389779", wash: "#E3F4EF" },
  balanceAssessment: { fill: "#F9C74F", on: "#1D1D1F", tint: "#DB9A0F", ink: "#7D5A00", pressed: "#F3B92F", wash: "#FEF5DD" },
  rehabGames: { fill: "#F3722C", on: "#1D1D1F", tint: "#F3722C", ink: "#B0430B", pressed: "#EA6015", wash: "#FEECE2" },
  progressAnalytics: { fill: "#90BE6D", on: "#1D1D1F", tint: "#7FB05A", ink: "#48692E", pressed: "#7FB05A", wash: "#EFF6E9" },
  about: { fill: "#4D908E", on: "#1D1D1F", tint: "#4D908E", ink: "#35706E", pressed: "#5D9E9C", wash: "#E6F1F1" },
  settings: { fill: "#577590", on: "#FFFFFF", tint: "#577590", ink: "#48637B", pressed: "#48637B", wash: "#EAEFF4" },
};

const channels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(" ");

/** The section's colour as the CSS variables behind Tailwind's `accent` and `action` colours. */
export function sectionStyle(page) {
  const theme = PAGE_THEMES[page] ?? PAGE_THEMES.dashboard;
  return {
    "--accent": channels(theme.tint),
    "--accent-ink": channels(theme.ink),
    "--accent-subtle": channels(theme.wash),
    "--action": channels(theme.fill),
    "--on-action": channels(theme.on),
    "--action-hover": channels(theme.pressed),
  };
}

/** The section on screen, so a component can pick up its colour. */
export const PageContext = createContext("dashboard");
