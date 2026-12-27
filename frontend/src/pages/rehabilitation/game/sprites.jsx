import { PLAY } from "../../../clinical/palette.js";

// The things a patient steers, touches or passes. Each is drawn around 0,0 with a radius in
// pixels, so it stays round on any screen.

/** Moves its content to a point and glides there between two engine ticks. */
export function At({ x, y, children }) {
  return (
    <g className="game-glide" style={{ transform: `translate(${x}px, ${y}px)` }}>
      {children}
    </g>
  );
}

/** Time left or time held, as a ring filling clockwise. */
export function Ring({ r, progress, color, track = "rgba(255,255,255,0.35)", width = 7 }) {
  const length = 2 * Math.PI * r;
  return (
    <g fill="none" strokeWidth={width} transform="rotate(-90)">
      <circle r={r} stroke={track} />
      {progress > 0 ? <circle r={r} stroke={color} strokeLinecap="round" strokeDasharray={`${length * progress} ${length}`} className="game-ring" /> : null}
    </g>
  );
}

const BALLOON = { left: ["#4FB3FF", "#1467D8"], right: ["#FFB155", "#F0641E"] };

export function Balloon({ r, hand, progress }) {
  const [light, dark] = BALLOON[hand];
  const id = `balloon-${hand}`;
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="0.35" cy="0.28" r="0.85">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <path d={`M0 ${r * 1.08} q${r * 0.24} ${r * 0.3} 0 ${r * 0.6} t0 ${r * 0.6}`} fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
      <path d={`M${-r * 0.14} ${r * 1.12} h${r * 0.28} L0 ${r * 0.92} Z`} fill={dark} />
      <path d={`M0 ${r} C${-r * 0.62} ${r * 0.82} ${-r} ${r * 0.3} ${-r} ${-r * 0.12} A${r} ${r * 0.96} 0 0 1 ${r} ${-r * 0.12} C${r} ${r * 0.3} ${r * 0.62} ${r * 0.82} 0 ${r} Z`} fill={`url(#${id})`} />
      <ellipse cx={-r * 0.38} cy={-r * 0.48} rx={r * 0.18} ry={r * 0.3} fill="#FFFFFF" opacity="0.6" transform={`rotate(28 ${-r * 0.38} ${-r * 0.48})`} />
      <Ring r={r * 1.28} progress={progress} color="#FFFFFF" />
    </g>
  );
}

const FRUIT = { any: ["#FF7A6B", "#D92B4B"], left: ["#6CB8FF", "#2461D6"], right: ["#FFBE55", "#F0731E"] };

export function Fruit({ r, hand, progress }) {
  const kind = hand ?? "any";
  const [light, dark] = FRUIT[kind];
  const id = `fruit-${kind}`;
  const body = r * 0.8;
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <circle r={r * 1.1} fill="#FFFFFF" opacity="0.35" className="game-pulse" />
      <path d={`M0 ${-body * 0.72} q${body * 0.05} ${-body * 0.34} ${body * 0.26} ${-body * 0.5}`} fill="none" stroke="#7A4A2E" strokeWidth={body * 0.14} strokeLinecap="round" />
      <path d={`M${body * 0.12} ${-body * 0.86} q${body * 0.5} ${-body * 0.46} ${body * 0.86} ${-body * 0.02} q${-body * 0.5} ${body * 0.3} ${-body * 0.86} ${body * 0.02} Z`} fill="#3DAA5C" />
      <path d={`M0 ${-body * 0.72} C${body * 0.5} ${-body * 1.05} ${body} ${-body * 0.62} ${body} ${-body * 0.02} C${body} ${body * 0.6} ${body * 0.5} ${body} ${body * 0.2} ${body * 0.94} Q0 ${body * 0.86} ${-body * 0.2} ${body * 0.94} C${-body * 0.5} ${body} ${-body} ${body * 0.6} ${-body} ${-body * 0.02} C${-body} ${-body * 0.62} ${-body * 0.5} ${-body * 1.05} 0 ${-body * 0.72} Z`} fill={`url(#${id})`} />
      <ellipse cx={-body * 0.45} cy={-body * 0.3} rx={body * 0.14} ry={body * 0.24} fill="#FFFFFF" opacity="0.55" transform={`rotate(24 ${-body * 0.45} ${-body * 0.3})`} />
      <Ring r={r * 1.2} progress={progress} color="#FFFFFF" />
    </g>
  );
}

