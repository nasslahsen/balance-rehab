import { useState } from "react";
import { Camera, Mountain, Pause, Play, Square } from "lucide-react";

import { LiveMotionPanel } from "./LiveMotionPanel.jsx";
import { MotionArena } from "./MotionArena.jsx";
import { Toolbar, ToolbarButton, ToolbarDivider } from "./Toolbar.jsx";
import { exerciseText } from "./text.js";

const INITIAL_LIVE = { elapsed: 0, simulated: false, progress: {}, feedback: "waitingTracking" };

function GameButton({ onClick, icon: Icon, label, stop = false, className = "", children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full [&>svg]:shrink-0 text-sm font-semibold shadow-card transition ${
        stop ? "bg-status-declining text-white hover:bg-status-declining-hover" : "bg-white text-ink hover:bg-surface-muted"
      } ${className}`}
    >
      <Icon size={18} aria-hidden /> {children}
    </button>
  );
}

/**
 * The exercise on the whole screen: the world and the player, with the score and controls on top.
 * In a party, `title` names the mini game and `aside` draws the race against the rivals.
 */
export function TrainingStep({ t, plan: initialPlan, startSimulated, onBack, backLabel, title, aside, onRestart, onComplete }) {
  const copy = t.rehabExercises;
  // The plan is fixed for the whole run, whatever happens to the wizard state meanwhile.
  const [plan] = useState(initialPlan);
  const [live, setLive] = useState(INITIAL_LIVE);
  const [paused, setPaused] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [finishSignal, setFinishSignal] = useState(0);
  const exercise = exerciseText(t, plan.gameType);
  const started = live.elapsed > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-stage text-ink sm:relative sm:block sm:h-dvh sm:overflow-hidden">
      <div className={`relative overflow-hidden sm:h-full ${started ? "h-[min(calc(100dvh-11rem),150vw)]" : "h-dvh"}`}>
        <MotionArena
          t={t}
          plan={plan}
          startSimulated={startSimulated}
          showCamera={showCamera}
          paused={paused}
          finishSignal={finishSignal}
          onLive={setLive}
          onComplete={onComplete}
          onBack={onBack}
        />
        <Toolbar>
          <ToolbarButton onClick={onBack}>{backLabel ?? copy.training.backToSetup}</ToolbarButton>
          <ToolbarDivider />
          <ToolbarButton onClick={onRestart}>{copy.training.restart}</ToolbarButton>
          <span className="hidden items-center gap-2 border-l border-line-strong py-1 pl-4 pr-3 text-sm lg:flex">
            <span className="font-semibold">{title ?? exercise.title}</span>
            <span className="text-ink-3">{copy.difficultyLevels[plan.difficulty]}</span>
          </span>
        </Toolbar>
        {started ? aside?.(live, plan) : null}
      </div>
      {started ? (
        <div className="flex flex-1 flex-col justify-center gap-3 p-4 sm:contents">
          <div className="sm:absolute sm:right-3 sm:top-3 sm:z-20">
            <LiveMotionPanel copy={copy} exerciseId={plan.gameType} live={live} durationSeconds={plan.durationSeconds} />
          </div>
          <div className="flex gap-2 sm:absolute sm:bottom-4 sm:right-4 sm:z-20">
            {live.simulated ? null : (
              <GameButton icon={showCamera ? Mountain : Camera} label={showCamera ? copy.training.showWorld : copy.training.showCamera} onClick={() => setShowCamera((value) => !value)} className="w-12 shrink-0" />
            )}
            <GameButton icon={paused ? Play : Pause} onClick={() => setPaused((value) => !value)} className="flex-auto px-4 sm:flex-none sm:px-5">
              {paused ? copy.training.resume : copy.training.pause}
            </GameButton>
            <GameButton icon={Square} stop onClick={() => setFinishSignal((value) => value + 1)} className="flex-auto px-4 sm:flex-none sm:px-5">
              {copy.training.endTraining}
            </GameButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
