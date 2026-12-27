import { memo } from "react";

// One illustrated place per exercise, drawn behind the figure and the targets. Every world fills a
// 1600 x 1000 picture cropped to the screen from the bottom centre, so the ground stays in view.
// Illustration colours live here; interface colours live in clinical/palette.js.

function Sky({ id, stops }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill={`url(#${id})`} />
    </>
  );
}

function Cloud({ x, y, scale = 1, opacity = 0.9, slow = false }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#FFFFFF" opacity={opacity}>
      <g className={slow ? "world-drift-slow" : "world-drift"}>
        <rect x="-120" y="-10" width="240" height="56" rx="28" />
        <circle cx="-46" cy="-14" r="46" />
        <circle cx="28" cy="-30" r="62" />
        <circle cx="82" cy="2" r="36" />
      </g>
    </g>
  );
}

function Tree({ x, y, scale = 1, leaf, shade, trunk = "#8A5A3C" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-14 0 L-9 -150 H9 L14 0 Z" fill={trunk} />
      <circle cx="0" cy="-215" r="92" fill={shade} />
      <circle cx="-58" cy="-172" r="62" fill={shade} />
      <circle cx="62" cy="-172" r="60" fill={leaf} />
      <circle cx="-14" cy="-232" r="76" fill={leaf} />
      <circle cx="-34" cy="-256" r="30" fill="#FFFFFF" opacity="0.14" />
    </g>
  );
}

const STARS = Array.from({ length: 90 }, (_, index) => {
  const a = Math.sin(index * 12.9898) * 43758.5453;
  const b = Math.sin(index * 78.233) * 12543.123;
  return { x: (a - Math.floor(a)) * 1600, y: (b - Math.floor(b)) * 760, r: 1.2 + (index % 5) * 0.55 };
});

function DawnLake() {
  return (
    <>
      <Sky id="w-dawn" stops={[[0, "#6C7BEA"], [0.35, "#C59BE8"], [0.6, "#FFB3A7"], [0.75, "#FFDDB0"]]} />
      <circle cx="800" cy="430" r="300" fill="#FFF3D6" opacity="0.28" />
      <circle cx="800" cy="430" r="190" fill="#FFF6E0" opacity="0.75" />
      <Cloud x={330} y={210} scale={0.9} opacity={0.5} slow />
      <Cloud x={1290} y={280} scale={1.1} opacity={0.45} slow />
      <path d="M0 640 L190 430 L340 560 L520 380 L720 620 L900 520 L1090 400 L1270 560 L1430 440 L1600 600 V720 H0 Z" fill="#9A7BC8" opacity="0.7" />
      <path d="M0 690 L230 540 L420 660 L640 560 L860 690 L1080 570 L1300 680 L1470 560 L1600 660 V740 H0 Z" fill="#6D5BB0" />
      <rect y="715" width="1600" height="285" fill="#8C86DB" />
      <rect y="715" width="1600" height="285" fill="#FFCDB2" opacity="0.32" />
      <g className="world-ripple" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.5">
        <path d="M640 760 H960 M560 800 H700 M890 806 H1080 M180 770 H330 M1240 782 H1420 M260 880 H470 M1120 896 H1390" />
      </g>
      <g fill="#3F8F7A">
        <ellipse cx="190" cy="930" rx="120" ry="24" />
        <ellipse cx="1420" cy="950" rx="140" ry="26" />
        <ellipse cx="1280" cy="870" rx="70" ry="15" fill="#57A98F" />
        <ellipse cx="360" cy="850" rx="66" ry="14" fill="#57A98F" />
      </g>
      <path d="M190 915 q-34 -34 0 -62 q34 28 0 62 M190 915 q-60 -8 -58 -44 q46 2 58 44 M190 915 q60 -8 58 -44 q-46 2 -58 44" fill="#FF9FB8" />
      <path d="M1420 934 q-34 -34 0 -62 q34 28 0 62 M1420 934 q-60 -8 -58 -44 q46 2 58 44 M1420 934 q60 -8 58 -44 q-46 2 -58 44" fill="#FFC2D0" />
    </>
  );
}

