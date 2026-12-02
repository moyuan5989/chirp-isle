import { useId } from "react";
import type { LocationId } from "../../shared/types";

const INK = "#4a3530";
type Tod = "dawn" | "day" | "dusk" | "night";

const SKY: Record<Tod, [string, string]> = {
  dawn: ["#ffc8a8", "#ffe9c4"],
  day: ["#7fd3f0", "#d6f3ff"],
  dusk: ["#ff9a7a", "#ffd39a"],
  night: ["#1d2257", "#4a4f99"],
};

function Stars() {
  const pts = [[120, 80], [300, 160], [460, 60], [640, 130], [820, 50], [980, 150], [1140, 70], [1320, 140], [1480, 60], [220, 240], [760, 230], [1260, 250]];
  return (
    <g fill="#fff7c0">
      {pts.map(([x, y], i) => <circle key={i} className="twinkle" style={{ animationDelay: `${(i % 5) * 0.5}s` }} cx={x} cy={y} r={i % 3 ? 2.4 : 3.6} />)}
      <circle cx={1300} cy={150} r={46} fill="#fff6c9" />
      <circle cx={1322} cy={136} r={44} fill={SKY.night[0]} />
    </g>
  );
}
function Sun({ tod }: { tod: Tod }) {
  if (tod === "night") return <Stars />;
  const y = tod === "day" ? 140 : 380;
  const c = tod === "day" ? "#fff2a8" : "#ffb36b";
  return (
    <g>
      <circle cx={1280} cy={y} r={110} fill={c} opacity={0.35} />
      <circle cx={1280} cy={y} r={70} fill={c} />
    </g>
  );
}
function Clouds({ tod }: { tod: Tod }) {
  if (tod === "night") return null;
  return (
    <g fill="#fff" opacity={0.85}>
      <g className="cloud" style={{ animationDuration: "140s" }}>
        <path d="M200 200 c0 -36 54 -46 72 -22 c18 -32 80 -18 72 18 c32 0 32 40 0 40 l-134 0 c-32 0 -32 -36 -10 -36 z" />
      </g>
      <g className="cloud c2" style={{ animationDuration: "180s" }}>
        <path d="M700 120 c0 -28 42 -36 56 -17 c14 -25 62 -14 56 14 c25 0 25 31 0 31 l-104 0 c-25 0 -25 -28 -8 -28 z" />
      </g>
    </g>
  );
}

function Ground({ color, line }: { color: string; line: string }) {
  return (
    <g>
      <path d="M0 640 C300 610 600 625 800 620 C1050 612 1300 625 1600 610 L1600 900 L0 900 Z" fill={color} />
      <path d="M0 640 C300 610 600 625 800 620 C1050 612 1300 625 1600 610" stroke={line} strokeWidth={6} fill="none" />
    </g>
  );
}

function TreeBig({ x, y, s = 1, c = "#5fb35a" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-16} y={-120} width={32} height={124} rx={10} fill="#9b6b43" stroke={INK} strokeWidth={5} />
      <circle cx={-50} cy={-150} r={70} fill={c} stroke={INK} strokeWidth={5} />
      <circle cx={50} cy={-160} r={74} fill={c} stroke={INK} strokeWidth={5} />
      <circle cx={0} cy={-220} r={80} fill={c} stroke={INK} strokeWidth={5} />
      <circle cx={-26} cy={-250} r={22} fill="#fff" opacity={0.16} />
    </g>
  );
}
function HouseBig({ x, y, roof, s = 1, lit }: { x: number; y: number; roof: string; s?: number; lit: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-110} y={-170} width={220} height={170} rx={14} fill="#fff4e0" stroke={INK} strokeWidth={6} />
      <path d="M-140 -160 L0 -280 L140 -160 Z" fill={roof} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <rect x={-30} y={-96} width={60} height={96} rx={24} fill="#b5764a" stroke={INK} strokeWidth={5} />
      <rect x={-92} y={-136} width={50} height={50} rx={6} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={5} />
      <rect x={42} y={-136} width={50} height={50} rx={6} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={5} />
    </g>
  );
}

