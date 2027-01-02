// A still of each game's 3D world, for cards and the review.
const PICTURES = import.meta.glob("../../assets/worlds/*.webp", { eager: true, query: "?url", import: "default" });

export function WorldPicture({ exerciseId, className = "" }) {
  return <img src={PICTURES[`../../assets/worlds/${exerciseId}.webp`]} alt="" loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}
