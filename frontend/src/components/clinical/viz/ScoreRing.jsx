import { TOKENS, scoreColor, scoreFill } from "../../../clinical/palette.js";
import { formatNumber } from "../../../i18n/format.js";

/** A 0-100 score as a ring filled to the score, in the colour of its band. */
export function ScoreRing({ score, size = 120, stroke = 10, label, unit }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const value = score == null ? 0 : Math.max(0, Math.min(100, score));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ? `${label}: ${score == null ? "–" : formatNumber(score, 0)}` : undefined}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={TOKENS.lineSoft} strokeWidth={stroke} />
        {score == null ? null : (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={scoreFill(score)}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div className="leading-none">
          <p className="font-semibold tabular-nums" style={{ fontSize: size * 0.3, color: score == null ? TOKENS.ink3 : scoreColor(score) }}>
            {score == null ? "–" : formatNumber(score, 0)}
          </p>
          {unit ? <p className="mt-1 text-xs text-ink-3">{unit}</p> : null}
        </div>
      </div>
    </div>
  );
}
