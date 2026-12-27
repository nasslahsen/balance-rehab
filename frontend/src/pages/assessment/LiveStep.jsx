import { useEffect, useRef } from "react";
import { AlertTriangle, Timer } from "lucide-react";

import { Button } from "../../components/clinical/Button";
import { COLORS } from "../../clinical/palette.js";
import { isSimulated, usesBoard, usesWebcam } from "../../assessment/modes.js";
import { formatNumber } from "../../i18n/format.js";
import { interpolate } from "../../i18n/index.js";
import { IDLE_CUE, REST_HANDS } from "../rehabilitation/engine/follower.js";
import { PlayerFigure } from "../rehabilitation/game/PlayerFigure.jsx";
import { landmarksForControl } from "../../webcam/poseReplay.js";
import { WebcamPoseAssessment } from "../../webcam/WebcamPoseAssessment.jsx";
import { LiveSidebar } from "./LiveSidebar.jsx";
import { LiveSwayField } from "./LiveSwayField.jsx";
import { formatMeasure } from "./assessmentFormat.js";

export function LiveStep({ t, mode, durationSeconds, recording, webcamMirrored, onCancel }) {
  const { phase, countdown, elapsed, frame, stream, poseState, ready } = recording;
  const cameraActive = Boolean(stream?.getVideoTracks().some((track) => track.readyState === "live"));
  const seconds = Math.min(durationSeconds, Math.floor(elapsed));
  const progress = phase === "complete" ? 100 : (seconds / durationSeconds) * 100;
  const recordingNow = phase === "recording";
  const poseError = usesWebcam(mode) ? poseState?.error : null;

  return (
    <div className="min-h-screen bg-live-canvas p-2 lg:h-screen lg:overflow-hidden">
      <div className="grid gap-2 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_clamp(18.5rem,23vw,23rem)]">
        <section className="relative min-h-[70vh] overflow-hidden rounded-xl bg-stage lg:min-h-0">
          <div className="absolute inset-0">
            {usesWebcam(mode) && stream ? (
              <WebcamPoseAssessment stream={stream} mirrored={webcamMirrored} onMetrics={recording.onPoseMetrics} onState={recording.onPoseState} />
            ) : (
              <SignalView t={t} mode={mode} frame={frame} />
            )}
          </div>

                    <div className="absolute left-4 top-4 z-20 max-w-[calc(100%-11.5rem)] sm:max-w-[min(26rem,48%)] rounded-xl border border-white/10 bg-stage/80 px-4 py-3 text-white backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${recordingNow ? "animate-pulse bg-signal-recording" : ready ? "bg-signal-ready" : "bg-signal-simulated"}`} />
              <p className="text-xs font-semibold">{recordingNow ? t.assessment.statusRecording : t.assessment.statusCalibration}</p>
              {isSimulated(mode) ? <span className="rounded-full bg-signal-simulated px-2 py-0.5 text-2xs font-semibold text-signal-simulated-ink">{t.assessment.simulatedBadge}</span> : null}
            </div>
            <p className="mt-1.5 text-sm leading-5 text-white/85">{liveMessage(t, mode, phase, poseState, cameraActive, frame)}</p>
          </div>

          <div className="absolute right-4 top-4 z-20 w-36 sm:w-56 rounded-xl border border-white/10 bg-stage/80 px-4 py-3 text-white backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-white/70">{t.assessment.timeRemaining}</p>
              <Timer size={16} className="text-white/70" aria-hidden />
            </div>
            <p className="mt-1 text-3xl font-semibold leading-none tabular-nums">
              {formatNumber(durationSeconds - seconds, 0)}
              <span className="ml-1 text-sm font-medium text-white/70">{t.assessment.secondsShort}</span>
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-white/60 tabular-nums">
              <span>{interpolate(t.assessment.elapsedOfTotal, { elapsed: seconds, total: durationSeconds })}</span>
              <span>{formatMeasure(t, progress, "percent", 0)}</span>
            </div>
          </div>

          {countdown != null ? <CountdownOverlay t={t} value={countdown} /> : null}
          {poseError ? <PoseErrorOverlay t={t} message={t.assessment.poseErrors[poseError]} onCancel={onCancel} /> : null}
        </section>

        <LiveSidebar
          t={t}
          mode={mode}
          frame={frame}
          poseState={poseState}
          cameraActive={cameraActive}
          phase={phase}
          ready={ready}
          onEnd={recording.finish}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}

function SignalView({ t, mode, frame }) {
  const simulated = isSimulated(mode);
  const unit = frame?.unit ?? "cm";
  return (
    <div className="flex h-full flex-col items-center justify-center bg-stage px-8 pb-8 pt-28 text-white">
      <div className="aspect-square h-full max-h-[40rem] min-h-0 w-auto max-w-full">
        {frame?.trace.length ? (
          <LiveSwayField t={t} trace={frame.trace} unit={unit} label={t.assessment.liveTrace} />
        ) : (
          <p className="grid h-full place-items-center text-sm font-medium text-white/60">{t.assessment.liveTraceEmpty}</p>
        )}
      </div>
      {simulated ? <SimulatedPatient t={t} frame={frame} /> : null}
      <p className="mt-4 hidden max-w-xl text-center text-sm text-white/60 sm:block">{simulated ? t.assessment.simulatedViewDescription : t.assessment.boardViewDescription}</p>
    </div>
  );
}

// Field units the simulated body leans per centimetre of simulated board sway.
const LEAN_PER_CM = 0.12;
const PATIENT_LOOK = { shirt: "#F9844A", shirtShade: "#F3722C", podium: { top: "#43AA8B", side: "#277DA1" }, hands: null };

/** The scripted patient swaying with the simulated signal, in the same corner mirror as the exercises. */
function SimulatedPatient({ t, frame }) {
  const poseRef = useRef(null);
  const ap = frame?.ap ?? 0;
  const ml = frame?.ml ?? 0;
  useEffect(() => {
    poseRef.current = { landmarks: landmarksForControl({ ...IDLE_CUE, body: { x: ml * LEAN_PER_CM, y: ap * LEAN_PER_CM }, hands: REST_HANDS }) };
  }, [ap, ml]);
  return (
    <div className="absolute bottom-4 left-4 z-10 h-28 w-20 overflow-hidden rounded-2xl border-2 border-white bg-accent-subtle sm:h-44 sm:w-36 sm:border-4" aria-hidden="true">
      <PlayerFigure poseRef={poseRef} look={PATIENT_LOOK} exactHands={false} className="h-full w-full" />
      <span className="absolute inset-x-0 bottom-0 bg-stage/70 py-0.5 text-center text-2xs font-semibold text-white">{t.assessment.stageFigure}</span>
    </div>
  );
}

function CountdownOverlay({ t, value }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
      <div className="grid h-32 w-32 place-items-center rounded-full border-4 border-white/75 bg-live-overlay/60 text-center text-white shadow-2xl shadow-stage/30 backdrop-blur-sm">
        <div>
          <p className="text-6xl font-semibold leading-none tabular-nums">{value}</p>
          <p className="mt-1 px-2 text-2xs font-semibold text-white/75">{t.assessment.countdownLabel}</p>
        </div>
      </div>
    </div>
  );
}

