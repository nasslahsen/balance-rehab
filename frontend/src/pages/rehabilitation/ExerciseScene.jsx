import { useEffect, useRef, useState } from "react";

import { PLAY } from "../../clinical/palette.js";
import { AirBalloon, At, Ball, Balloon, Burst, Fruit, Guide, Kayak, Log, Ring, Star } from "./game/sprites.jsx";

// Draws an exercise frame over the illustrated world or the camera image. The engine works in a
// field of -1..1 on both axes (+y up) stretched over the stage; `stage` turns that into pixels.
// Sprites are round and never larger than the area that counts as reaching them.

// Player line of the obstacle game, and where walls enter.
const PLAYER_Y = -0.72;
const WALL_TOP = 1.05;
const WALL_THICKNESS = 0.07;
const BURST_MS = 900;

function createStage(width, height) {
  return {
    width,
    height,
    x: (value) => ((value + 1) / 2) * width,
    y: (value) => ((1 - value) / 2) * height,
    r: (value) => (value / 2) * Math.min(width, height),
  };
}

function You({ label, y }) {
  return (
    <text y={y} textAnchor="middle" fontSize="17" fontWeight="700" fill="#FFFFFF" stroke="#10243A" strokeOpacity="0.75" strokeWidth="5" paintOrder="stroke">
      {label}
    </text>
  );
}

function ZoneScene({ view, stage }) {
  const rx = (view.radius / 2) * stage.width;
  const ry = (view.radius / 2) * stage.height;
  const tone = view.inside ? PLAY.good : PLAY.target;
  return (
    <>
      <At x={stage.x(view.centre.x)} y={stage.y(view.centre.y)}>
        <ellipse rx={rx} ry={ry} fill={tone} fillOpacity="0.16" stroke="#FFFFFF" strokeWidth="10" strokeOpacity="0.55" />
        <ellipse rx={rx} ry={ry} fill="none" stroke={tone} strokeWidth="6" strokeDasharray={view.inside ? undefined : "16 12"} />
        {view.holdProgress ? <Ring r={Math.min(rx, ry) * 0.86} progress={view.holdProgress} color={PLAY.good} width={10} /> : null}
      </At>
      {view.marker ? (
        <At x={stage.x(view.marker.x)} y={stage.y(view.marker.y)}>
          <Ball r={15} good={view.inside} colors={["#FFFFFF", "#FFD23F"]} />
        </At>
      ) : null}
    </>
  );
}

function ShiftScene({ view, stage, copy }) {
  const target = view.targets[0];
  const radius = stage.r(target.radius);
  const marker = view.markers[0];
  return (
    <>
      <At key={target.id} x={stage.x(target.point.x)} y={stage.y(target.point.y)}>
        <circle r={radius} fill="#FFFFFF" opacity={target.centre ? 0.3 : 0.45} className="game-pulse" />
        <circle r={radius} fill="none" stroke={target.centre ? "#FFFFFF" : PLAY.target} strokeWidth="7" strokeDasharray={target.centre ? "14 12" : undefined} />
        {target.centre ? null : <Star r={radius * 0.42} fill={PLAY.target} />}
        <Ring r={radius * 1.18} progress={target.progress} color={PLAY.good} track="transparent" width={11} />
      </At>
      {marker ? (
        <At x={stage.x(marker.point.x)} y={stage.y(marker.point.y)}>
          <AirBalloon r={stage.r(0.11)} />
          <You label={copy.training.you} y={stage.r(0.11) * 1.45 + 24} />
        </At>
      ) : null}
    </>
  );
}

function HandScene({ view, stage, exerciseId }) {
  const Target = exerciseId === "balloon_pop" ? Balloon : Fruit;
  return view.targets.map((target) => (
    <At key={target.id} x={stage.x(target.point.x)} y={stage.y(target.point.y)}>
      <g className="game-pop-in">
        <Target r={stage.r(target.radius)} hand={target.hand} progress={target.progress} />
      </g>
    </At>
  ));
}

const COURSE_LOOKS = {
  path_following: { edge: "rgba(255,255,255,0.28)", path: "rgba(140,130,255,0.42)", line: "#FFFFFF", gate: "#8E86FF" },
  balance_maze: { edge: "#0E5E43", path: "#F6E3B4", line: "#D3A95E", gate: "#F59E2E" },
};

