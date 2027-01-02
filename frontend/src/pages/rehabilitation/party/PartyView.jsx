import { useEffect, useRef, useState } from "react";

import island from "../../../assets/party/island.webp";
import { canDraw3D } from "../game3d/GameView.jsx";

const MAX_RATIO = 2;
const MIN_RATIO = 0.6;
const SLOW_FRAME_MS = 26;
const FRAMES_PER_CHECK = 45;

/**
 * The island and the stage of the party. `phase` names the scene and `sceneKey` changes when it
 * starts again. A hidden view keeps its world but draws nothing. Where 3D cannot be drawn, a still
 * of the island stands in, and the panels above it tell the story.
 */
export function PartyView({ party, phase, sceneKey, hidden }) {
  const canvasRef = useRef(null);
  const latest = useRef({ party, phase, hidden });
  const sceneRef = useRef({ key: null, since: 0 });
  const [games] = useState(party.games);
  const [flat, setFlat] = useState(() => !canDraw3D());

  useEffect(() => {
    latest.current = { party, phase, hidden };
    if (sceneRef.current.key !== sceneKey) sceneRef.current = { key: sceneKey, since: 0 };
  });

  useEffect(() => {
    if (flat) return undefined;
    const canvas = canvasRef.current;
    let stage = null;
    let frame = 0;
    let stopped = false;
    let observer = null;
    const lost = (event) => {
      event.preventDefault();
      setFlat(true);
    };
    const start = async () => {
      // The letters of the board are drawn with the font of the games.
      const [{ PartyStage }] = await Promise.all([import("./PartyStage.js"), document.fonts?.load('900 40px "Nunito Variable"')]);
      if (stopped) return;
      stage = new PartyStage(canvas, { games });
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
        if (latest.current.hidden) return;
        const dt = Math.min(0.1, Math.max(0.001, passed / 1000));
        time += dt;
        sceneRef.current.since += passed / 1000;
        stage.draw({ party: latest.current.party, phase: latest.current.phase, since: sceneRef.current.since, time, dt });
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
    };
    start().catch((error) => {
      console.error("The party could not be drawn", error);
      if (!stopped) setFlat(true);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      stage?.dispose();
    };
  }, [flat, games]);

  if (flat) return <img src={island} alt="" className={`absolute inset-0 h-full w-full object-cover ${hidden ? "invisible" : ""}`} />;
  return <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full ${hidden ? "invisible" : ""}`} aria-hidden="true" />;
}
