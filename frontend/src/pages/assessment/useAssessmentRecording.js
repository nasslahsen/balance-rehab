import { useCallback, useEffect, useRef, useState } from "react";

import { usesBoard, usesWebcam } from "../../assessment/modes.js";
import { createAssessmentSource } from "../../assessment/sources/index.js";
import { SourceError } from "../../assessment/sources/sourceError.js";

const COUNTDOWN_SECONDS = 3;
const FRAME_INTERVAL_MS = 250;
const TRACKING_GRACE_MS = 1000;
const COMPLETE_DELAY_MS = 900;

/**
 * Drives one recording: start the source, wait until the patient (camera) and/or the board
 * are ready, count down, record for the configured duration, then hand the results over.
 * Phases: idle -> starting -> positioning -> countdown -> recording -> complete.
 */
export function useAssessmentRecording({ config, onComplete }) {
  const sourceRef = useRef(null);
  const startedAtRef = useRef(null);
  const phaseRef = useRef("idle");
  const completeTimerRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  const [phase, setPhaseState] = useState("idle");
  const [countdown, setCountdown] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [frame, setFrame] = useState(null);
  const [stream, setStream] = useState(null);
  const [poseState, setPoseState] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const setPhase = useCallback((next) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const stopSource = useCallback(() => {
    sourceRef.current?.stop();
    sourceRef.current = null;
    startedAtRef.current = null;
    setStream(null);
  }, []);

  const reset = useCallback(() => {
    window.clearTimeout(completeTimerRef.current);
    stopSource();
    setPhase("idle");
    setCountdown(null);
    setElapsed(0);
    setFrame(null);
    setPoseState(null);
  }, [setPhase, stopSource]);

  const start = async () => {
    reset();
    setError(null);
    setPhase("starting");
    const source = createAssessmentSource(config);
    try {
      await source.start();
    } catch (startError) {
      setPhase("idle");
      setError(startError instanceof SourceError ? startError.code : "sourceFailed");
      return false;
    }
    sourceRef.current = source;
    setStream(source.getStream());
    setFrame(source.getFrame(0));
    setPhase("positioning");
    return true;
  };

  const finish = useCallback(() => {
    const source = sourceRef.current;
    if (!source || phaseRef.current !== "recording") return;
    const recordedSeconds = Math.min(secondsSince(startedAtRef.current), config.durationSeconds);
    const results = source.getResults(recordedSeconds);
    stopSource();
    setPhase("complete");
    completeTimerRef.current = window.setTimeout(
      () => onCompleteRef.current({ results, recordedSeconds, recordedAt: new Date().toISOString() }),
      COMPLETE_DELAY_MS,
    );
  }, [config.durationSeconds, setPhase, stopSource]);

  const handlePoseMetrics = useCallback((metrics) => {
    const source = sourceRef.current;
    if (!source?.recordPose) return;
    if (phaseRef.current === "recording") source.recordPose(metrics, secondsSince(startedAtRef.current));
    else source.previewPose(metrics);
  }, []);

  const mode = config.acquisitionMode;
  const webcamReady = !usesWebcam(mode) || Boolean(poseState?.readiness?.ready);
  const boardReady = !usesBoard(mode) || Boolean(frame?.boardConnected && frame.boardSampleCount > 0);
  const ready = webcamReady && boardReady;

  useEffect(() => {
    if (!["positioning", "countdown", "recording"].includes(phase)) return undefined;
    const timer = window.setInterval(() => {
      const source = sourceRef.current;
      if (!source) return;
      const seconds = secondsSince(startedAtRef.current);
      setFrame(source.getFrame(seconds));
      if (phaseRef.current !== "recording") return;
      setElapsed(seconds);
      if (seconds >= config.durationSeconds) finish();
    }, FRAME_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [phase, config.durationSeconds, finish]);

  useEffect(() => {
    if (phase === "positioning" && ready) {
      setCountdown(COUNTDOWN_SECONDS);
      setPhase("countdown");
    }
  }, [phase, ready, setPhase]);

  useEffect(() => {
    if (phase !== "countdown" || countdown == null) return undefined;
    if (countdown === 0) {
      sourceRef.current?.beginRecording();
      startedAtRef.current = performance.now();
      setCountdown(null);
      setPhase("recording");
      return undefined;
    }
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, countdown, setPhase]);

  useEffect(() => {
    if (phase !== "countdown" || webcamReady) return undefined;
    const timer = window.setTimeout(() => {
      setCountdown(null);
      setPhase("positioning");
    }, TRACKING_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, webcamReady, setPhase]);

  useEffect(
    () => () => {
      window.clearTimeout(completeTimerRef.current);
      sourceRef.current?.stop();
    },
    [],
  );

  return {
    phase,
    countdown,
    elapsed,
    frame,
    stream,
    poseState,
    error,
    ready,
    start,
    finish,
    cancel: reset,
    clearError: () => setError(null),
    onPoseMetrics: handlePoseMetrics,
    onPoseState: setPoseState,
  };
}

function secondsSince(startedAt) {
  return startedAt == null ? 0 : (performance.now() - startedAt) / 1000;
}