function CourseScene({ view, stage, exerciseId, copy }) {
  const look = COURSE_LOOKS[exerciseId] ?? COURSE_LOOKS.path_following;
  const path = view.outline.map((point, index) => `${index ? "L" : "M"}${stage.x(point.x).toFixed(1)} ${stage.y(point.y).toFixed(1)}`).join(" ") + (view.closed ? " Z" : "");
  // The corridor is as wide as the distance that still counts, measured on the shorter side.
  const width = stage.r(view.corridor) * 2;
  const gateColor = { pending: look.gate, passed: PLAY.good, missed: PLAY.miss, skipped: PLAY.neutral };
  const marker = view.markers[0];
  const good = marker && Math.hypot(marker.point.x - view.guide.x, marker.point.y - view.guide.y) <= view.corridor;
  return (
    <>
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={path} stroke={look.edge} strokeWidth={width + 16} />
        <path d={path} stroke={look.path} strokeWidth={width} />
        <path d={path} stroke={look.line} strokeWidth="4" strokeDasharray="2 18" opacity="0.9" />
      </g>
      {view.gates.map((gate) => (
        <g key={gate.id} transform={`translate(${stage.x(gate.point.x)} ${stage.y(gate.point.y)})`}>
          <circle r={width * 0.36} fill={gateColor[gate.state]} opacity="0.35" />
          <Star r={width * 0.25} fill={gateColor[gate.state]} />
        </g>
      ))}
      <At x={stage.x(view.guide.x)} y={stage.y(view.guide.y)}>
        <Guide r={Math.max(15, width * 0.17)} />
      </At>
      {marker ? (
        <At x={stage.x(marker.point.x)} y={stage.y(marker.point.y)}>
          <Ball r={Math.max(15, width * 0.17)} good={good} />
          <You label={copy.training.you} y={Math.max(15, width * 0.17) * 1.55 + 20} />
        </At>
      ) : null}
    </>
  );
}

// The squat gauge: 0 at the top line (standing), the depth line drawn at the target depth.
const GAUGE = { x: 0.6, top: 0.62, bottom: -0.55, max: 0.5 };

