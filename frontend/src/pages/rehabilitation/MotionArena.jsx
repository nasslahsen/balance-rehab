import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PLAY } from "../../clinical/palette.js";
import { landmarksForControl, poseReplayMode, setReplayCue } from "../../webcam/poseReplay.js";
import { useMediaPipePose } from "../../webcam/useMediaPipePose";
import { calibrate, controlFromLandmarks } from "./engine/control.js";
import { IDLE_CUE, createFollower } from "./engine/follower.js";
import { createTask } from "./engine/index.js";
import { PlayerFigure } from "./game/PlayerFigure.jsx";
import { WorldBackdrop, worldOf } from "./game/worlds.jsx";
import { clamp, round1 } from "./math.js";
import { MotionOverlay } from "./MotionOverlay.jsx";
import { useCamera } from "./useCamera.js";

const COUNTDOWN_SECONDS = 3;
const TICK_MS = 100;
// A pose result older than this no longer describes the patient; the tick counts as untracked.
const STALE_METRICS_MS = 400;

// Exercises steered with the whole body show what the patient steers on the stage; in the others the
// patient is the figure on the stage.
const STEERED = new Set(["weight_shift_trainer", "path_following", "balance_maze", "obstacle_avoidance"]);
// The patient's mirror: top right on phones, where the play field starts below it, and bottom left on
// larger screens.
const MIRROR = "pointer-events-none absolute right-3 top-2 z-20 h-20 w-16 overflow-hidden rounded-2xl border-2 border-white bg-accent-subtle shadow-card sm:bottom-4 sm:left-4 sm:right-auto sm:top-auto sm:h-44 sm:w-36 sm:border-4";
const FIELD = "absolute inset-x-0 bottom-0 top-[5.5rem] sm:top-0";
const HAND_TARGETS = new Set(["reach_touch", "balloon_pop"]);

/**
 * Runs one exercise for all nine: camera (or simulation), countdown with the goal, a fixed-rate
 * clock that feeds the latest pose to the exercise task, and the final result. The clock stops
 * while `paused`; `finishSignal` ends the run early. Every exercise keeps the patient in a small
 * mirror in the corner: the camera image with the tracked skeleton, or the scripted patient in the
 * simulation. `showCamera` enlarges the camera image over the illustrated world.
 */