/** A hot-air balloon: what the patient steers in Weight shift. */
export function AirBalloon({ r }) {
  return (
    <g>
      <path d={`M${-r * 0.3} ${r * 0.72} L${-r * 0.2} ${r * 1.12} M${r * 0.3} ${r * 0.72} L${r * 0.2} ${r * 1.12}`} stroke="#8A5A3C" strokeWidth="3" />
      <rect x={-r * 0.26} y={r * 1.1} width={r * 0.52} height={r * 0.34} rx={r * 0.08} fill="#A8683C" />
      <path d={`M0 ${-r} A${r} ${r} 0 0 1 ${r} 0 C${r} ${r * 0.45} ${r * 0.4} ${r * 0.62} ${r * 0.32} ${r * 0.82} H${-r * 0.32} C${-r * 0.4} ${r * 0.62} ${-r} ${r * 0.45} ${-r} 0 A${r} ${r} 0 0 1 0 ${-r} Z`} fill="#FF5D5D" />
      <path d={`M0 ${-r} C${r * 0.62} ${-r * 0.7} ${r * 0.62} ${r * 0.4} ${r * 0.18} ${r * 0.82} H${-r * 0.18} C${-r * 0.62} ${r * 0.4} ${-r * 0.62} ${-r * 0.7} 0 ${-r} Z`} fill="#FFD23F" />
      <path d={`M0 ${-r} C${r * 0.24} ${-r * 0.6} ${r * 0.24} ${r * 0.4} ${r * 0.07} ${r * 0.82} H${-r * 0.07} C${-r * 0.24} ${r * 0.4} ${-r * 0.24} ${-r * 0.6} 0 ${-r} Z`} fill="#FF5D5D" />
      <ellipse cx={-r * 0.55} cy={-r * 0.42} rx={r * 0.12} ry={r * 0.24} fill="#FFFFFF" opacity="0.5" transform={`rotate(30 ${-r * 0.55} ${-r * 0.42})`} />
    </g>
  );
}

/** A glossy ball with a halo that says whether it is where it should be. */
export function Ball({ r, good, colors = ["#FF8A8A", "#D91E48"] }) {
  return (
    <g>
      <defs>
        <radialGradient id="game-ball" cx="0.34" cy="0.28" r="0.85">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </radialGradient>
      </defs>
      <circle r={r * 1.55} fill={good ? PLAY.good : PLAY.warn} opacity="0.45" />
      <circle r={r} fill="url(#game-ball)" stroke="#FFFFFF" strokeWidth="3" />
      <ellipse cx={-r * 0.32} cy={-r * 0.36} rx={r * 0.26} ry={r * 0.17} fill="#FFFFFF" opacity="0.75" />
    </g>
  );
}

