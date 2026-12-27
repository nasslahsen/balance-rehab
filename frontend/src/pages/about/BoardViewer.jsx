import { useEffect, useLayoutEffect, useRef, useState } from "react";

import boardModel from "../../assets/board/balance-board.glb?url";

// Exploded positions of the labelled parts, in metres in the model's frame (hardware/cad/web_model.py).
const LABELS = [
  ["front", "0 0.232 -0.2475"],
  ["rear", "0 0.232 0.2475"],
  ["left", "-0.2475 0.232 0"],
  ["right", "0.2475 0.232 0"],
  ["esp32", "0.1729 0.237 -0.1729"],
];
const EXPLODED_TARGET = "0m 0.14m 0m";
const EXPLODED_ZOOM = 1.75;
const VIEW_PHI = "68deg";  // a three-quarter view from above when the layout changes
const SETTLE_MS = 1200;

/**
 * The balance board in 3D (model-viewer, bundled with the app): drag to turn it in any direction,
 * scroll or pinch to zoom. It turns slowly on its own until the visitor takes over.
 */
export function BoardViewer({ copy, className = "" }) {
  const viewer = useRef(null);
  const baseRadius = useRef(null);
  const [ready, setReady] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [view, setView] = useState("assembled");
  const [labelsShown, setLabelsShown] = useState(false);
  // Closer on wide cards; a phone's narrow card needs the whole plate in view.
  const [startRadius] = useState(() => (window.matchMedia?.("(min-width: 640px)").matches ? "82%" : "118%"));

  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer").then(() => !cancelled && setReady(true)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Listeners go on as the element is committed, so no early camera event slips past.
  useLayoutEffect(() => {
    const element = viewer.current;
    if (!ready || !element) return undefined;
    const onLoad = () => {
      baseRadius.current = element.getCameraOrbit?.().radius ?? null;
    };
    // The slow turn stops for good once the visitor moves the board.
    const onCameraChange = (event) => {
      if (event.detail?.source === "user-interaction") setAutoRotate(false);
    };
    element.addEventListener("load", onLoad);
    element.addEventListener("camera-change", onCameraChange);
    return () => {
      element.removeEventListener("load", onLoad);
      element.removeEventListener("camera-change", onCameraChange);
    };
  }, [ready]);

  const toggle = useRef(0);
  const show = async (next) => {
    if (next === view) return;
    setView(next);
    setLabelsShown(false);
    const element = viewer.current;
    if (!element?.play) return;
    const press = ++toggle.current;
    const orbit = element.getCameraOrbit();
    const radius = (baseRadius.current ?? orbit.radius) * (next === "exploded" ? EXPLODED_ZOOM : 1);
    element.cameraOrbit = `${orbit.theta}rad ${VIEW_PHI} ${radius}m`;
    element.cameraTarget = next === "exploded" ? EXPLODED_TARGET : "auto auto auto";
    // Changing animationName makes model-viewer restart the clip on its own, looping. Let that
    // settle, then play the clip once from the start: it holds its last frame when it ends.
    element.animationName = next === "exploded" ? "explode" : "assemble";
    await element.updateComplete;
    if (press !== toggle.current) return;
    element.play({ repetitions: 1 });
    element.currentTime = 0;
    if (next === "exploded") window.setTimeout(() => press === toggle.current && setLabelsShown(true), SETTLE_MS);
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-surface-muted ${className}`}>
      {ready ? (
        <model-viewer
          ref={viewer}
          src={boardModel}
          alt={copy.alt}
          camera-controls=""
          touch-action="pan-y"
          interaction-prompt="none"
          auto-rotate={autoRotate ? "" : undefined}
          auto-rotate-delay="0"
          rotation-per-second="10deg"
          camera-orbit={`35deg 68deg ${startRadius}`}
          min-camera-orbit="auto 0deg auto"
          max-camera-orbit="auto 180deg 300%"
          field-of-view="28deg"
          shadow-intensity="0.75"
          shadow-softness="0.9"
          exposure="1.05"
          tone-mapping="neutral"
          style={{ width: "100%", height: "100%", backgroundColor: "transparent", "--progress-bar-color": "transparent" }}
        >
          {LABELS.map(([part, position]) => (
            <span
              key={part}
              slot={`hotspot-${part}`}
              data-position={position}
              data-normal="0 1 0"
              className={`pointer-events-none whitespace-nowrap rounded-full border border-line bg-surface/95 px-2 py-0.5 text-[11px] font-medium leading-4 text-ink-2 shadow-sm transition-opacity duration-300 ${
                labelsShown ? "opacity-100" : "opacity-0"
              }`}
            >
              {copy.labels[part]}
            </span>
          ))}
        </model-viewer>
      ) : null}

      <div role="group" aria-label={copy.viewLabel} className="absolute right-3 top-3 inline-flex overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
        {["assembled", "exploded"].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => show(option)}
            className={`h-11 border-l border-line px-3 text-sm font-medium transition-colors first:border-l-0 sm:h-8 ${
              view === option ? "bg-accent-subtle text-accent-ink" : "bg-surface text-ink-2 hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {copy[option]}
          </button>
        ))}
      </div>
      <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs text-ink-3">{copy.hint}</p>
    </div>
  );
}