export function MotionArena({ t, plan, startSimulated = false, showCamera, paused, finishSignal, onLive, onComplete, onBack }) {
  const [mode, setMode] = useState(startSimulated ? "simulation" : "camera");
  const camera = useCamera(mode === "camera");
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [task, setTask] = useState(() => createTask({ exerciseId: plan.gameType, difficulty: plan.difficulty, durationSeconds: plan.durationSeconds }));
  const [scripted] = useState(scriptedPatient);
  const followerRef = useRef(scripted.follower);
  const clockRef = useRef({ elapsed: 0, tickAt: 0, running: false });
  const metricsRef = useRef(null);
  const calibrationRef = useRef(null);
  const poseRef = useRef(startSimulated ? scripted.pose : null);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState(startSimulated ? "countdown" : "waiting");
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [view, setView] = useState(null);
  const simulated = mode === "simulation";
  const releaseCamera = camera.release;
  const onCompleteRef = useRef(onComplete);
  const replayEngaged = poseReplayMode() === "engaged";

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    clockRef.current.running = false;
    releaseCamera();
    setReplayCue(IDLE_CUE);
    const elapsed = clockRef.current.elapsed;
    const summary = task.finish();
    onCompleteRef.current({
      patientId: plan.patientId,
      gameType: plan.gameType,
      difficulty: plan.difficulty,
      durationSeconds: Math.round(elapsed),
      acquisitionMode: simulated ? "demo" : "webcam",
      ...summary,
      trackingQuality: simulated || elapsed <= 0 ? null : round1(clamp((summary.trackedSeconds / elapsed) * 100, 0, 100)),
    });
  }, [plan, releaseCamera, simulated, task]);

  useEffect(() => {
    const video = videoRef.current;
    if (!camera.stream || !video) return;
    video.srcObject = camera.stream;
    video.play().then(
      () => setPhase("countdown"),
      () => setPhase("countdown"),
    );
  }, [camera.stream]);

  useEffect(() => {
    if (phase !== "countdown") return undefined;
    setReplayCue(IDLE_CUE);
    setCountdown(COUNTDOWN_SECONDS);
    const timer = window.setInterval(() => {
      setCountdown((value) => {
        if (value > 1) return value - 1;
        window.clearInterval(timer);
        setPhase("running");
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (finishSignal > 0) finish();
  }, [finishSignal, finish]);

  useEffect(() => {
    const clock = clockRef.current;
    if (phase !== "running" || paused) {
      clock.running = false;
      return undefined;
    }
    clock.running = true;
    clock.tickAt = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      clock.elapsed += (now - clock.tickAt) / 1000;
      clock.tickAt = now;
      const elapsed = clock.elapsed;
      if (elapsed >= plan.durationSeconds) {
        window.clearInterval(timer);
        finish();
        return;
      }

      let control = null;
      if (simulated) {
        control = followerRef.current.step(task.cue(elapsed), elapsed);
        poseRef.current = { landmarks: landmarksForControl(control) };
      } else {
        if (replayEngaged) setReplayCue(task.cue(elapsed));
        const latest = metricsRef.current;
        const pose = latest && now - latest.receivedAt <= STALE_METRICS_MS ? latest.metrics.rawLandmarks?.pose : null;
        if (pose?.length) {
          calibrationRef.current ??= calibrate(pose);
          control = controlFromLandmarks(pose, calibrationRef.current);
        }
      }

      const next = task.step(control, elapsed);
      setView(next);
      onLive({ elapsed, simulated, progress: task.progress(), feedback: next.feedback });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [finish, onLive, paused, phase, plan, replayEngaged, simulated, task]);

  useMediaPipePose({
    videoRef,
    canvasRef,
    active: mode === "camera" && camera.status === "ready" && phase !== "waiting",
    t,
    onMetrics: (metrics) => {
      metricsRef.current = { metrics, receivedAt: performance.now() };
      const video = videoRef.current;
      poseRef.current = { landmarks: metrics.rawLandmarks?.pose, videoAspect: video?.videoHeight ? video.videoWidth / video.videoHeight : undefined };
    },
  });

  const startSimulation = () => {
    releaseCamera();
    setTask(createTask({ exerciseId: plan.gameType, difficulty: plan.difficulty, durationSeconds: plan.durationSeconds }));
    clockRef.current = { elapsed: 0, tickAt: 0, running: false };
    poseRef.current = scripted.pose;
    setMode("simulation");
    setPhase("countdown");
  };

  const world = worldOf(plan.gameType);
  const steered = STEERED.has(plan.gameType);
  const look = useMemo(
    () => ({ shirt: world.shirt[0], shirtShade: world.shirt[1], podium: world.podium, hands: HAND_TARGETS.has(plan.gameType) ? { left: PLAY.left, right: PLAY.right } : null }),
    [plan.gameType, world],
  );

  return (
    <div className="relative h-full overflow-hidden bg-stage">
      {showCamera ? null : <WorldBackdrop exerciseId={plan.gameType} className="absolute inset-0 h-full w-full" />}
      {showCamera || steered ? null : (
        <div className={FIELD}>
          <PlayerFigure key={phase} poseRef={poseRef} look={look} className="h-full w-full" />
        </div>
      )}
      {/* One element for both sizes of the camera, so enlarging it never restarts the video. It comes
          before the overlay in the stacking order when large, and above it when small. */}
      <div className={simulated || camera.status !== "ready" ? "hidden" : showCamera ? "absolute inset-0" : MIRROR} aria-hidden="true">
        <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full scale-x-[-1] object-cover" />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full scale-x-[-1]" />
        {showCamera ? null : <MirrorLabel>{t.rehabExercises.training.mirrorCamera}</MirrorLabel>}
      </div>
      {simulated ? (
        <div className={MIRROR} aria-hidden="true">
          <PlayerFigure poseRef={poseRef} look={look} exactHands={false} className="h-full w-full" />
          <MirrorLabel>{t.rehabExercises.training.mirrorFigure}</MirrorLabel>
        </div>
      ) : null}
      <MotionOverlay
        copy={t.rehabExercises}
        plan={plan}
        cameraUnavailable={mode === "camera" && camera.status === "unavailable"}
        cameraReason={camera.reason}
        phase={phase}
        countdown={countdown}
        view={view}
        progress={task.progress()}
        clockRef={clockRef}
        paused={paused}
        simulated={simulated}
        fieldClassName={showCamera ? "absolute inset-0" : FIELD}
        onUseSimulation={startSimulation}
        onBack={onBack}
      />
    </div>
  );
}

/** The simulation's patient, standing ready. */
function scriptedPatient() {
  const follower = createFollower();
  return { follower, pose: { landmarks: landmarksForControl(follower.step(IDLE_CUE, 0)) } };
}

function MirrorLabel({ children }) {
  return <span className="absolute inset-x-0 bottom-0 hidden bg-stage/70 py-0.5 text-center text-2xs font-semibold text-white sm:block">{children}</span>;
}
