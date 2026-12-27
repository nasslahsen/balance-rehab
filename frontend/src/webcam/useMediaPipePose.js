import { useEffect, useRef, useState } from "react";
import { HolisticLandmarker } from "@mediapipe/tasks-vision";
import wasmBinaryPath from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url";
import wasmLoaderPath from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url";

import { calculatePostureMetrics } from "./poseMetrics.js";
import { clearPoseOverlay, drawHolisticOverlay } from "./poseDrawing.js";
import { createReplayLandmarker, poseReplayEnabled } from "./poseReplay.js";
import { holisticTrackingConfig } from "./webcamConfig.js";

// Bundled runtime, so the assessment does not depend on a CDN (imported by path because the
// package does not export its wasm folder). The landmark model is still downloaded from
// holisticTrackingConfig.options.baseOptions.modelAssetPath.
const VISION_WASM = { wasmLoaderPath, wasmBinaryPath };

const emptyTracking = {
  bodyDetected: false,
  faceDetected: false,
  leftHandDetected: false,
  rightHandDetected: false,
  fps: 0,
  processing: false,
};

const emptyHolisticLandmarks = {
  pose: [],
  poseWorld: [],
  face: [],
  faceBlendshapes: [],
  leftHand: [],
  leftHandWorld: [],
  rightHand: [],
  rightHandWorld: [],
};

/**
 * Runs the MediaPipe Holistic landmarker on a video element. `error` is a code
 * ("modelLoadFailed" or "processingFailed") that the caller turns into a localized message.
 */
