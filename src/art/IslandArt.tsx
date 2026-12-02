import { memo } from "react";
import { LOCATIONS, MAP_W, MAP_H } from "../../shared/content";

const INK = "#4a3530";
const ISLAND =
  "M120 210 C110 120 220 70 340 72 C460 74 520 40 640 52 C760 64 850 40 960 70 C1070 100 1110 190 1092 280 C1078 336 1022 346 1002 388 C988 430 1036 470 1062 548 C1086 640 1046 740 930 772 C820 802 700 772 600 784 C480 796 378 792 290 762 C190 730 92 690 80 592 C70 500 108 452 100 380 C92 312 126 272 120 210 Z";

function Tree({ x, y, s = 1, c = "#5fb35a" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={4} rx={20} ry={6} fill="rgba(40,60,30,0.18)" />
      <rect x={-4} y={-12} width={8} height={16} rx={3} fill="#9b6b43" stroke={INK} strokeWidth={2} />
      <circle cx={0} cy={-26} r={20} fill={c} stroke={INK} strokeWidth={2.2} />
      <circle cx={-7} cy={-32} r={7} fill="#fff" opacity={0.18} />
    </g>
  );
}
function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={3} rx={16} ry={5} fill="rgba(40,60,30,0.18)" />
      <rect x={-3} y={-8} width={6} height={11} fill="#8a5a3a" stroke={INK} strokeWidth={1.8} />
      <path d="M0 -50 L18 -20 L9 -20 L22 -4 L-22 -4 L-9 -20 L-18 -20 Z" fill="#3f9a5c" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
    </g>
  );
}
function Palm({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={8} cy={2} rx={22} ry={5} fill="rgba(60,50,30,0.18)" />
      <g className="palm">
        <path d="M0 0 C2 -20 8 -40 16 -58" stroke="#a5743f" strokeWidth={8} fill="none" strokeLinecap="round" />
        <path d="M0 0 C2 -20 8 -40 16 -58" stroke={INK} strokeWidth={10} fill="none" strokeLinecap="round" opacity={0.25} />
        {[-150, -110, -60, -20, 20].map((a, i) => (
          <path key={i} transform={`translate(16 -58) rotate(${a})`} d="M0 0 C14 -10 30 -8 42 4 C28 0 14 2 0 0 Z" fill={i % 2 ? "#4fae5a" : "#5ec46a"} stroke={INK} strokeWidth={1.8} />
        ))}
        <circle cx={13} cy={-54} r={4} fill="#8a5a2a" stroke={INK} strokeWidth={1.2} />
        <circle cx={19} cy={-53} r={4} fill="#7a4a22" stroke={INK} strokeWidth={1.2} />
      </g>
    </g>
  );
}
function Flower({ x, y, c = "#ff9ad5" }: { x: number; y: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 3.2} cy={Math.sin((a * Math.PI) / 180) * 3.2} r={2.6} fill={c} />)}
      <circle r={2} fill="#ffd54a" />
    </g>
  );
}
function Bush({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-18 0 C-22 -12 -8 -18 -2 -12 C2 -22 18 -18 16 -6 C24 -4 20 4 14 4 L-14 4 C-22 4 -24 -2 -18 0 Z" fill="#6cc06a" stroke={INK} strokeWidth={2} />
    </g>
  );
}
function Mushroom({ x, y, s = 1, c = "#ff6b5e" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-4} y={-10} width={8} height={11} rx={3} fill="#fff3dd" stroke={INK} strokeWidth={1.8} />
      <path d="M-13 -9 C-13 -24 13 -24 13 -9 Z" fill={c} stroke={INK} strokeWidth={2} />
      <circle cx={-5} cy={-15} r={2.2} fill="#fff" />
      <circle cx={4} cy={-18} r={1.8} fill="#fff" />
      <circle cx={7} cy={-12} r={1.4} fill="#fff" />
    </g>
  );
}
function Rock({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M-12 0 C-14 -8 -6 -14 2 -12 C10 -12 14 -6 12 0 Z" fill="#b9b2a8" stroke={INK} strokeWidth={2} />;
}
function Lamp({ x, y, night }: { x: number; y: number; night: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {night > 0.3 && <circle cx={0} cy={-34} r={22} fill="#ffe38a" opacity={0.35 * night} />}
      <rect x={-2} y={-32} width={4} height={32} fill="#5b4a44" />
      <rect x={-6} y={-42} width={12} height={12} rx={3} fill={night > 0.3 ? "#ffe9a0" : "#fff8de"} stroke={INK} strokeWidth={2} />
    </g>
  );
}

function House({ x, y, roof, wall = "#fff6e2", night, s = 1 }: { x: number; y: number; roof: string; wall?: string; night: number; s?: number }) {
  const lit = night > 0.35;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={36} ry={7} fill="rgba(40,30,20,0.16)" />
      <rect x={-28} y={-40} width={56} height={42} rx={5} fill={wall} stroke={INK} strokeWidth={2.4} />
      <path d="M-36 -36 L0 -66 L36 -36 Z" fill={roof} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M-24 -44 L0 -62 L12 -53" stroke="#fff" strokeWidth={2.5} opacity={0.35} fill="none" strokeLinecap="round" />
      <rect x={14} y={-64} width={8} height={14} fill="#c98a5e" stroke={INK} strokeWidth={2} />
      <rect x={-8} y={-20} width={14} height={22} rx={6} fill="#b5764a" stroke={INK} strokeWidth={2} />
      <circle cx={3} cy={-9} r={1.4} fill={INK} />
      <rect x={11} y={-30} width={12} height={12} rx={2} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={2} />
      <path d="M17 -30 L17 -18 M11 -24 L23 -24" stroke={INK} strokeWidth={1.4} />
      <rect x={-24} y={-30} width={12} height={12} rx={2} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={2} />
      {lit && <circle cx={17} cy={-24} r={14} fill="#ffe58a" opacity={0.25 * night} />}
    </g>
  );
}