function OpenSky() {
  return (
    <>
      <Sky id="w-open" stops={[[0, "#0F9DBF"], [0.45, "#5FD0D3"], [0.8, "#D9F6DE"], [1, "#FFF0C2"]]} />
      <circle cx="1330" cy="190" r="170" fill="#FFF7D6" opacity="0.35" />
      <circle cx="1330" cy="190" r="92" fill="#FFE27A" />
      <Cloud x={260} y={250} scale={1.3} />
      <Cloud x={1180} y={420} scale={0.9} opacity={0.8} slow />
      <Cloud x={620} y={140} scale={0.7} opacity={0.7} slow />
      <Cloud x={130} y={620} scale={1.05} opacity={0.75} slow />
      <Cloud x={1490} y={650} scale={1.2} opacity={0.85} />
      <path d="M0 860 Q260 730 520 830 T1040 810 T1600 830 V1000 H0 Z" fill="#6CC9A1" />
      <path d="M0 920 Q320 800 700 900 T1600 880 V1000 H0 Z" fill="#2FA98A" />
      <g fill="#1F8C77">
        <path d="M180 900 l34 -90 l34 90 Z M240 910 l26 -70 l26 70 Z M1320 905 l36 -100 l36 100 Z M1390 905 l26 -70 l26 70 Z" />
      </g>
    </>
  );
}

function StarryNight() {
  return (
    <>
      <Sky id="w-night" stops={[[0, "#0E1446"], [0.45, "#2B2A80"], [0.75, "#7A3F9D"], [1, "#F07C8A"]]} />
      <g fill="#FFFFFF">
        {STARS.map((star, index) => (
          <circle key={index} cx={star.x} cy={star.y} r={star.r} opacity={0.35 + (index % 4) * 0.18} className={index % 6 === 0 ? "world-twinkle" : undefined} />
        ))}
      </g>
      <circle cx="1310" cy="200" r="150" fill="#FFF1C9" opacity="0.12" />
      <circle cx="1310" cy="200" r="86" fill="#FFF1C9" />
      <circle cx="1342" cy="180" r="74" fill="#252873" />
      <path d="M0 850 L200 700 L380 810 L600 660 L820 820 L1030 700 L1240 830 L1430 690 L1600 800 V1000 H0 Z" fill="#3B2472" />
      <path d="M0 920 Q300 800 640 900 T1240 890 T1600 900 V1000 H0 Z" fill="#1E1650" />
      <g fill="#160F40">
        <path d="M120 930 l40 -130 l40 130 Z M190 935 l30 -96 l30 96 Z M1360 930 l44 -140 l44 140 Z M1450 940 l30 -100 l30 100 Z M60 940 l28 -90 l28 90 Z" />
      </g>
    </>
  );
}

function HedgeGarden() {
  return (
    <>
      <defs>
        <pattern id="w-hedge" width="120" height="104" patternUnits="userSpaceOnUse">
          <rect width="120" height="104" fill="#1E8A5F" />
          <circle cx="30" cy="26" r="30" fill="#249A6A" />
          <circle cx="90" cy="26" r="30" fill="#1B8058" />
          <circle cx="0" cy="78" r="30" fill="#2AA572" />
          <circle cx="60" cy="78" r="30" fill="#23966A" />
          <circle cx="120" cy="78" r="30" fill="#2AA572" />
          <circle cx="22" cy="18" r="9" fill="#5CCB93" opacity="0.5" />
          <circle cx="66" cy="70" r="8" fill="#5CCB93" opacity="0.45" />
        </pattern>
        <radialGradient id="w-hedge-light" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0" stopColor="#FFF6B8" stopOpacity="0.28" />
          <stop offset="1" stopColor="#063B3A" stopOpacity="0.42" />
        </radialGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#w-hedge)" />
      {[[140, 160, "#FF8FA3"], [330, 860, "#FFD166"], [1460, 210, "#FFD166"], [1240, 880, "#FF8FA3"], [1510, 620, "#FFFFFF"], [90, 560, "#FFFFFF"], [560, 90, "#FF8FA3"], [1040, 70, "#FFFFFF"]].map(([x, y, color]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} fill={color}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <circle key={angle} cx={Math.cos((angle * Math.PI) / 180) * 15} cy={Math.sin((angle * Math.PI) / 180) * 15} r="12" />
          ))}
          <circle r="9" fill="#F59E2E" />
        </g>
      ))}
      <rect width="1600" height="1000" fill="url(#w-hedge-light)" />
    </>
  );
}

function Orchard() {
  return (
    <>
      <Sky id="w-orchard" stops={[[0, "#5EC4F2"], [0.5, "#BDEBFA"], [0.75, "#F4FBD9"]]} />
      <circle cx="280" cy="180" r="160" fill="#FFF7D6" opacity="0.4" />
      <circle cx="280" cy="180" r="84" fill="#FFE27A" />
      <Cloud x={700} y={170} scale={0.9} slow />
      <Cloud x={1290} y={230} scale={1.2} />
      <path d="M0 720 Q240 590 560 690 T1120 660 T1600 690 V1000 H0 Z" fill="#A9DE8A" />
      <Tree x={150} y={840} scale={1.75} leaf="#4DB868" shade="#2F9A57" />
      <Tree x={1450} y={850} scale={1.85} leaf="#5BC46C" shade="#37A35B" />
      <Tree x={430} y={760} scale={0.8} leaf="#79CF7C" shade="#55B768" />
      <Tree x={1170} y={765} scale={0.85} leaf="#79CF7C" shade="#55B768" />
      <path d="M0 830 Q360 750 800 820 T1600 810 V1000 H0 Z" fill="#6CC56F" />
      <path d="M0 900 Q420 840 860 890 T1600 880 V1000 H0 Z" fill="#48AE62" />
      {[[70, 455], [180, 380], [255, 500], [1350, 440], [1470, 360], [1555, 480]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="17" fill="#FF7B54" />
      ))}
    </>
  );
}