function Scene({ loc, tod, u }: { loc: LocationId | "dream"; tod: Tod; u: string }) {
  const lit = tod === "night" || tod === "dusk";
  switch (loc) {
    case "homes":
      return (
        <g>
          <HouseBig x={260} y={630} roof="#ff7a6b" lit={lit} />
          <HouseBig x={800} y={620} roof="#6cc6ee" s={0.82} lit={lit} />
          <HouseBig x={1340} y={630} roof="#ffcf4d" lit={lit} />
          <Ground color="#9fd87e" line="#86c46a" />
          <g stroke="#c58a52" strokeWidth={10} strokeLinecap="round">
            {Array.from({ length: 16 }).map((_, i) => <path key={i} d={`M${i * 104 + 20} 700 L${i * 104 + 20} 640`} />)}
            <path d="M0 662 L1600 662" />
          </g>
          <path d="M480 520 Q620 560 760 520" stroke={INK} strokeWidth={3} fill="none" />
          <path d="M530 532 l0 40 l18 6 l6 -16 l-8 -28 Z" fill="#ff7a6b" stroke={INK} strokeWidth={3} />
          <path d="M630 544 l0 48 l18 4 l4 -18 l-8 -32 Z" fill="#6cc6ee" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "cafe":
      return (
        <g>
          <rect x={0} y={260} width={1600} height={380} fill="#f6e2c8" />
          <rect x={0} y={260} width={1600} height={380} fill={`url(#stripes${u})`} opacity={0.5} />
          {Array.from({ length: 17 }).map((_, i) => (
            <path key={i} d={`M${i * 100 - 20} 230 L${i * 100 + 80} 230 L${i * 100 + 80} 300 Q${i * 100 + 30} 330 ${i * 100 - 20} 300 Z`} fill={i % 2 ? "#fff" : "#ff7a6b"} stroke={INK} strokeWidth={5} />
          ))}
          <rect x={0} y={190} width={1600} height={44} fill="#9b6b8f" stroke={INK} strokeWidth={5} />
          <rect x={160} y={360} width={300} height={200} rx={14} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={6} />
          <rect x={1140} y={360} width={300} height={200} rx={14} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={6} />
          <path d="M310 360 L310 560 M160 460 L460 460 M1290 360 L1290 560 M1140 460 L1440 460" stroke={INK} strokeWidth={5} />
          <g transform="translate(800 420)">
            <rect x={-110} y={-70} width={220} height={120} rx={20} fill="#3d2f3a" stroke={INK} strokeWidth={6} />
            <text x={0} y={-12} textAnchor="middle" fontSize={40} fill="#fff" fontFamily="ZCOOL KuaiLe">今日推荐</text>
            <text x={0} y={34} textAnchor="middle" fontSize={30} fill="#ffcf4d" fontFamily="ZCOOL KuaiLe">生气猫拿铁</text>
          </g>
          <rect x={0} y={640} width={1600} height={260} fill="#c99a68" />
          {Array.from({ length: 9 }).map((_, i) => <path key={i} d={`M${i * 200} 640 L${i * 200 - 60} 900`} stroke="#a77a4e" strokeWidth={5} />)}
          <path d="M0 640 L1600 640" stroke={INK} strokeWidth={6} />
        </g>
      );
    case "plaza":
      return (
        <g>
          <TreeBig x={160} y={640} s={0.9} />
          <TreeBig x={1450} y={640} s={0.85} c="#58b866" />
          <g transform="translate(800 640)">
            <ellipse cx={0} cy={-30} rx={300} ry={60} fill="#cfc2ad" stroke={INK} strokeWidth={6} />
            <ellipse cx={0} cy={-42} rx={260} ry={42} fill="#7fd0ec" stroke={INK} strokeWidth={4} />
            <rect x={-30} y={-260} width={60} height={220} rx={14} fill="#e0d4bf" stroke={INK} strokeWidth={6} />
            <ellipse cx={0} cy={-260} rx={100} ry={26} fill="#e0d4bf" stroke={INK} strokeWidth={6} />
            <path d="M0 -280 C-40 -380 -10 -420 0 -430 C10 -420 40 -380 0 -280" fill="#9fe0f5" stroke="#4aa6cc" strokeWidth={4} />
            {[-70, 70, -30, 30].map((dx, i) => <circle key={i} className={`fountain-drop ${["", "d2", "d3", "d2"][i]}`} cx={dx} cy={-270} r={9} fill="#9fe0f5" />)}
          </g>
          <Ground color="#efe3c9" line="#d8c49d" />
          {Array.from({ length: 9 }).map((_, i) => <path key={i} d={`M${i * 200 + 40} 700 l60 0 M${i * 200 + 140} 800 l60 0`} stroke="#ddcaa6" strokeWidth={5} strokeLinecap="round" />)}
        </g>
      );
    case "beach":
      return (
        <g>
          <rect x={0} y={420} width={1600} height={240} fill="#58bde0" />
          <path d="M0 420 L1600 420" stroke="#fff" strokeWidth={6} opacity={0.6} />
          {[[200, 480], [700, 520], [1200, 470], [450, 580], [1000, 600]].map(([x, y], i) => (
            <path key={i} className={`wave ${["", "w2", "w3"][i % 3]}`} d={`M${x} ${y} q20 -14 40 0 q20 14 40 0`} stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.7} />
          ))}
          <path d="M0 650 C400 610 1200 620 1600 600 L1600 900 L0 900 Z" fill="#f7e3b5" />
          <path d="M0 650 C400 610 1200 620 1600 600" stroke="#fff" strokeWidth={10} opacity={0.7} fill="none" />
          <g transform="translate(1350 650) scale(2.6)" className="palm">
            <path d="M0 0 C2 -20 8 -40 16 -58" stroke="#a5743f" strokeWidth={8} fill="none" strokeLinecap="round" />
            {[-150, -110, -60, -20, 20].map((a, i) => (
              <path key={i} transform={`translate(16 -58) rotate(${a})`} d="M0 0 C14 -10 30 -8 42 4 C28 0 14 2 0 0 Z" fill={i % 2 ? "#4fae5a" : "#5ec46a"} stroke={INK} strokeWidth={1.8} />
            ))}
          </g>
          <g transform="translate(240 700) scale(3)">
            <rect x={-1.5} y={-60} width={3} height={60} fill="#8a6a5a" />
            <path d="M-46 -50 C-36 -84 36 -84 46 -50 Z" fill="#ff7a6b" stroke={INK} strokeWidth={2} />
            <path d="M-16 -50 C-12 -78 12 -78 16 -50" fill="#fff" stroke={INK} strokeWidth={1.6} />
          </g>
        </g>
      );
    case "pier":
      return (
        <g>
          <rect x={0} y={420} width={1600} height={480} fill="#58bde0" />
          <path d="M0 420 L1600 420" stroke="#fff" strokeWidth={6} opacity={0.6} />
          <g transform="translate(1300 420)">
            <path d="M-40 0 L-28 -240 L28 -240 L40 0 Z" fill="#fff" stroke={INK} strokeWidth={6} />
            <path d="M-34 -80 L34 -80 L36 -40 L-36 -40 Z M-30 -180 L30 -180 L32 -140 L-32 -140 Z" fill="#ff7a6b" />
            <rect x={-34} y={-290} width={68} height={50} rx={8} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={6} />
            <path d="M-44 -290 L0 -330 L44 -290 Z" fill="#ff7a6b" stroke={INK} strokeWidth={6} />
          </g>
          <g transform="translate(330 560)">
            <path d="M-170 -20 L170 -20 C150 30 90 50 0 50 C-90 50 -150 30 -170 -20 Z" fill="#fff" stroke={INK} strokeWidth={6} />
            <path d="M-162 0 L162 0" stroke="#ff7a6b" strokeWidth={12} />
            <rect x={-6} y={-200} width={12} height={180} fill="#8a5a3a" />
            <path d="M6 -196 L120 -40 L6 -40 Z" fill="#fffdf0" stroke={INK} strokeWidth={5} />
          </g>
          <rect x={0} y={640} width={1600} height={260} fill="#c99a68" />
          {Array.from({ length: 17 }).map((_, i) => <path key={i} d={`M${i * 100} 640 L${i * 100} 900`} stroke="#a77a4e" strokeWidth={5} />)}
          <path d="M0 640 L1600 640" stroke={INK} strokeWidth={6} />
          {[100, 500, 1100, 1500].map((x) => <rect key={x} x={x - 14} y={560} width={28} height={84} rx={6} fill="#8a5a3a" stroke={INK} strokeWidth={5} />)}
        </g>
      );
    case "forest":
      return (
        <g>
          <rect x={0} y={0} width={1600} height={900} fill="#2f6e46" opacity={tod === "night" ? 0.4 : 0.25} />
          <TreeBig x={150} y={660} s={1.2} c="#3f9a5c" />
          <TreeBig x={560} y={640} s={0.8} c="#49a965" />
          <TreeBig x={1080} y={650} s={1} c="#3f9a5c" />
          <TreeBig x={1480} y={660} s={1.25} c="#49a965" />
          {tod !== "night" && (
            <g opacity={0.25}>
              <path d="M600 0 L760 0 L980 640 L760 640 Z" fill="#fff9c4" />
              <path d="M1000 0 L1080 0 L1220 640 L1110 640 Z" fill="#fff9c4" />
            </g>
          )}
          <Ground color="#7ccb6b" line="#5fb35a" />
          {[[330, 720, 2.4, "#ff6b5e"], [420, 740, 1.6, "#ffb84d"], [1250, 730, 2.2, "#a998ff"], [1330, 750, 1.4, "#ff6b5e"]].map(([x, y, s, c], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
              <rect x={-4} y={-10} width={8} height={11} rx={3} fill="#fff3dd" stroke={INK} strokeWidth={1.8} />
              <path d="M-13 -9 C-13 -24 13 -24 13 -9 Z" fill={c as string} stroke={INK} strokeWidth={2} />
              <circle cx={-5} cy={-15} r={2.2} fill="#fff" /><circle cx={4} cy={-18} r={1.8} fill="#fff" />
            </g>
          ))}
          {tod === "night" && [[300, 400], [700, 300], [1200, 350], [900, 500], [500, 520]].map(([x, y], i) => (
            <circle key={i} className="twinkle" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy={y} r={5} fill="#f6ff8a" />
          ))}
        </g>
      );
    case "market":
      return (
        <g>
          <rect x={200} y={260} width={1200} height={380} rx={20} fill="#f2e2c4" stroke={INK} strokeWidth={6} />
          {Array.from({ length: 13 }).map((_, i) => (
            <path key={i} d={`M${170 + i * 97} 200 L${267 + i * 97} 200 L${267 + i * 97} 280 Q${218 + i * 97} 310 ${170 + i * 97} 280 Z`} fill={i % 2 ? "#fff" : "#ffcf4d"} stroke={INK} strokeWidth={5} />
          ))}
          <rect x={400} y={320} width={800} height={200} rx={10} fill="#3d2f3a" stroke={INK} strokeWidth={6} />
          <g className="twinkle"><circle cx={760} cy={400} r={12} fill="#fff8a0" /><circle cx={840} cy={400} r={12} fill="#fff8a0" /></g>
          <rect x={300} y={520} width={1000} height={70} rx={10} fill="#c58a52" stroke={INK} strokeWidth={6} />
          {[["#ff6b5e", 380], ["#ffcf4d", 560], ["#5fd0a8", 1040], ["#ff9a5a", 1220]].map(([c, x], i) => (
            <g key={i} transform={`translate(${x} 505)`}>
              {[[-22, 0], [22, 0], [0, -26]].map(([dx, dy], j) => <circle key={j} cx={dx} cy={dy} r={22} fill={c as string} stroke={INK} strokeWidth={4} />)}
            </g>
          ))}
          <Ground color="#e9d6ae" line="#d6bd8a" />
        </g>
      );
    case "hill":
      return (
        <g>
          <path d="M0 560 L1600 560 L1600 640 L0 640 Z" fill="#58bde0" opacity={0.8} />
          <path d="M0 700 C300 520 1000 500 1600 640 L1600 900 L0 900 Z" fill="#8fd27a" stroke="#6eb35e" strokeWidth={6} />
          <g transform="translate(1180 600) scale(3.2)">
            <path d="M-12 20 L0 -4 L12 20 M0 -4 L0 22" stroke={INK} strokeWidth={2.4} />
            <g transform="rotate(-28)">
              <rect x={-26} y={-12} width={52} height={14} rx={6} fill="#6b7cc4" stroke={INK} strokeWidth={2.2} />
              <rect x={20} y={-14} width={10} height={18} rx={3} fill="#ffcf4d" stroke={INK} strokeWidth={2} />
            </g>
          </g>
          <g transform="translate(300 600) scale(3)">
            <rect x={-1.5} y={-40} width={3} height={40} fill="#8a5a3a" />
            <path d="M1.5 -40 L26 -32 L1.5 -24 Z" fill="#ff7a6b" stroke={INK} strokeWidth={1.6} />
          </g>
        </g>
      );
    case "dream":
      return (
        <g>
          <rect width={1600} height={900} fill={`url(#dreamG${u})`} />
          {Array.from({ length: 18 }).map((_, i) => (
            <path key={i} className="twinkle" style={{ animationDelay: `${(i % 6) * 0.4}s` }} transform={`translate(${(i * 97) % 1600} ${(i * 173) % 560 + 40}) scale(${1 + (i % 3)})`} d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" fill="#fff6c0" />
          ))}
          {[[300, 720], [800, 760], [1300, 720]].map(([x, y], i) => (
            <path key={i} transform={`translate(${x} ${y}) scale(3)`} d="M-60 0 c0 -20 30 -26 40 -12 c10 -18 44 -10 40 10 c18 0 18 22 0 22 l-74 0 c-18 0 -18 -20 -6 -20 z" fill="#fff" opacity={0.6} />
          ))}
        </g>
      );
  }
}

export function Backdrop({ loc, tod, className }: { loc: LocationId | "dream"; tod: Tod; className?: string }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const sky = loc === "dream" ? ["#7b5cff", "#ffb3e6"] : SKY[tod];
  return (
    <svg className={className} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id={`skyG${u}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={sky[0]} />
          <stop offset="100%" stopColor={sky[1]} />
        </linearGradient>
        <linearGradient id={`dreamG${u}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#5b3fd6" />
          <stop offset="100%" stopColor="#ffa8dc" />
        </linearGradient>
        <pattern id={`stripes${u}`} width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="30" height="60" fill="#fff" />
        </pattern>
      </defs>
      <rect width={1600} height={900} fill={`url(#skyG${u})`} />
      {loc !== "dream" && <Sun tod={tod} />}
      {loc !== "dream" && <Clouds tod={tod} />}
      <Scene loc={loc} tod={tod} u={u} />
      {tod === "night" && loc !== "dream" && <rect width={1600} height={900} fill="#1b2266" opacity={0.28} />}
      {tod === "dusk" && <rect width={1600} height={900} fill="#ff8a5a" opacity={0.1} />}
    </svg>
  );
}