export function useMediaPipePose({ videoRef, canvasRef, active, onMetrics, onState }) {
  const [state, setState] = useState({
    status: "idle",
    error: "",
    landmarks: [],
    holistic: emptyHolisticLandmarks,
    metrics: null,
    tracking: emptyTracking,
  });
  const onMetricsRef = useRef(onMetrics);
  const onStateRef = useRef(onState);

  useEffect(() => {
    onMetricsRef.current = onMetrics;
  }, [onMetrics]);

  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    if (!active) {
      clearPoseOverlay(canvasRef.current);
      setState((current) => ({
        ...current,
        status: "idle",
        error: "",
        tracking: emptyTracking,
      }));
      return undefined;
    }

    const canvas = canvasRef.current;
    let cancelled = false;
    let animationFrame = 0;
    let landmarker = null;
    let processing = false;
    let lastFrameTimestamp = -1;
    let lastFpsTimestamp = performance.now();
    let frameCount = 0;
    let displayedFps = 0;

    function updateFps(now) {
      frameCount += 1;
      const elapsed = now - lastFpsTimestamp;
      if (elapsed >= 500) {
        displayedFps = Math.round((frameCount * 1000) / elapsed);
        frameCount = 0;
        lastFpsTimestamp = now;
      }
      return displayedFps;
    }

    function normalizeResults(results, now) {
      const holistic = {
        pose: firstLandmarkSet(results?.poseLandmarks),
        poseWorld: firstLandmarkSet(results?.poseWorldLandmarks),
        face: firstLandmarkSet(results?.faceLandmarks),
        faceBlendshapes: results?.faceBlendshapes?.[0]?.categories ?? [],
        leftHand: firstLandmarkSet(results?.leftHandLandmarks),
        leftHandWorld: firstLandmarkSet(results?.leftHandWorldLandmarks),
        rightHand: firstLandmarkSet(results?.rightHandLandmarks),
        rightHandWorld: firstLandmarkSet(results?.rightHandWorldLandmarks),
      };
      const tracking = {
        bodyDetected: holistic.pose.length > 0,
        faceDetected: holistic.face.length > 0,
        leftHandDetected: holistic.leftHand.length > 0,
        rightHandDetected: holistic.rightHand.length > 0,
        fps: updateFps(now),
        processing: false,
      };

      return { holistic, tracking };
    }

    function buildReadiness(holistic, tracking, video) {
      const cameraActive = Boolean(active && video?.srcObject && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0);
      const modelActive = Boolean(landmarker);
      const personDetected = tracking.bodyDetected;
      const fullBody = evaluateFullBodyVisibility(holistic.pose);
      const handsDetected = tracking.leftHandDetected || tracking.rightHandDetected;
      const bodyBlockedByHands = handsDetected && !fullBody.visible;
      const ready = cameraActive && modelActive && fullBody.visible;
      return {
        ready,
        cameraActive,
        modelActive,
        personDetected,
        fullBodyVisible: fullBody.visible,
        bodyBlockedByHands,
        missingBodyLandmarks: fullBody.missing,
      };
    }

    function publishState(nextState) {
      setState(nextState);
      onStateRef.current?.({
        ...nextState,
        fps: nextState.tracking?.fps ?? 0,
        processingStatus: nextState.tracking?.processing ? "processing" : nextState.status,
        engineMode: "holistic",
      });
    }

    function processFrame(now) {
      if (cancelled) return;

      const video = videoRef.current;
      const hasFrame = video?.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0;
      if (hasFrame && !processing && landmarker) {
        const timestamp = Math.max(Math.floor(now), lastFrameTimestamp + 1);
        lastFrameTimestamp = timestamp;
        processing = true;

        try {
          const results = landmarker.detectForVideo(video, timestamp);
          const { holistic, tracking } = normalizeResults(results, now);
          const metrics = calculatePostureMetrics({ holistic, tracking });
          const readiness = buildReadiness(holistic, tracking, video);

          drawHolisticOverlay({
            canvas,
            video,
            holistic,
            connections: {
              pose: HolisticLandmarker.POSE_CONNECTIONS,
              hand: HolisticLandmarker.HAND_CONNECTIONS,
              face: HolisticLandmarker.FACE_LANDMARKS_TESSELATION,
              faceContours: HolisticLandmarker.FACE_LANDMARKS_CONTOURS,
            },
          });

          if (metrics) onMetricsRef.current?.(metrics);
          publishState({
            status: tracking.bodyDetected ? "tracking" : "searching",
            error: "",
            landmarks: holistic.pose,
            holistic,
            metrics,
            tracking,
            readiness,
          });
        } catch {
          if (!cancelled) {
            setState((current) => {
              const updated = {
                ...current,
                status: "error",
                error: "processingFailed",
                tracking: { ...current.tracking, processing: false },
              };
              onStateRef.current?.({
                ...updated,
                fps: updated.tracking?.fps ?? 0,
                processingStatus: "error",
                engineMode: "holistic",
              });
              return updated;
            });
          }
        } finally {
          processing = false;
        }
      }

      animationFrame = window.requestAnimationFrame(processFrame);
    }

    async function initializeHolistic() {
      try {
        setState((current) => ({
          ...current,
          status: "loading",
          error: "",
          tracking: { ...emptyTracking, processing: true },
        }));

        if (poseReplayEnabled()) {
          landmarker = createReplayLandmarker();
        } else {
          landmarker = await HolisticLandmarker.createFromOptions(VISION_WASM, holisticTrackingConfig.options);
        }

        if (!cancelled) {
          const readyState = {
            status: "searching",
            error: "",
            landmarks: [],
            holistic: emptyHolisticLandmarks,
            metrics: null,
            tracking: { ...emptyTracking, processing: false },
            readiness: {
              ready: false,
              cameraActive: false,
              modelActive: true,
              personDetected: false,
              fullBodyVisible: false,
              bodyBlockedByHands: false,
              missingBodyLandmarks: ["shoulders", "hips"],
            },
          };
          setState((current) => ({
            ...current,
            status: "searching",
            error: "",
            tracking: { ...emptyTracking, processing: false },
          }));
          onStateRef.current?.({
            ...readyState,
            fps: 0,
            processingStatus: "searching",
            engineMode: "holistic",
          });
          animationFrame = window.requestAnimationFrame(processFrame);
        }
      } catch {
        if (!cancelled) {
          setState((current) => {
            const updated = {
              ...current,
              status: "error",
              error: "modelLoadFailed",
              tracking: { ...emptyTracking, processing: false },
              readiness: {
                ready: false,
                cameraActive: Boolean(active),
                modelActive: false,
                personDetected: false,
                fullBodyVisible: false,
                bodyBlockedByHands: false,
                missingBodyLandmarks: ["model"],
              },
            };
            onStateRef.current?.({
              ...updated,
              fps: 0,
              processingStatus: "error",
              engineMode: "",
            });
            return updated;
          });
        }
      }
    }

    initializeHolistic();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
      clearPoseOverlay(canvas);
      landmarker?.close?.();
    };
  }, [active, canvasRef, videoRef]);

  return state;
}

function firstLandmarkSet(collection) {
  if (!Array.isArray(collection)) return [];
  if (Array.isArray(collection[0])) return collection[0];
  if (collection[0] && typeof collection[0] === "object" && "x" in collection[0] && "y" in collection[0]) return collection;
  return [];
}

function evaluateFullBodyVisibility(poseLandmarks) {
  const required = [
    ["shoulders", [11, 12]],
    ["hips", [23, 24]],
  ];
  const optional = [
    ["knees", [25, 26]],
    ["ankles", [27, 28]],
  ];
  const missing = [];

  if (!Array.isArray(poseLandmarks) || poseLandmarks.length < 25) {
    return { visible: false, missing: [...required, ...optional].map(([name]) => name) };
  }

  required.forEach(([name, indexes]) => {
    if (!indexes.every((index) => isGoodBodyLandmark(poseLandmarks[index]))) {
      missing.push(name);
    }
  });

  optional.forEach(([name, indexes]) => {
    if (poseLandmarks.length >= Math.max(...indexes) + 1 && !indexes.every((index) => isGoodBodyLandmark(poseLandmarks[index]))) {
      missing.push(name);
    }
  });

  return {
    visible: required.every(([name]) => !missing.includes(name)),
    missing,
  };
}

function isGoodBodyLandmark(point) {
  return isUsableBodyLandmark(point, 0.5);
}

function isUsableBodyLandmark(point, minVisibility = 0.35) {
  return Boolean(point && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility == null || point.visibility >= minVisibility));
}
