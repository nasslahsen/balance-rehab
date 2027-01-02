import { useEffect, useRef } from "react";

const MAX_RATIO = 2;
const MIN_RATIO = 0.6;
// A picture that takes longer than this, on average, is drawn with fewer pixels.
const SLOW_FRAME_MS = 26;
const FRAMES_PER_CHECK = 45;
// After a pause of the browser, the movement goes on from where it was.
const LONGEST_STEP = 0.1;

let supported = null;

/** Whether this browser can draw the 3D games at all. */
export function canDraw3D() {
  if (supported === null) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      supported = Boolean(context);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}

/**
 * The canvas of one exercise. It reads the latest pose from `poseRef` and the run clock from
 * `clockRef` on every picture, so React only renders it when the engine's `view` changes.
 * `portrait` shows the player alone. `onUnavailable` is called when 3D cannot be shown.
 */
export function GameView({ exerciseId, poseRef, clockRef, view = null, hits = 0, portrait = false, onUnavailable, className = "" }) {
  const canvasRef = useRef(null);
  const latest = useRef({ view, hits, onUnavailable });

  useEffect(() => {
    latest.current = { view, hits, onUnavailable };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    let stage = null;
    let frame = 0;
    let stopped = false;
    let observer = null;
    const fail = () => {
      if (!stopped) latest.current.onUnavailable?.();
    };
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      fail();
    };

    const start = async () => {
      if (!canDraw3D()) return fail();
      const { GameStage } = await import("./GameStage.js");
      if (stopped) return undefined;
      stage = new GameStage(canvas, { exerciseId, portrait });
      canvas.addEventListener("webglcontextlost", lost);
      let ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      const fit = () => stage.resize(canvas.clientWidth, canvas.clientHeight, ratio);
      observer = new ResizeObserver(fit);
      observer.observe(canvas);
      fit();

      let last = performance.now();
      let time = 0;
      let counted = 0;
      let spent = 0;
      const draw = () => {
        frame = requestAnimationFrame(draw);
        const now = performance.now();
        const passed = now - last;
        last = now;
        const dt = Math.min(LONGEST_STEP, Math.max(0.001, passed / 1000));
        time += dt;
        const clock = clockRef?.current;
        const elapsed = clock ? clock.elapsed + (clock.running ? (now - clock.tickAt) / 1000 : 0) : 0;
        const pose = poseRef.current;
        stage.draw({ landmarks: pose?.landmarks, aspect: pose?.videoAspect, view: latest.current.view, hits: latest.current.hits, elapsed, time, dt });
        // The first pictures build the shaders and say nothing about the speed.
        if (time < 1 || passed > 500) return;
        counted += 1;
        spent += passed;
        if (counted < FRAMES_PER_CHECK) return;
        if (spent / counted > SLOW_FRAME_MS && ratio > MIN_RATIO) {
          ratio = Math.max(MIN_RATIO, ratio * 0.75);
          fit();
        }
        counted = 0;
        spent = 0;
      };
      draw();
      return undefined;
    };
    start().catch((error) => {
      console.error("The 3D game could not start", error);
      fail();
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      stage?.dispose();
    };
  }, [clockRef, exerciseId, portrait, poseRef]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
