import { useEffect, useRef, useState } from "react";
import { Webcam } from "lucide-react";

import { ExercisePictogram } from "./ExercisePictogram.jsx";
import { ExerciseScene } from "./ExerciseScene.jsx";
import { goalText } from "./text.js";

const FLASH_MS = 900;

function Panel({ tone = "bg-stage/50", children }) {
  return <div className={`absolute inset-0 z-10 grid place-items-center p-6 text-center text-white backdrop-blur-sm ${tone}`}>{children}</div>;
}

/** A short green or amber flash whenever a task unit is completed or missed. */
function useFlash(progress) {
  const [flash, setFlash] = useState(null);
  const last = useRef({ hits: 0, misses: 0 });
  useEffect(() => {
    const hits = progress.hits ?? 0;
    const misses = progress.misses ?? 0;
    let kind = null;
    if (hits > last.current.hits) kind = "hit";
    else if (misses > last.current.misses) kind = "miss";
    last.current = { hits, misses };
    if (!kind) return undefined;
    setFlash({ kind, at: performance.now() });
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [progress.hits, progress.misses]);
  return flash?.kind ?? null;
}

export function MotionOverlay({ copy, plan, cameraUnavailable, cameraReason, phase, countdown, view, progress, clockRef, paused, simulated, drawTargets, onUseSimulation, onBack }) {
  const flash = useFlash(progress);

  if (cameraUnavailable) {
    return (
      <Panel tone="bg-stage/75">
        <div className="max-w-md">
          <ExercisePictogram exerciseId={plan.gameType} size={84} className="mx-auto mb-5" />
          <p className="text-xl font-semibold">{copy.training.cameraUnavailable}</p>
          <p className="mx-auto mt-2 text-sm text-white/90">{copy.training.cameraErrors[cameraReason]}</p>
          <p className="mx-auto mt-2 text-xs text-white/80">{copy.training.simulationExplanation}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onUseSimulation} className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-surface-muted">
              {copy.training.useSimulation}
            </button>
            <button type="button" onClick={onBack} className="rounded-full border border-white/50 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
              {copy.training.backToSetup}
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  if (phase === "waiting") {
    return (
      <Panel tone="bg-stage/60">
        <div>
          <Webcam className="mx-auto mb-4" size={34} />
          <p className="text-xl font-semibold">{copy.training.requestingCamera}</p>
          <span className="mx-auto mt-4 block h-6 w-6 animate-spin rounded-full border-2 border-white/25 border-t-white" aria-hidden="true" />
        </div>
      </Panel>
    );
  }

  if (phase === "countdown") {
    return (
      <Panel tone="bg-stage/10 !backdrop-blur-none">
        <div className="game-font flex w-full max-w-lg flex-col items-center">
          <p className="rounded-full bg-play-frame px-6 py-1.5 text-lg font-extrabold text-ink">{copy.training.getReady}</p>
          <p key={countdown} className="game-word game-count my-1 px-8 text-[168px] font-black leading-none tabular-nums sm:text-[220px]">
            {countdown}
          </p>
          <p className="rounded-[24px] border-4 border-play-frame bg-white px-6 py-4 text-lg font-extrabold leading-6 text-ink shadow-card">{goalText(copy, plan.gameType, plan.difficulty)}</p>
          {simulated ? <p className="mt-4 rounded-xl bg-signal-simulated/25 px-3 py-2 text-xs font-semibold text-signal-simulated-ink">{copy.training.simulationActive}</p> : null}
        </div>
      </Panel>
    );
  }

  if (!view) return null;

  if (view.feedback === "standInView") {
    return (
      <Panel>
        <div>
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-white/20">
            <Webcam size={26} />
          </div>
          <p className="text-xl font-semibold">{copy.cues.standInView}</p>
          <p className="mt-2 max-w-md text-sm text-white/90">{copy.training.trackingInstruction}</p>
        </div>
      </Panel>
    );
  }

  const flashTone = flash === "hit" ? "ring-signal-ready" : flash === "miss" ? "ring-signal-simulated" : "ring-transparent";
  const praise = flash === "hit" ? copy.training[`praise${1 + ((progress.hits ?? 0) % 4)}`] : null;
  return (
    <div className={`game-font absolute inset-0 ring-8 ring-inset transition-shadow ${flashTone}`}>
      {drawTargets ? <ExerciseScene view={view} exerciseId={plan.gameType} copy={copy} hits={progress.hits ?? 0} clockRef={clockRef} /> : null}
      {praise ? (
        <p key={progress.hits} className="game-praise absolute inset-x-0 top-24 sm:top-3 text-center text-6xl font-black sm:text-8xl" data-text={praise}>
          {praise}
        </p>
      ) : null}
      <div className="absolute inset-x-3 bottom-4 flex flex-col items-center gap-2">
        {simulated ? <span className="rounded-full bg-signal-simulated px-3 py-0.5 text-xs font-semibold text-signal-simulated-ink">{copy.training.simulatedBadge}</span> : null}
        <p className="rounded-full border-4 border-play-frame bg-white px-8 py-3 text-center text-xl font-extrabold text-ink shadow-card sm:text-2xl">{paused ? copy.training.paused : copy.cues[view.feedback]}</p>
      </div>
    </div>
  );
}
