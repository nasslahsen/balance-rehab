import { Activity, Award, Star, Trophy } from "lucide-react";

import { COLORS } from "../../clinical/palette.js";

const TIERS = [
  { min: 85, key: "gold", color: COLORS.yellow, Icon: Trophy },
  { min: 70, key: "silver", color: COLORS.slate, Icon: Award },
  { min: 55, key: "bronze", color: COLORS.orange, Icon: Star },
  { min: 0, key: "participation", color: COLORS.blue, Icon: Activity },
];

export function SessionMedal({ copy, score }) {
  const { key, color, Icon } = TIERS.find((tier) => score >= tier.min) ?? TIERS.at(-1);
  return (
    <div className="flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1" style={{ borderColor: color }}>
      <Icon size={13} style={{ color }} />
      <span className="text-xs font-semibold text-ink">{copy.review.medals[key]}</span>
    </div>
  );
}
