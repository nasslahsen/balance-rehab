import { Flame, Star, X } from "lucide-react";

import { PLAY } from "../../clinical/palette.js";
import { indicatorsFor } from "./engine/index.js";
import { formatElapsed, formatPercent, liveCountText } from "./text.js";

const CLOCK = { size: 60, stroke: 8 };

/** Live success share: done out of done and missed, or time held out of time tracked. */
export function liveSuccess(exerciseId, progress) {
  if (indicatorsFor(exerciseId).counts) {
    const total = (progress.hits ?? 0) + (progress.misses ?? 0);
    return total ? (progress.hits / total) * 100 : null;
  }
  return progress.trackedSeconds ? Math.min(100, (progress.heldSeconds / progress.trackedSeconds) * 100) : null;
}

/** The time left, as a ring that empties. */
function Clock({ label, text, left, share }) {
  const radius = (CLOCK.size - CLOCK.stroke) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: CLOCK.size, height: CLOCK.size }} title={text}>
      <svg width={CLOCK.size} height={CLOCK.size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={CLOCK.size / 2} cy={CLOCK.size / 2} r={radius} fill="none" className="stroke-play-frame/30" strokeWidth={CLOCK.stroke} />
        <circle cx={CLOCK.size / 2} cy={CLOCK.size / 2} r={radius} fill="none" className="stroke-play-frame" strokeWidth={CLOCK.stroke} strokeLinecap="round" strokeDasharray={`${share * length} ${length}`} />
      </svg>
      <span className="text-xl font-black tabular-nums text-ink" aria-hidden>
        {left}
      </span>
      <span className="sr-only">
        {label}: {text}
      </span>
    </div>
  );
}

/** The scoreboard over the exercise: what was done, what was missed, and the time left. */
export function LiveMotionPanel({ copy, exerciseId, live, durationSeconds }) {
  const success = liveSuccess(exerciseId, live.progress);
  const left = Math.max(0, durationSeconds - live.elapsed);
  const combo = live.progress.combo ?? 0;
  const [done, missed] = liveCountText(copy, exerciseId, live.progress);
  const count = indicatorsFor(exerciseId).counts ? (live.progress.hits ?? 0) : Math.round(live.progress.heldSeconds ?? 0);

  return (
    <div className="game-font flex items-center justify-between gap-4 rounded-[2rem] border-4 border-play-frame bg-white py-2 pl-4 pr-2.5 text-ink shadow-card sm:justify-start">
      <div className="flex items-center gap-2" role="status" aria-live="polite">
        <Star size={40} strokeWidth={2.5} fill={PLAY.target} color={PLAY.warn} aria-hidden />
        <span key={count} className="game-pop-in min-w-[1.2em] text-center text-5xl font-black leading-none tabular-nums text-play-ink" aria-hidden>
          {count}
        </span>
        <span className="sr-only">{done}</span>
      </div>
      <div className="flex min-w-[4.5rem] flex-col gap-0.5 text-sm font-extrabold tabular-nums">
        <span>
          <span className="sr-only">{copy.training.success}: </span>
          {success == null ? "–" : formatPercent(copy, success)}
        </span>
        {combo > 2 ? (
          <span className="flex items-center gap-1 text-accent-ink" aria-hidden>
            <Flame size={15} strokeWidth={3} /> x{combo}
          </span>
        ) : missed ? (
          <span className="flex items-center gap-1 whitespace-nowrap text-ink-2">
            <X size={15} strokeWidth={3} aria-hidden />
            {missed}
          </span>
        ) : null}
      </div>
      <Clock label={copy.training.time} text={formatElapsed(copy, live.elapsed, durationSeconds)} left={Math.ceil(left)} share={left / durationSeconds} />
    </div>
  );
}