function SquatScene({ view, stage }) {
  const top = stage.y(GAUGE.top);
  const height = stage.y(GAUGE.bottom) - top;
  const width = Math.max(44, stage.r(0.15));
  // The star beside the gauge stays on screen on phones.
  const x = Math.min(stage.x(GAUGE.x), stage.width - width / 2 - 76);
  const y = (depth) => (Math.min(depth, GAUGE.max) / GAUGE.max) * height;
  const reached = view.depth != null && view.depth >= view.targetDepth;
  const cue = { down: PLAY.target, hold: PLAY.good, up: "#FFFFFF" }[view.phase];
  const tempo = Math.max(42, stage.r(0.13));
  return (
    <>
      <g transform={`translate(${x} ${top})`}>
        <rect x={-width / 2 - 8} y="-8" width={width + 16} height={height + 16} rx={width / 2 + 8} fill="#FFFFFF" opacity="0.92" />
        <rect x={-width / 2} width={width} height={height} rx={width / 2} fill="#F3D9C4" />
        <rect x={-width / 2} width={width} height={Math.max(width, y(view.depth ?? 0) + width / 2)} rx={width / 2} fill={reached ? PLAY.good : "#1FB5A6"} className="game-fill" />
        <line x1={-width / 2 - 26} x2={width / 2 + 26} y1={y(view.targetDepth)} y2={y(view.targetDepth)} stroke="#10243A" strokeWidth="6" strokeLinecap="round" />
        <g transform={`translate(${width / 2 + 46} ${y(view.targetDepth)})`}>
          <Star r="19" fill={reached ? PLAY.good : PLAY.target} />
        </g>
        {view.depth != null ? (
          <At x={0} y={y(view.depth)}>
            <circle r={width / 2 - 6} fill="#FFFFFF" stroke="#10243A" strokeWidth="4" />
          </At>
        ) : null}
      </g>
      {/* Tempo: a ring that empties over each repetition, with an arrow for the phase. */}
      <g transform={`translate(${stage.x(-0.6)} ${stage.y(0.1)})`}>
        <circle r={tempo} fill="#10243A" opacity="0.55" />
        <Ring r={tempo} progress={1 - view.cycleProgress} color={cue} width={10} />
        {view.phase === "hold" ? (
          <path d={`M${-tempo * 0.18} ${-tempo * 0.28} V${tempo * 0.28} M${tempo * 0.18} ${-tempo * 0.28} V${tempo * 0.28}`} stroke={cue} strokeWidth="10" strokeLinecap="round" />
        ) : (
          <path d={`M0 ${-tempo * 0.38} V${tempo * 0.38} M${-tempo * 0.3} ${tempo * 0.1} L0 ${tempo * 0.4} L${tempo * 0.3} ${tempo * 0.1}`} transform={view.phase === "up" ? "rotate(180)" : undefined} fill="none" stroke={cue} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </g>
    </>
  );
}

/** Walls move every animation frame, from the run clock, not only on each 100 ms tick. */
function ObstacleScene({ view, stage, clockRef, copy }) {
  const [now, setNow] = useState(0);
  const frameRef = useRef(0);
  useEffect(() => {
    const loop = () => {
      const clock = clockRef.current;
      setNow(clock.running ? clock.elapsed + (performance.now() - clock.tickAt) / 1000 : clock.elapsed);
      frameRef.current = requestAnimationFrame(loop);
    };
    frameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameRef.current);
  }, [clockRef]);

  const wallY = (wall) => WALL_TOP - ((now - wall.spawnedAt) / wall.fall) * (WALL_TOP - PLAYER_Y);
  const thickness = (WALL_THICKNESS / 2) * stage.height;
  const radius = Math.min(stage.x(view.avatarRadius) - stage.x(0), stage.r(0.09));
  return (
    <>
      {view.walls.map((wall) => {
        const y = stage.y(wallY(wall)) - thickness / 2;
        const left = stage.x(wall.gapCentre - wall.gapWidth / 2);
        const right = stage.x(wall.gapCentre + wall.gapWidth / 2);
        return (
          <g key={wall.id}>
            {wall.state === "falling" ? <rect x={left} y={y - 6} width={right - left} height={thickness + 12} rx="14" fill="#FFFFFF" opacity="0.22" /> : null}
            <Log x={-20} y={y} width={left + 20} height={thickness} state={wall.state} />
            <Log x={right} y={y} width={stage.width - right + 20} height={thickness} state={wall.state} />
          </g>
        );
      })}
      {view.avatarX != null ? (
        <At x={stage.x(view.avatarX)} y={stage.y(PLAYER_Y)}>
          <Kayak r={radius} />
          <You label={copy.training.you} y={-radius * 1.9 - 12} />
        </At>
      ) : null}
    </>
  );
}

const SCENES = { zone: ZoneScene, targets: HandScene, course: CourseScene, squat: SquatScene, obstacle: ObstacleScene };

function sceneFor(view, exerciseId) {
  return exerciseId === "weight_shift_trainer" ? ShiftScene : SCENES[view.kind];
}

/** Where the last success happened: the target that has just gone, or what the patient steers. */
function successPoint(previous, view) {
  if (view.kind === "course") {
    const passed = view.gates.filter((gate) => gate.state === "passed").at(-1);
    return passed?.point ?? view.guide;
  }
  if (view.kind === "obstacle") return { x: view.avatarX ?? 0, y: PLAYER_Y + 0.2 };
  if (view.kind === "targets") {
    const left = new Set(view.targets.map((target) => target.id));
    return previous?.targets?.find((target) => !left.has(target.id))?.point ?? { x: 0, y: 0.2 };
  }
  return { x: 0, y: 0.3 };
}

function useBursts(view, hits) {
  const [bursts, setBursts] = useState([]);
  const last = useRef({ hits: 0, view: null });
  useEffect(() => {
    const previous = last.current;
    last.current = { hits, view };
    if (hits <= previous.hits) return;
    const burst = { id: `${hits}-${performance.now()}`, point: successPoint(previous.view, view), until: performance.now() + BURST_MS };
    setBursts((current) => [...current.filter((item) => item.until > performance.now()), burst]);
  }, [hits, view]);
  return bursts;
}

export function ExerciseScene({ view, exerciseId, copy, hits = 0, clockRef }) {
  const Scene = sceneFor(view, exerciseId);
  const svgRef = useRef(null);
  const [stage, setStage] = useState(() => createStage(1280, 720));
  const bursts = useBursts(view, hits);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setStage(createStage(width, height));
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  return (
    <svg ref={svgRef} className="absolute inset-0 h-full w-full" viewBox={`0 0 ${stage.width} ${stage.height}`} aria-hidden="true">
      {Scene ? <Scene view={view} stage={stage} exerciseId={exerciseId} copy={copy} clockRef={clockRef} /> : null}
      {bursts.map((burst) => (
        <Burst key={burst.id} x={stage.x(burst.point.x)} y={stage.y(burst.point.y)} />
      ))}
    </svg>
  );
}