export function starPath(r, inner = 0.5) {
  return `${Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 ? r * inner : r;
    const angle = (index * Math.PI) / 5 - Math.PI / 2;
    return `${index ? "L" : "M"}${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ")} Z`;
}

export function Star({ r, fill, stroke = "#FFFFFF", opacity = 1 }) {
  return <path d={starPath(r)} fill={fill} stroke={stroke} strokeWidth="3" strokeLinejoin="round" opacity={opacity} />;
}

/** The guide to follow: a bright star with a glow. */
export function Guide({ r }) {
  return (
    <g>
      <circle r={r * 2.1} fill="#FFE27A" opacity="0.28" className="game-pulse" />
      <Star r={r * 1.25} fill="#FFD23F" />
    </g>
  );
}

/** A kayak seen from above: what the patient steers in Obstacle avoidance. */
export function Kayak({ r }) {
  return (
    <g>
      <path d={`M${-r * 0.5} ${r * 1.5} L0 ${r * 3} L${r * 0.5} ${r * 1.5} Z`} fill="#FFFFFF" opacity="0.35" />
      <path d={`M0 ${-r * 1.9} C${r * 0.9} ${-r * 0.9} ${r * 0.9} ${r * 0.9} 0 ${r * 1.8} C${-r * 0.9} ${r * 0.9} ${-r * 0.9} ${-r * 0.9} 0 ${-r * 1.9} Z`} fill="#FF7A2F" stroke="#FFFFFF" strokeWidth="3" />
      <ellipse rx={r * 0.38} ry={r * 0.68} fill="#A33A12" />
      <path d={`M${-r * 1.7} ${r * 0.42} L${r * 1.7} ${-r * 0.42}`} stroke="#FFF1C9" strokeWidth={r * 0.13} strokeLinecap="round" />
      <ellipse cx={-r * 1.7} cy={r * 0.42} rx={r * 0.32} ry={r * 0.17} fill="#FFD23F" transform={`rotate(-14 ${-r * 1.7} ${r * 0.42})`} />
      <ellipse cx={r * 1.7} cy={-r * 0.42} rx={r * 0.32} ry={r * 0.17} fill="#FFD23F" transform={`rotate(-14 ${r * 1.7} ${-r * 0.42})`} />
      <circle r={r * 0.36} fill="#3B2A2F" />
    </g>
  );
}

/** A log boom from the bank to the edge of the gap. */
export function Log({ x, y, width, height, state }) {
  if (width <= 0) return null;
  const fill = { falling: "#A8683C", passed: PLAY.good, hit: PLAY.miss, skipped: PLAY.neutral }[state];
  const lines = Math.max(1, Math.floor(width / 90));
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect y={height * 0.2} width={width} height={height} rx={height / 2} fill="#063B66" opacity="0.28" />
      <rect width={width} height={height} rx={height / 2} fill={fill} />
      <rect x={height * 0.3} y={height * 0.16} width={Math.max(0, width - height * 0.6)} height={height * 0.18} rx={height * 0.09} fill="#FFFFFF" opacity="0.32" />
      {Array.from({ length: lines }, (_, index) => (
        <rect key={index} x={((index + 0.5) * width) / lines - 9} width="18" height={height} fill="#FFD23F" />
      ))}
    </g>
  );
}

const SPARKS = Array.from({ length: 14 }, (_, index) => ({
  angle: (index / 14) * Math.PI * 2 + (index % 2) * 0.2,
  distance: 70 + (index % 3) * 26,
  color: ["#FFD23F", "#FFFFFF", "#FF6B6B", "#2EC4B6", "#5AA9FF"][index % 5],
}));

/** A burst of confetti and a +1 where something was done. */
export function Burst({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`} className="game-burst">
      <circle r="30" fill="none" stroke="#FFFFFF" strokeWidth="8" className="game-burst-ring" />
      {SPARKS.map((spark, index) => (
        <rect
          key={index}
          x="-6"
          y="-6"
          width="12"
          height="12"
          rx={index % 2 ? 6 : 3}
          fill={spark.color}
          className="game-spark"
          style={{ "--dx": `${Math.cos(spark.angle) * spark.distance}px`, "--dy": `${Math.sin(spark.angle) * spark.distance}px` }}
        />
      ))}
      <text textAnchor="middle" y="14" fontSize="46" fontWeight="700" fill="#FFFFFF" stroke="#10243A" strokeWidth="7" paintOrder="stroke" className="game-plus">
        +1
      </text>
    </g>
  );
}
