// One icon per game: the thing that it is about, drawn with the 3D models of the game itself.
const ICONS = import.meta.glob("../../assets/icons/*.webp", { eager: true, query: "?url", import: "default" });
// How round the corners are, as a share of the size.
const ROUND = 0.24;

/** The icon of an exercise. Its name always stands beside it, so it has no text of its own. */
export function ExercisePictogram({ exerciseId, size = 56, className = "" }) {
  const icon = ICONS[`../../assets/icons/${exerciseId}.webp`] ?? ICONS["../../assets/icons/stability_challenge.webp"];
  return <img src={icon} alt="" draggable={false} className={`shrink-0 ${className}`} style={{ width: size, height: size, borderRadius: size * ROUND }} />;
}
