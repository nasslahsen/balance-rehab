import { exerciseMeta } from "./exerciseCatalog.js";

// One drawing per exercise of the movement it trains, on a 64 x 64 grid: a white figure on
// the exercise's gradient, the part the patient works on in yellow.
const HIGHLIGHT = "#FFE066";
const FIGURE = { stroke: "#FFFFFF", strokeWidth: 3.6, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" };

function Head({ x = 32, y = 11 }) {
  return <circle cx={x} cy={y} r="5" fill="#FFFFFF" />;
}

const DRAWINGS = {
  stability_challenge: (accent) => (
    <>
      <circle cx="32" cy="32" r="22" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2" strokeDasharray="4 4" />
      <Head />
      <path d="M32 17 V36 M32 22 L24 31 M32 22 L40 31 M32 36 L27 54 M32 36 L37 54" {...FIGURE} />
      <circle cx="32" cy="34" r="3.5" fill={accent} />
    </>
  ),
  weight_shift_trainer: (accent) => (
    <>
      <Head x={35} />
      <path d="M35 17 L32 36 M34 22 L26 31 M34 22 L42 30 M32 36 L26 54 M32 36 L38 54" {...FIGURE} />
      <path d="M6 40 H18 M6 40 L10 36 M6 40 L10 44 M58 40 H46 M58 40 L54 36 M58 40 L54 44" stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  path_following: (accent) => (
    <>
      <path d="M8 54 C 20 54, 14 30, 30 30 S 44 8, 56 10" fill="none" stroke={accent} strokeWidth="3" strokeDasharray="5 5" strokeLinecap="round" />
      <circle cx="30" cy="30" r="5.5" fill={accent} />
      <circle cx="56" cy="10" r="3.5" fill="none" stroke={accent} strokeWidth="2" />
      <circle cx="8" cy="54" r="3" fill="#FFFFFF" />
    </>
  ),
  balance_maze: (accent) => (
    <>
      <rect x="8" y="8" width="48" height="48" rx="4" fill="none" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M8 24 H38 M26 40 H56 M22 24 V8 M42 40 V56" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M14 16 H30 V32 H48 V48" stroke={accent} strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" fill="none" />
      <circle cx="14" cy="16" r="4" fill={accent} />
    </>
  ),
  reach_touch: (accent) => (
    <>
      <circle cx="52" cy="12" r="7" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2.5" />
      <Head x={28} y={14} />
      <path d="M28 20 V38 M28 25 L46 15 M28 25 L21 34 M28 38 L23 56 M28 38 L33 56" {...FIGURE} />
    </>
  ),
  balloon_pop: (accent) => (
    <>
      <ellipse cx="14" cy="11" rx="6" ry="7.5" fill="#8FD0FF" />
      <ellipse cx="50" cy="11" rx="6" ry="7.5" fill={accent} />
      <path d="M14 18.5 L18 24 M50 18.5 L46 24" stroke="#FFFFFF" strokeWidth="1.5" />
      <Head y={22} />
      <path d="M32 28 V43 M32 31 L20 24 M32 31 L44 24 M32 43 L27 58 M32 43 L37 58" {...FIGURE} />
    </>
  ),
  squat_trainer: (accent) => (
    <>
      <Head x={30} y={17} />
      <path d="M30 23 L28 38 M29 28 L42 30 M28 38 L40 42 L36 56 M28 38 L20 44 L22 56" {...FIGURE} />
      <path d="M54 12 V50 M54 12 L49 18 M54 12 L59 18 M54 50 L49 44 M54 50 L59 44" stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  single_leg_balance: (accent) => (
    <>
      <Head />
      <path d="M32 17 V36 M32 22 L22 28 M32 22 L42 28 M32 36 L32 56 M32 36 L40 44 L34 50" {...FIGURE} />
      <ellipse cx="32" cy="57" rx="9" ry="2.5" fill={accent} />
    </>
  ),
  obstacle_avoidance: (accent) => (
    <>
      <path d="M4 10 H28 M44 10 H60" stroke={accent} strokeWidth="6" strokeLinecap="round" />
      <path d="M36 18 V26 M36 18 L32 22 M36 18 L40 22" stroke={accent} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <Head x={36} y={33} />
      <path d="M36 39 V50 M36 42 L28 48 M36 42 L44 48 M36 50 L31 61 M36 50 L41 61" {...FIGURE} />
    </>
  ),
};

/** The movement of an exercise as a small drawing, on the gradient of its exercise. */
export function ExercisePictogram({ exerciseId, size = 56, className = "" }) {
  const { from, to } = exerciseMeta(exerciseId);
  const draw = DRAWINGS[exerciseId] ?? DRAWINGS.stability_challenge;
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl ${className}`} style={{ width: size, height: size, background: `linear-gradient(140deg, ${from}, ${to})` }}>
      <svg viewBox="0 0 64 64" width={size * 0.82} height={size * 0.82} aria-hidden="true">
        {draw(HIGHLIGHT)}
      </svg>
    </span>
  );
}
