import { STATUS_COLORS, TOKENS } from "../../clinical/palette.js";
import { initials } from "./patientModel.js";

// The palette's colours, each with initials that read at 4.5:1 or more on it.
const FILLS = [
  ["#277DA1", TOKENS.onAccent],
  ["#43AA8B", TOKENS.ink],
  ["#F9C74F", TOKENS.ink],
  ["#F3722C", TOKENS.ink],
  ["#90BE6D", TOKENS.ink],
  ["#577590", TOKENS.onAccent],
  ["#F9844A", TOKENS.ink],
];

/** The same person has the same colour on every screen. */
function fillFor(name = "") {
  let hash = 7;
  for (const letter of name) hash = (hash * 17 + letter.codePointAt(0)) >>> 0;
  return FILLS[hash % FILLS.length];
}

/** Initials on the person's own colour, with a small status dot unless a badge next to it already says it. `plain` is white, for the coloured banner. */
export function PatientAvatar({ name, status, size = "md", dot = true, plain = false }) {
  const [backgroundColor, color] = plain ? [TOKENS.surface, TOKENS.ink] : fillFor(name);
  const box = { sm: "h-9 w-9 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl" }[size];
  const dotSize = size === "lg" ? "h-4 w-4" : "h-3 w-3";
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full font-semibold ${box}`} style={{ backgroundColor, color }} aria-hidden>
      {initials(name)}
      {dot ? <span className={`absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-surface ${dotSize}`} style={{ backgroundColor: STATUS_COLORS[status] ?? STATUS_COLORS["No sessions"] }} /> : null}
    </span>
  );
}