function PoseErrorOverlay({ t, message, onCancel }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-live-overlay/40 p-6 backdrop-blur-sm">
      <div role="alert" className="max-w-md rounded-xl bg-surface p-6 text-center shadow-2xl">
        <AlertTriangle size={28} className="mx-auto" color={COLORS.orange} />
        <p className="mt-3 font-semibold text-ink">{message}</p>
        <p className="mt-2 text-sm text-ink-3">{t.assessment.demoStillAvailable}</p>
        <Button className="mt-5" onClick={onCancel}>
          {t.assessment.backToSetup}
        </Button>
      </div>
    </div>
  );
}

function liveMessage(t, mode, phase, poseState, cameraActive, frame) {
  if (phase === "complete") return t.assessment.liveComplete;
  if (phase === "recording") return usesBoard(mode) && frame?.boardConnected === false ? t.assessment.liveBoardInterrupted : t.assessment.liveRecording;
  if (phase === "countdown") return t.assessment.liveStartingSoon;
  const readiness = poseState?.readiness;
  if (usesWebcam(mode)) {
    if (poseState?.error) return t.assessment.poseErrors[poseState.error];
    if (!cameraActive || !readiness?.modelActive) return t.assessment.liveLoadingCamera;
    if (readiness.bodyBlockedByHands) return t.assessment.liveHandsBlocking;
    if (!readiness.fullBodyVisible) return t.assessment.liveMoveBack;
  }
  if (usesBoard(mode) && !(frame?.boardConnected && frame.boardSampleCount > 0)) return t.assessment.liveWaitingBoard;
  return t.assessment.liveStartingSoon;
}