function Cafe({ night }: { night: number }) {
  const lit = night > 0.35;
  return (
    <g>
      <ellipse cx={0} cy={6} rx={100} ry={12} fill="rgba(40,30,20,0.15)" />
      <rect x={-86} y={-70} width={172} height={74} rx={8} fill="#fff3e0" stroke={INK} strokeWidth={2.6} />
      <path d="M-96 -70 L-80 -108 L80 -108 L96 -70 Z" fill="#9b6b8f" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <rect x={-40} y={-134} width={80} height={30} rx={14} fill="#fff" stroke={INK} strokeWidth={2.4} />
      <text x={0} y={-113} textAnchor="middle" fontSize={17} fontFamily="ZCOOL KuaiLe, sans-serif" fill={INK}>☕ CAFÉ</text>
      <g className="smoke"><circle cx={60} cy={-116} r={6} fill="#fff" opacity={0.7} /></g>
      {/* awning */}
      {Array.from({ length: 9 }).map((_, i) => (
        <path key={i} d={`M${-90 + i * 20} -66 L${-70 + i * 20} -66 L${-70 + i * 20} -48 Q${-80 + i * 20} -40 ${-90 + i * 20} -48 Z`} fill={i % 2 ? "#fff" : "#ff7a6b"} stroke={INK} strokeWidth={1.8} />
      ))}
      <rect x={-70} y={-38} width={40} height={30} rx={4} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={2.2} />
      <rect x={30} y={-38} width={40} height={30} rx={4} fill={lit ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={2.2} />
      <rect x={-14} y={-38} width={28} height={42} rx={6} fill="#b5764a" stroke={INK} strokeWidth={2.2} />
      {lit && <ellipse cx={0} cy={-20} rx={100} ry={40} fill="#ffe58a" opacity={0.18 * night} />}
      {/* terrace tables */}
      {[[-58, 92], [58, 92]].map(([tx, ty], i) => (
        <g key={i} transform={`translate(${tx} ${ty})`}>
          <ellipse cx={0} cy={2} rx={16} ry={5} fill="rgba(40,30,20,0.15)" />
          <rect x={-2} y={-14} width={4} height={14} fill="#8a6a5a" />
          <ellipse cx={0} cy={-15} rx={15} ry={5} fill="#fff" stroke={INK} strokeWidth={2} />
          <rect x={-3} y={-24} width={6} height={7} rx={1.5} fill="#ff9a8a" stroke={INK} strokeWidth={1.2} />
        </g>
      ))}
    </g>
  );
}

function Plaza({ night }: { night: number }) {
  return (
    <g>
      <ellipse cx={0} cy={20} rx={150} ry={100} fill="#efe3c9" stroke="#d8c49d" strokeWidth={3} />
      <ellipse cx={0} cy={20} rx={118} ry={76} fill="none" stroke="#e1d0ae" strokeWidth={2} strokeDasharray="10 8" />
      {/* fountain */}
      <ellipse cx={0} cy={16} rx={52} ry={24} fill="#cfc2ad" stroke={INK} strokeWidth={2.6} />
      <ellipse cx={0} cy={12} rx={44} ry={18} fill="#7fd0ec" stroke={INK} strokeWidth={2} />
      <ellipse cx={-12} cy={8} rx={10} ry={3} fill="#fff" opacity={0.5} className="sparkle-water" />
      <rect x={-7} y={-26} width={14} height={36} rx={4} fill="#e0d4bf" stroke={INK} strokeWidth={2.2} />
      <ellipse cx={0} cy={-26} rx={20} ry={7} fill="#e0d4bf" stroke={INK} strokeWidth={2.2} />
      <path d="M0 -30 C-6 -50 -2 -58 0 -60 C2 -58 6 -50 0 -30" fill="#9fe0f5" stroke="#4aa6cc" strokeWidth={1.4} />
      {[-14, 14, 0].map((dx, i) => <circle key={i} className={`fountain-drop ${i === 1 ? "d2" : i === 2 ? "d3" : ""}`} cx={dx} cy={-28} r={2.8} fill="#9fe0f5" />)}
      {/* benches */}
      {[[-120, -30, -12], [120, -30, 12]].map(([bx, by, r], i) => (
        <g key={i} transform={`translate(${bx} ${by}) rotate(${r})`}>
          <rect x={-22} y={-6} width={44} height={8} rx={3} fill="#c58a52" stroke={INK} strokeWidth={2} />
          <rect x={-22} y={-14} width={44} height={6} rx={3} fill="#d99a60" stroke={INK} strokeWidth={2} />
          <rect x={-18} y={2} width={4} height={8} fill={INK} />
          <rect x={14} y={2} width={4} height={8} fill={INK} />
        </g>
      ))}
      <Lamp x={-150} y={10} night={night} />
      <Lamp x={150} y={10} night={night} />
      {[[-60, 100], [60, 102], [-140, 70], [138, 72]].map(([fx, fy], i) => (
        <g key={i}><Bush x={fx} y={fy} s={0.8} /><Flower x={fx - 4} y={fy - 10} c={["#ff9ad5", "#ffd54a", "#ff7a6b", "#a998ff"][i]} /></g>
      ))}
    </g>
  );
}

function Homes({ night }: { night: number }) {
  return (
    <g>
      <path d="M-150 40 L150 40" stroke="#e9cf9a" strokeWidth={22} strokeLinecap="round" />
      <House x={-120} y={20} roof="#ff7a6b" night={night} />
      <House x={-40} y={6} roof="#6cc6ee" night={night} s={1.05} />
      <House x={44} y={14} roof="#ffcf4d" night={night} />
      <House x={124} y={24} roof="#a998ff" night={night} s={0.95} />
      <House x={-86} y={-56} roof="#5fd0a8" night={night} s={0.85} />
      <House x={4} y={-64} roof="#ff9ad5" night={night} s={0.85} />
      <House x={88} y={-54} roof="#ffa65c" night={night} s={0.85} />
      {/* clothesline */}
      <path d="M-170 58 L-170 26 M-90 58 L-90 26" stroke="#8a5a3a" strokeWidth={3} />
      <path d="M-170 30 Q-130 40 -90 30" stroke={INK} strokeWidth={1.2} fill="none" />
      <path d="M-156 33 l0 10 l4 2 l2 -4 l-2 -8 Z" fill="#ff7a6b" stroke={INK} strokeWidth={1} />
      <path d="M-136 36 l0 12 l5 1 l1 -5 l-2 -8 Z" fill="#6cc6ee" stroke={INK} strokeWidth={1} />
      <path d="M-114 35 l0 9 l5 2 l1 -4 l-2 -7 Z" fill="#ffcf4d" stroke={INK} strokeWidth={1} />
      {/* mailbox */}
      <g transform="translate(170 60)">
        <rect x={-2} y={-18} width={4} height={18} fill="#8a5a3a" />
        <rect x={-9} y={-30} width={18} height={13} rx={6} fill="#ff7a6b" stroke={INK} strokeWidth={2} />
      </g>
    </g>
  );
}

function Beach() {
  return (
    <g>
      <path d="M-150 -20 C-110 -70 40 -80 140 -40 C200 -10 210 60 170 110 C110 150 -60 150 -140 110 C-190 80 -190 20 -150 -20 Z" fill="#f7e3b5" />
      <path d="M-120 60 q10 -4 20 0 M40 110 q10 -4 20 0 M110 20 q8 -3 16 0" stroke="#e5c98e" strokeWidth={2} fill="none" />
      {/* umbrella */}
      <g transform="translate(-6 -38)">
        <ellipse cx={8} cy={30} rx={30} ry={7} fill="rgba(60,50,30,0.15)" />
        <rect x={-1.5} y={-26} width={3} height={56} fill="#8a6a5a" />
        <path d="M-36 -18 C-30 -44 30 -44 36 -18 Z" fill="#ff7a6b" stroke={INK} strokeWidth={2.2} />
        <path d="M-12 -18 C-10 -40 10 -40 12 -18" fill="#fff" stroke={INK} strokeWidth={1.8} />
      </g>
      {/* towel */}
      <rect x={34} y={-14} width={46} height={22} rx={4} fill="#6cc6ee" stroke={INK} strokeWidth={2} transform="rotate(-8 57 -3)" />
      <path d="M38 -10 L80 -16 M39 -2 L81 -8" stroke="#fff" strokeWidth={3} transform="rotate(-8 57 -3)" />
      {/* sandcastle */}
      <g transform="translate(120 70)">
        <rect x={-16} y={-14} width={32} height={16} fill="#eac889" stroke={INK} strokeWidth={2} />
        <rect x={-8} y={-28} width={16} height={16} fill="#eac889" stroke={INK} strokeWidth={2} />
        <path d="M0 -28 L0 -40 L8 -36 L0 -33" fill="#ff7a6b" stroke={INK} strokeWidth={1.2} />
      </g>
      {/* crab */}
      <g transform="translate(-112 98)">
        <ellipse cx={0} cy={0} rx={9} ry={6} fill="#ff6b5e" stroke={INK} strokeWidth={1.6} />
        <circle cx={-3} cy={-7} r={1.6} fill={INK} /><circle cx={3} cy={-7} r={1.6} fill={INK} />
        <path d="M-9 -2 l-6 -5 M9 -2 l6 -5" stroke={INK} strokeWidth={1.6} />
      </g>
      <Palm x={-150} y={-10} s={1.15} />
      <Palm x={176} y={30} s={1} flip />
      {/* shells */}
      <path d="M60 120 q4 -8 8 0 z" fill="#ffd1e1" stroke={INK} strokeWidth={1.2} />
      <path d="M-40 128 q4 -8 8 0 z" fill="#fff1c4" stroke={INK} strokeWidth={1.2} />
    </g>
  );
}

function Pier({ night }: { night: number }) {
  return (
    <g>
      {/* posts */}
      {[-90, -40, 10, 60, 110].map((px) => (
        <g key={px}>
          <rect x={px - 4} y={70} width={8} height={18} fill="#7a5236" stroke={INK} strokeWidth={1.6} />
          <ellipse cx={px} cy={88} rx={8} ry={2.6} fill="#fff" opacity={0.5} />
        </g>
      ))}
      <rect x={-112} y={-14} width={250} height={84} rx={6} fill="#c99a68" stroke={INK} strokeWidth={2.6} />
      {Array.from({ length: 12 }).map((_, i) => <path key={i} d={`M${-112 + i * 21} -14 L${-112 + i * 21} 70`} stroke="#a77a4e" strokeWidth={2} />)}
      <path d="M-112 -14 L138 -14" stroke="#fff" opacity={0.3} strokeWidth={3} />
      {/* rope rail */}
      {[-100, -40, 20, 80, 132].map((px) => <rect key={px} x={px - 3} y={-28} width={6} height={18} fill="#8a5a3a" stroke={INK} strokeWidth={1.4} />)}
      <path d="M-100 -24 Q-70 -16 -40 -24 Q-10 -16 20 -24 Q50 -16 80 -24 Q106 -16 132 -24" stroke="#e8d2a0" strokeWidth={2.4} fill="none" />
      {/* boat */}
      <g transform="translate(30 118)">
        <path d="M-46 -8 L46 -8 C40 10 24 16 0 16 C-24 16 -40 10 -46 -8 Z" fill="#fff" stroke={INK} strokeWidth={2.4} />
        <path d="M-44 -2 L44 -2" stroke="#ff7a6b" strokeWidth={4} />
        <rect x={-2} y={-54} width={4} height={46} fill="#8a5a3a" />
        <path d="M2 -52 L34 -14 L2 -14 Z" fill="#fffdf0" stroke={INK} strokeWidth={2} />
        <text x={-30} y={10} fontSize={9} fill={INK} fontWeight={800}>叽喳号</text>
      </g>
      {/* lighthouse */}
      <g transform="translate(150 -20)">
        <path d="M-12 0 L-8 -60 L8 -60 L12 0 Z" fill="#fff" stroke={INK} strokeWidth={2.2} />
        <path d="M-10.5 -20 L10.5 -20 L11.2 -10 L-11.2 -10 Z M-9 -44 L9 -44 L9.6 -34 L-9.6 -34 Z" fill="#ff7a6b" />
        <rect x={-10} y={-74} width={20} height={14} rx={3} fill={night > 0.3 ? "#ffe58a" : "#bfe6f5"} stroke={INK} strokeWidth={2} />
        <path d="M-12 -74 L0 -86 L12 -74 Z" fill="#ff7a6b" stroke={INK} strokeWidth={2} />
        {night > 0.3 && <path d="M0 -67 L-120 -100 L-120 -40 Z" fill="#ffe58a" opacity={0.18 * night} className="twinkle" />}
      </g>
      {/* fishing bucket */}
      <g transform="translate(-80 40)">
        <path d="M-8 -12 L8 -12 L6 4 L-6 4 Z" fill="#6cc6ee" stroke={INK} strokeWidth={1.8} />
        <path d="M-3 -14 q3 -6 6 0" stroke="#ff9a5a" strokeWidth={3} fill="none" />
      </g>
    </g>
  );
}

function Forest() {
  return (
    <g>
      <ellipse cx={0} cy={60} rx={150} ry={80} fill="#7ccb6b" opacity={0.6} />
      {/* the wish tree */}
      <g transform="translate(10 -10)">
        <ellipse cx={0} cy={6} rx={50} ry={10} fill="rgba(30,50,20,0.2)" />
        <path d="M-12 6 C-10 -20 -14 -40 -6 -56 L6 -56 C14 -40 10 -20 12 6 Z" fill="#8a5a3a" stroke={INK} strokeWidth={2.4} />
        <circle cx={-30} cy={-70} r={30} fill="#3f9a5c" stroke={INK} strokeWidth={2.4} />
        <circle cx={28} cy={-72} r={30} fill="#3f9a5c" stroke={INK} strokeWidth={2.4} />
        <circle cx={0} cy={-96} r={34} fill="#49a965" stroke={INK} strokeWidth={2.4} />
        <circle cx={-14} cy={-104} r={9} fill="#fff" opacity={0.16} />
        {/* wish ribbons */}
        <path d="M-30 -48 l-2 14 M-24 -46 l2 12" stroke="#ff7a6b" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M24 -48 l-1 14" stroke="#ffcf4d" strokeWidth={2.4} strokeLinecap="round" />
      </g>
      <Pine x={-110} y={-20} s={1.1} />
      <Pine x={-80} y={-60} s={0.9} />
      <Tree x={-130} y={40} s={0.9} c="#4fae5a" />
      <Tree x={110} y={-30} s={1} c="#58b866" />
      <Pine x={140} y={20} s={0.95} />
      <Pine x={100} y={140} s={0.9} />
      <Tree x={-120} y={140} s={0.85} c="#4fae5a" />
      <Mushroom x={-40} y={20} />
      <Mushroom x={-26} y={26} s={0.7} c="#ffb84d" />
      <Mushroom x={66} y={18} s={0.9} />
      <Mushroom x={130} y={98} s={0.8} c="#a998ff" />
      {/* bench */}
      <g transform="translate(76 128)">
        <rect x={-22} y={-6} width={44} height={8} rx={3} fill="#c58a52" stroke={INK} strokeWidth={2} />
        <rect x={-22} y={-14} width={44} height={6} rx={3} fill="#d99a60" stroke={INK} strokeWidth={2} />
      </g>
      <Rock x={-80} y={110} />
    </g>
  );
}

function Market() {
  return (
    <g>
      <ellipse cx={0} cy={6} rx={96} ry={12} fill="rgba(40,30,20,0.15)" />
      <rect x={-78} y={-66} width={156} height={70} rx={6} fill="#f2e2c4" stroke={INK} strokeWidth={2.6} />
      <rect x={-56} y={-50} width={112} height={34} rx={4} fill="#3d2f3a" stroke={INK} strokeWidth={2.2} />
      {/* mysterious shopkeeper eyes */}
      <g className="twinkle"><circle cx={-8} cy={-34} r={3} fill="#fff8a0" /><circle cx={8} cy={-34} r={3} fill="#fff8a0" /></g>
      {Array.from({ length: 8 }).map((_, i) => (
        <path key={i} d={`M${-84 + i * 21} -66 L${-63 + i * 21} -66 L${-63 + i * 21} -82 L${-84 + i * 21} -82 Z`} fill={i % 2 ? "#fff" : "#ffcf4d"} stroke={INK} strokeWidth={1.8} />
      ))}
      <path d="M-86 -82 L86 -82 L70 -104 L-70 -104 Z" fill="#ffcf4d" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <rect x={-84} y={-14} width={168} height={18} rx={4} fill="#c58a52" stroke={INK} strokeWidth={2.4} />
      {/* goods */}
      {[["#ff6b5e", -62], ["#ffcf4d", -40], ["#5fd0a8", 40], ["#ff9a5a", 62]].map(([c, x], i) => (
        <g key={i} transform={`translate(${x} -18)`}>
          <circle cx={-5} cy={0} r={5} fill={c as string} stroke={INK} strokeWidth={1.4} />
          <circle cx={5} cy={0} r={5} fill={c as string} stroke={INK} strokeWidth={1.4} />
          <circle cx={0} cy={-6} r={5} fill={c as string} stroke={INK} strokeWidth={1.4} />
        </g>
      ))}
      {/* crates */}
      <rect x={86} y={-10} width={24} height={20} fill="#d9a66b" stroke={INK} strokeWidth={2} />
      <rect x={-112} y={-10} width={24} height={20} fill="#d9a66b" stroke={INK} strokeWidth={2} />
      <path d="M86 0 L110 0 M-112 0 L-88 0" stroke={INK} strokeWidth={1.4} />
    </g>
  );
}

function Hill({ night }: { night: number }) {
  return (
    <g>
      <ellipse cx={10} cy={40} rx={160} ry={90} fill="#8fd27a" stroke="#6eb35e" strokeWidth={3} />
      <ellipse cx={10} cy={30} rx={110} ry={58} fill="#9ddb86" stroke="#7cc06a" strokeWidth={2} />
      <ellipse cx={10} cy={20} rx={60} ry={30} fill="#aae391" />
      {/* telescope */}
      <g transform="translate(10 -12)">
        <path d="M-12 20 L0 -4 L12 20 M0 -4 L0 22" stroke={INK} strokeWidth={2.4} />
        <g transform="rotate(-28)">
          <rect x={-26} y={-12} width={52} height={14} rx={6} fill="#6b7cc4" stroke={INK} strokeWidth={2.2} />
          <rect x={20} y={-14} width={10} height={18} rx={3} fill="#ffcf4d" stroke={INK} strokeWidth={2} />
        </g>
      </g>
      {/* flag */}
      <g transform="translate(-80 10)">
        <rect x={-1.5} y={-40} width={3} height={40} fill="#8a5a3a" />
        <path d="M1.5 -40 L26 -32 L1.5 -24 Z" fill="#ff7a6b" stroke={INK} strokeWidth={1.6} />
      </g>
      {night > 0.3 && (
        <g fill="#fff7b0">
          {[[-60, -60], [70, -70], [110, -20], [-120, -20], [20, -90]].map(([sx, sy], i) => (
            <path key={i} className="twinkle" style={{ animationDelay: `${i * 0.4}s` }} transform={`translate(${sx} ${sy})`} d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z" />
          ))}
        </g>
      )}
      <Flower x={-50} y={60} c="#ffd54a" />
      <Flower x={70} y={70} c="#ff9ad5" />
      <Flower x={110} y={40} c="#fff" />
    </g>
  );
}

const ROADS: [string, string][] = [
  ["plaza", "homes"], ["plaza", "cafe"], ["plaza", "beach"], ["plaza", "pier"],
  ["plaza", "forest"], ["plaza", "market"], ["cafe", "hill"], ["homes", "cafe"], ["market", "beach"],
];

export const IslandArt = memo(function IslandArt({ night }: { night: number }) {
  const L = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));
  return (
    <g>
      <defs>
        <radialGradient id="sea" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#8ee0f0" />
          <stop offset="100%" stopColor="#58bde0" />
        </radialGradient>
        <pattern id="grassTex" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M8 12 l2 -5 l2 5 M28 30 l2 -5 l2 5" stroke="#86c96a" strokeWidth={1.6} fill="none" />
        </pattern>
      </defs>
      <rect x={-400} y={-300} width={MAP_W + 800} height={MAP_H + 600} fill="url(#sea)" />
      {/* waves */}
      <g opacity={0.6} stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round">
        {[[60, 60], [1120, 120], [40, 760], [1150, 720], [700, 805], [1160, 470], [30, 330], [480, 20]].map(([x, y], i) => (
          <path key={i} className={`wave ${["", "w2", "w3"][i % 3]}`} d={`M${x - 20} ${y} q10 -8 20 0 q10 8 20 0`} />
        ))}
      </g>
      {/* shallow + beach ring + grass */}
      <path d={ISLAND} fill="#a5e6f2" stroke="#a5e6f2" strokeWidth={90} strokeLinejoin="round" />
      <path d={ISLAND} fill="#f7e3b5" stroke="#f7e3b5" strokeWidth={44} strokeLinejoin="round" />
      <path d={ISLAND} fill="none" stroke="#fff" strokeWidth={52} strokeLinejoin="round" opacity={0.35} strokeDasharray="2 22" />
      <path d={ISLAND} fill="#a5dc7e" stroke="#8cc76c" strokeWidth={4} />
      <path d={ISLAND} fill="url(#grassTex)" />
      {/* roads */}
      <g fill="none" strokeLinecap="round">
        {ROADS.map(([a, b], i) => {
          const A = L[a], B = L[b];
          const mx = (A.x + B.x) / 2 + (i % 2 ? 30 : -30), my = (A.y + B.y) / 2 + (i % 3 ? 20 : -20);
          const d = `M${A.x} ${A.y + 50} Q${mx} ${my} ${B.x} ${B.y + 50}`;
          return (
            <g key={i}>
              <path d={d} stroke="#d9b87c" strokeWidth={30} />
              <path d={d} stroke="#ecd29c" strokeWidth={22} />
            </g>
          );
        })}
      </g>
      {/* scattered nature */}
      <Tree x={420} y={130} s={0.9} />
      <Tree x={780} y={110} s={1} c="#58b866" />
      <Tree x={760} y={300} s={0.85} />
      <Tree x={400} y={360} s={0.8} c="#58b866" />
      <Pine x={130} y={330} s={0.9} />
      <Pine x={160} y={640} s={1} />
      <Tree x={250} y={700} s={0.9} />
      <Tree x={640} y={700} s={0.85} c="#58b866" />
      <Pine x={1030} y={250} s={0.9} />
      <Bush x={500} y={520} />
      <Bush x={720} y={540} s={0.9} />
      <Bush x={330} y={560} s={0.8} />
      <Bush x={830} y={420} s={0.9} />
      <Rock x={980} y={520} s={1.2} />
      <Rock x={560} y={260} />
      {[[470, 480], [740, 470], [360, 300], [820, 240], [520, 740], [700, 620], [300, 380], [190, 560]].map(([fx, fy], i) => (
        <Flower key={i} x={fx} y={fy} c={["#ff9ad5", "#ffd54a", "#fff", "#ff7a6b"][i % 4]} />
      ))}
      {/* locations */}
      <g transform={`translate(${L.hill.x} ${L.hill.y})`}><Hill night={night} /></g>
      <g transform={`translate(${L.homes.x} ${L.homes.y})`}><Homes night={night} /></g>
      <g transform={`translate(${L.cafe.x} ${L.cafe.y})`}><Cafe night={night} /></g>
      <g transform={`translate(${L.plaza.x} ${L.plaza.y})`}><Plaza night={night} /></g>
      <g transform={`translate(${L.beach.x} ${L.beach.y})`}><Beach /></g>
      <g transform={`translate(${L.pier.x} ${L.pier.y})`}><Pier night={night} /></g>
      <g transform={`translate(${L.forest.x} ${L.forest.y})`}><Forest /></g>
      <g transform={`translate(${L.market.x} ${L.market.y})`}><Market /></g>
    </g>
  );
});