function FairSky() {
  const flags = ["#FF5D73", "#FFC93C", "#22B8A6", "#FFFFFF", "#FF9A3D"];
  return (
    <>
      <Sky id="w-fair" stops={[[0, "#2F8DF0"], [0.55, "#86CBFB"], [0.85, "#E6F6FF"]]} />
      <Cloud x={240} y={330} scale={1.25} />
      <Cloud x={1370} y={300} scale={1.35} />
      <Cloud x={980} y={180} scale={0.75} opacity={0.75} slow />
      <Cloud x={520} y={520} scale={0.7} opacity={0.6} slow />
      <Cloud x={1180} y={560} scale={0.8} opacity={0.6} slow />
      <path d="M-20 40 Q400 190 800 70 T1620 50" fill="none" stroke="#FFFFFF" strokeWidth="5" opacity="0.9" />
      {Array.from({ length: 21 }, (_, index) => {
        const x = index * 80;
        const y = x < 800 ? 40 + 95 * Math.sin((x / 800) * Math.PI) + (x / 800) * 30 : 70 - 45 * Math.sin(((x - 800) / 800) * Math.PI) - ((x - 800) / 800) * 20;
        return <path key={index} d={`M${x - 24} ${y} h48 l-24 54 Z`} fill={flags[index % flags.length]} />;
      })}
      <path d="M0 800 Q260 660 580 770 T1160 740 T1600 770 V1000 H0 Z" fill="#8EDB9B" />
      <path d="M0 880 Q360 780 780 860 T1600 840 V1000 H0 Z" fill="#4FC07F" />
      <path d="M0 940 Q420 880 860 930 T1600 915 V1000 H0 Z" fill="#2DA56C" />
    </>
  );
}

function Canyon() {
  return (
    <>
      <Sky id="w-canyon" stops={[[0, "#F2545B"], [0.4, "#FF8B5E"], [0.7, "#FFC978"], [0.85, "#FFE9B8"]]} />
      <circle cx="800" cy="470" r="260" fill="#FFF3C9" opacity="0.25" />
      <circle cx="800" cy="470" r="165" fill="#FFF0BE" opacity="0.85" />
      <path d="M0 720 V520 H120 L150 480 H300 L330 560 H410 V720 Z M1190 720 V560 H1270 L1300 440 H1470 L1500 520 H1600 V720 Z" fill="#D9576A" opacity="0.75" />
      <path d="M0 780 V640 H210 L240 600 H360 L390 690 H520 V780 Z M1080 780 V680 H1220 L1250 610 H1400 L1430 650 H1600 V780 Z" fill="#B03A5B" />
      <path d="M0 780 Q400 730 800 770 T1600 760 V1000 H0 Z" fill="#E98A56" />
      <path d="M0 880 Q420 820 860 870 T1600 855 V1000 H0 Z" fill="#CF6A48" />
      <g fill="none" stroke="#2E8C6E" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round">
        <path d="M210 900 V690 M210 830 H150 V760 M210 800 H272 V720" />
        <path d="M1400 890 V700 M1400 840 H1462 V770 M1400 810 H1344 V740" />
      </g>
    </>
  );
}

