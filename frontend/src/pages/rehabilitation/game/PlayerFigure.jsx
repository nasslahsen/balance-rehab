import { useEffect, useRef } from "react";

import { drawFigure, figureJoints, restPosture } from "./character.js";

// Pose results arrive about ten times a second; the figure glides between them.
const SMOOTHING_MS = 70;
const DRAWN = [11, 12, 15, 16, 19, 20, 23, 24, 27, 28];

function glide(current, target, factor) {
  if (!current) return target.map((point) => (point ? { ...point } : point));
  for (const index of DRAWN) {
    const to = target[index];
    if (!to) continue;
    const from = current[index] ?? to;
    current[index] = { x: from.x + (to.x - from.x) * factor, y: from.y + (to.y - from.y) * factor, visibility: to.visibility };
  }
  return current;
}

/**
 * The illustrated patient, redrawn every animation frame from the latest landmarks in `poseRef`.
 * `still` draws one picture and redraws it only when its size changes.
 */
export function PlayerFigure({ poseRef, look, exactHands = true, still = false, className = "" }) {
  const canvasRef = useRef(null);
  const lookRef = useRef(look);
  useEffect(() => {
    lookRef.current = look;
  }, [look]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    let frame = 0;
    let last = performance.now();
    let pose = null;
    let rest = null;
    const draw = (now) => {
      if (!still) frame = requestAnimationFrame(draw);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const { landmarks, videoAspect } = poseRef.current ?? {};
      if (!landmarks?.length) return;
      pose = glide(pose, landmarks, 1 - Math.exp(-(now - last) / SMOOTHING_MS));
      last = now;
      rest ??= restPosture(landmarks);
      const joints = figureJoints(pose, rest, { width, height, videoAspect, exactHands });
      if (joints) drawFigure(context, joints, lookRef.current);
    };
    frame = requestAnimationFrame(draw);
    if (still && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => draw(performance.now()));
      observer.observe(canvas);
      return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      };
    }
    return () => cancelAnimationFrame(frame);
  }, [exactHands, poseRef, still]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
