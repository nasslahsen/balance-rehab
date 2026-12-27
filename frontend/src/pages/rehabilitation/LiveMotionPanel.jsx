import { Check, Flame, Timer, X } from "lucide-react";

import { PLAY } from "../../clinical/palette.js";
import { indicatorsFor } from "./engine/index.js";
import { formatElapsed, formatPercent, liveCountText } from "./text.js";

const RING = { size: 50, stroke: 6 };

/** Live success share: done out of done and missed, or time held out of time tracked. */
export function liveSuccess(exerciseId, progress) {
  if (indicatorsFor(exerciseId).counts) {
    const total = (progress.hits ?? 0) + (progress.misses ?? 0);
    return total ? (progress.hits / total) * 100 : null;
  }
  return progress.trackedSeconds ? Math.min(100, (progress.heldSeconds / progress.trackedSeconds) * 100) : null;
}

function SuccessRing({ label, value, text }) {
  const radius = (RING.size - RING.stroke) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: RING.size, height: RING.size }} title={label}>
      <svg width={RING.size} height={RING.size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={RING.size / 2} cy={RING.size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={RING.stroke} />
        {value ? (
          <circle cx={RING.size / 2} cy={RING.size / 2} r={radius} fill="none" stroke={PLAY.good} strokeWidth={RING.stroke} strokeLinecap="round" strokeDasharray={`${(value / 100) * length} ${length}`} />
        ) : null}
      </svg>
      <span className="text-xs font-semibold tabular-nums">
        <span className="sr-only">{label}: </span>
        {text}
      </span>
    </div>
  );
}

/** The scoreboard over the exercise: success so far, what was done, and the time. */
export function LiveMotionPanel({ copy, exerciseId, live, durationSeconds }) {
  const success = liveSuccess(exerciseId, live.progress);
  const share = Math.min(100, (live.elapsed / durationSeconds) * 100);
  const combo = live.progress.combo ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-stage/85 px-3 py-2 text-white backdrop-blur-md sm:flex-nowrap sm:shadow-card">
      <SuccessRing label={copy.training.success} value={success} text={success == null ? "–" : formatPercent(copy, success)} />
      <div className="flex gap-4 text-sm font-semibold tabular-nums" role="status" aria-live="polite">
        {liveCountText(copy, exerciseId, live.progress).map((text, index) => (
          <span key={index} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-stage" style={{ backgroundColor: index ? PLAY.warn : PLAY.good }} aria-hidden>
              {index ? <X size={13} strokeWidth={3} /> : <Check size={13} strokeWidth={3} />}
            </span>
            {text}
          </span>
        ))}
      </div>
      {combo > 2 ? (
        <span className="flex items-center gap-0.5 text-lg font-semibold tabular-nums" style={{ color: PLAY.target }} aria-hidden>
          <Flame size={18} /> {combo}
        </span>
      ) : null}
      <div className="flex w-full items-center gap-2 sm:w-44">
        <Timer size={14} className="shrink-0 text-white/80" aria-hidden />
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full transition-all" style={{ width: `${share}%`, backgroundColor: PLAY.target }} />
        </div>
        <span className="whitespace-nowrap text-xs font-medium tabular-nums text-white/90">
          <span className="sr-only">{copy.training.time}: </span>
          {formatElapsed(copy, live.elapsed, durationSeconds)}
        </span>
      </div>
    </div>
  );
}