export const SIGN_POS: Record<string, [number, number]> = {
  homes: [0, -118], cafe: [-150, -40], plaza: [0, -108], beach: [-20, -110], pier: [0, -60], forest: [0, -150], market: [0, -132], hill: [10, -60],
};

export function Sky({ night }: { night: number }) {
  return (
    <g pointerEvents="none">
      <g className="cloud" opacity={0.85 * (1 - night * 0.6)}>
        <path d="M100 80 c0 -20 30 -26 40 -12 c10 -18 44 -10 40 10 c18 0 18 22 0 22 l-74 0 c-18 0 -18 -20 -6 -20 z" fill="#fff" />
      </g>
      <g className="cloud c2" opacity={0.7 * (1 - night * 0.6)}>
        <path d="M300 230 c0 -16 24 -20 32 -10 c8 -14 36 -8 32 8 c14 0 14 18 0 18 l-60 0 c-14 0 -14 -16 -4 -16 z" fill="#fff" />
      </g>
      <g className="cloud c3" opacity={0.8 * (1 - night * 0.6)}>
        <path d="M500 560 c0 -20 30 -26 40 -12 c10 -18 44 -10 40 10 c18 0 18 22 0 22 l-74 0 c-18 0 -18 -20 -6 -20 z" fill="#fff" />
      </g>
      {night < 0.6 && (
        <>
          <g className="gull"><path className="flap" d="M0 0 q8 -8 16 0 q8 -8 16 0" stroke="#fff" strokeWidth={3} fill="none" transform="translate(0 140)" /></g>
          <g className="gull g2"><path className="flap" d="M0 0 q6 -6 12 0 q6 -6 12 0" stroke="#fff" strokeWidth={2.6} fill="none" transform="translate(0 420)" /></g>
        </>
      )}
    </g>
  );
}