function BambooMist() {
  return (
    <>
      <Sky id="w-bamboo" stops={[[0, "#57BFAE"], [0.5, "#A9E3D0"], [0.85, "#EFFBF0"]]} />
      <circle cx="820" cy="300" r="180" fill="#FFFFFF" opacity="0.5" />
      <path d="M0 720 Q180 420 340 560 Q470 340 640 600 Q800 480 960 620 Q1140 330 1300 560 Q1450 430 1600 640 V1000 H0 Z" fill="#6CC5B0" opacity="0.6" />
      <path d="M0 800 Q220 600 460 740 Q700 610 940 760 Q1200 600 1600 760 V1000 H0 Z" fill="#3FA692" opacity="0.7" />
      <rect y="700" width="1600" height="140" fill="#FFFFFF" opacity="0.28" />
      {[[70, 34, "#2F9A6A"], [150, 26, "#57BB82"], [232, 30, "#2A8A62"], [1375, 28, "#2A8A62"], [1450, 34, "#57BB82"], [1545, 30, "#2F9A6A"]].map(([x, width, color]) => (
        <g key={x}>
          <rect x={x} y="-20" width={width} height="1040" rx="10" fill={color} />
          {[110, 290, 470, 650, 830].map((y) => (
            <rect key={y} x={x - 4} y={y + (x % 60)} width={width + 8} height="10" rx="5" fill="#1C6E51" opacity="0.6" />
          ))}
        </g>
      ))}
      <g fill="#3DAA74">
        {[[270, 180, 20], [270, 420, -14], [190, 300, 34], [1370, 200, 160], [1370, 460, 196], [1440, 330, 148]].map(([x, y, angle]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${angle})`}>
            <path d="M0 0 Q60 -26 130 0 Q60 20 0 0 Z" />
            <path d="M0 0 Q50 10 104 52 Q34 46 0 0 Z" fill="#2B8F63" />
          </g>
        ))}
      </g>
      <path d="M0 900 Q420 840 860 890 T1600 880 V1000 H0 Z" fill="#2B8F73" />
    </>
  );
}

function River() {
  return (
    <>
      <Sky id="w-river" stops={[[0, "#1BA6D6"], [1, "#0B6FB5"]]} />
      <g className="world-flow" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity="0.3">
        {Array.from({ length: 34 }, (_, index) => {
          const x = 190 + ((index * 367) % 1220);
          const y = -230 + ((index * 211) % 1230);
          return <path key={index} d={`M${x} ${y} q22 -14 44 0 t44 0`} />;
        })}
      </g>
      <path d="M0 0 H120 Q170 130 110 260 T130 520 T100 780 T140 1000 H0 Z M1600 0 H1480 Q1430 150 1490 280 T1470 540 T1500 780 T1460 1000 H1600 Z" fill="#F2D79B" />
      <path d="M0 0 H84 Q130 130 76 260 T94 520 T66 780 T100 1000 H0 Z M1600 0 H1516 Q1470 150 1526 280 T1506 540 T1534 780 T1500 1000 H1600 Z" fill="#3FB574" />
      {[[36, 120, 40], [30, 420, 34], [46, 700, 42], [28, 930, 34], [1568, 90, 40], [1562, 380, 42], [1572, 660, 34], [1558, 900, 40]].map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r} fill="#1F8C5B" />
          <circle cx={x - r * 0.2} cy={y - r * 0.25} r={r * 0.6} fill="#5CCB87" />
        </g>
      ))}
    </>
  );
}

const WORLDS = {
  stability_challenge: { Scene: DawnLake, podium: { top: "#F4ECFF", side: "#B9A6E0" }, shirt: ["#FF7F6E", "#EE5F68"] },
  weight_shift_trainer: { Scene: OpenSky, podium: { top: "#FFFFFF", side: "#BFE9E2" }, shirt: ["#FF8A4C", "#F26B3A"] },
  path_following: { Scene: StarryNight, podium: { top: "#C9C2FF", side: "#7E6FD0" }, shirt: ["#FFC845", "#F5A623"] },
  balance_maze: { Scene: HedgeGarden, podium: { top: "#FFF3D1", side: "#D9C08A" }, shirt: ["#FF6B6B", "#E8475B"] },
  reach_touch: { Scene: Orchard, podium: { top: "#C8F0A8", side: "#6FB65F" }, shirt: ["#FFFFFF", "#DDE8F5"] },
  balloon_pop: { Scene: FairSky, podium: { top: "#FFF1C9", side: "#F0B95B" }, shirt: ["#FFD23F", "#F7B52C"] },
  squat_trainer: { Scene: Canyon, podium: { top: "#FFE2B0", side: "#B95A3F" }, shirt: ["#1FB5A6", "#13918E"] },
  single_leg_balance: { Scene: BambooMist, podium: { top: "#E9F6EC", side: "#8DBFA9" }, shirt: ["#FF8D6B", "#F06A5A"] },
  obstacle_avoidance: { Scene: River, podium: { top: "#E3F6FF", side: "#8CC9EA" }, shirt: ["#FF7A45", "#EE5A2E"] },
};

export function worldOf(exerciseId) {
  return WORLDS[exerciseId] ?? WORLDS.stability_challenge;
}

export const WorldBackdrop = memo(function WorldBackdrop({ exerciseId, align = "xMidYMax", className = "" }) {
  const { Scene } = worldOf(exerciseId);
  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio={`${align} slice`} className={className} aria-hidden="true">
      <Scene />
    </svg>
  );
});