/** warm light glows drawn above the night overlay */
export function NightLights({ night }: { night: number }) {
  if (night < 0.3) return null;
  const L = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));
  const houses: [number, number, number][] = [[-120, 20, 1], [-40, 6, 1.05], [44, 14, 1], [124, 24, 0.95], [-86, -56, 0.85], [4, -64, 0.85], [88, -54, 0.85]];
  const pts: [number, number, number][] = [];
  for (const [hx, hy, sc] of houses) {
    pts.push([L.homes.x + hx + 17 * sc, L.homes.y + hy - 24 * sc, 16]);
    pts.push([L.homes.x + hx - 18 * sc, L.homes.y + hy - 24 * sc, 12]);
  }
  pts.push([L.cafe.x - 50, L.cafe.y - 23, 34], [L.cafe.x + 50, L.cafe.y - 23, 34]);
  pts.push([L.plaza.x - 150, L.plaza.y - 26, 30], [L.plaza.x + 150, L.plaza.y - 26, 30]);
  pts.push([L.pier.x + 150, L.pier.y - 87, 40]);
  pts.push([L.market.x, L.market.y - 34, 26]);
  const a = Math.min(1, (night - 0.3) / 0.5);
  return (
    <g pointerEvents="none" style={{ mixBlendMode: "screen" }} opacity={a}>
      <defs>
        <radialGradient id="glow">
          <stop offset="0%" stopColor="#ffe9a0" stopOpacity={0.95} />
          <stop offset="45%" stopColor="#ffd36b" stopOpacity={0.45} />
          <stop offset="100%" stopColor="#ffb347" stopOpacity={0} />
        </radialGradient>
      </defs>
      {pts.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="url(#glow)" className={i % 5 === 0 ? "twinkle" : undefined} style={i % 5 === 0 ? { animationDuration: "5s" } : undefined} />)}
    </g>
  );
}
