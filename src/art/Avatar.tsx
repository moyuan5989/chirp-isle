import { useId, type ReactNode } from "react";
import type { Look, Emotion, StageAction, BodyShape } from "../../shared/types";
import { shade, ink } from "./color";
import { SvgIcon } from "./Icons";

// Local coordinate box: x 0..100, y 0..110, feet at ~y=100.
interface ShapeGeo {
  path: string;
  top: number; // y of head top (hair anchor)
  topW: number; // width of head near the top
  faceY: number; // eye line
  eyeDX: number; // half distance between eyes
  sideX: number; // half body width at arm height
  armY: number;
}

const SHAPES: Record<BodyShape, ShapeGeo> = {
  round: {
    path: "M50 24 C74 24 89 41 89 63 C89 85 74 99 50 99 C26 99 11 85 11 63 C11 41 26 24 50 24 Z",
    top: 24, topW: 66, faceY: 56, eyeDX: 14, sideX: 39, armY: 72,
  },
  bean: {
    path: "M50 13 C70 13 82 30 82 54 C82 82 70 99 50 99 C30 99 18 82 18 54 C18 30 30 13 50 13 Z",
    top: 13, topW: 56, faceY: 47, eyeDX: 12, sideX: 32, armY: 68,
  },
  pear: {
    path: "M50 22 C66 22 74 36 76 52 C80 62 90 72 88 84 C86 96 70 100 50 100 C30 100 14 96 12 84 C10 72 20 62 24 52 C26 36 34 22 50 22 Z",
    top: 22, topW: 50, faceY: 50, eyeDX: 12, sideX: 36, armY: 74,
  },
  square: {
    path: "M36 25 L64 25 C80 25 88 33 88 49 L88 79 C88 93 80 99 66 99 L34 99 C20 99 12 93 12 79 L12 49 C12 33 20 25 36 25 Z",
    top: 25, topW: 70, faceY: 55, eyeDX: 15, sideX: 38, armY: 72,
  },
  drop: {
    path: "M50 12 C56 26 70 34 80 48 C88 60 88 74 84 84 C78 96 64 100 50 100 C36 100 22 96 16 84 C12 74 12 60 20 48 C30 34 44 26 50 12 Z",
    top: 26, topW: 50, faceY: 60, eyeDX: 13, sideX: 35, armY: 76,
  },
};

const DARK = "#3b2a2a";

export interface AvatarProps {
  look: Look;
  emotion?: Emotion;
  action?: StageAction | null;
  asleep?: boolean;
  facing?: 1 | -1;
  idle?: boolean;
  walking?: boolean;
  actionKey?: number | string; // change to retrigger action animation
}

function Eyes({ g, look, emotion, asleep }: { g: ShapeGeo; look: Look; emotion: Emotion; asleep?: boolean }) {
  const y = g.faceY;
  const L = 50 - g.eyeDX;
  const R = 50 + g.eyeDX;
  const arc = (x: number, up = true) => (
    <path d={up ? `M${x - 5} ${y + 1.5} Q${x} ${y - 5} ${x + 5} ${y + 1.5}` : `M${x - 5} ${y - 1.5} Q${x} ${y + 4.5} ${x + 5} ${y - 1.5}`}
      stroke={DARK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
  );
  if (asleep || emotion === "sleepy") return <>{arc(L, false)}{arc(R, false)}</>;
  switch (emotion) {
    case "happy":
    case "laugh":
      return <>{arc(L)}{arc(R)}</>;
    case "love":
      return <>{[L, R].map((x) => (
        <path key={x} d={`M${x} ${y + 4} C${x - 7} ${y - 1} ${x - 4} ${y - 7} ${x} ${y - 3} C${x + 4} ${y - 7} ${x + 7} ${y - 1} ${x} ${y + 4} Z`} fill="#ff4f7b" stroke="#c22d55" strokeWidth={0.8} />
      ))}</>;
    case "dizzy":
      return <>{[L, R].map((x) => (
        <path key={x} d={`M${x} ${y} m-1 0 a1 1 0 1 1 2 0 a2.5 2.5 0 1 1 -5 0 a4 4 0 1 1 8 0`} stroke={DARK} strokeWidth={1.6} fill="none" />
      ))}</>;
    case "surprised":
      return <>{[L, R].map((x) => (
        <g key={x}><circle cx={x} cy={y} r={5.2} fill="#fff" stroke={DARK} strokeWidth={1.6} /><circle cx={x} cy={y} r={1.9} fill={DARK} /></g>
      ))}</>;
    case "smug":
      return <>{[L, R].map((x) => (
        <g key={x}><path d={`M${x - 5} ${y - 1} L${x + 5} ${y - 1}`} stroke={DARK} strokeWidth={2.4} strokeLinecap="round" /><path d={`M${x - 4} ${y - 1} Q${x} ${y + 4} ${x + 4} ${y - 1}`} fill={DARK} /></g>
      ))}</>;
    case "angry":
    case "determined":
      return <>{[L, R].map((x) => <ellipse key={x} cx={x} cy={y + 0.5} rx={3.2} ry={3.6} fill={DARK} />)}</>;
    case "cry":
      return <>{arc(L, false)}{arc(R, false)}</>;
    case "thinking":
      return <>{[L, R].map((x) => <g key={x}><ellipse cx={x} cy={y} rx={3.6} ry={4.2} fill={DARK} /><circle cx={x + 1.5} cy={y - 2} r={1.3} fill="#fff" /></g>)}</>;
  }
  // neutral / sad / shy / nervous: base style
  const sad = emotion === "sad";
  switch (look.eyes) {
    case "dot":
      return <>{[L, R].map((x) => <circle key={x} cx={x} cy={y + (sad ? 1 : 0)} r={3.3} fill={DARK} />)}</>;
    case "shiny":
      return <>{[L, R].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={5} ry={6.4} fill={DARK} />
          <circle cx={x + 1.8} cy={y - 2.4} r={2} fill="#fff" />
          <circle cx={x - 1.6} cy={y + 2.4} r={1} fill="#fff" opacity={0.8} />
        </g>
      ))}</>;
    case "sleepy":
      return <>{[L, R].map((x) => (
        <g key={x}><path d={`M${x - 5} ${y} Q${x} ${y + 5} ${x + 5} ${y}`} fill={DARK} /><path d={`M${x - 5.5} ${y} L${x + 5.5} ${y}`} stroke={DARK} strokeWidth={2} strokeLinecap="round" /></g>
      ))}</>;
    case "smile":
      return sad ? <>{arc(L, false)}{arc(R, false)}</> : <>{arc(L)}{arc(R)}</>;
    case "wide":
      return <>{[L, R].map((x) => (
        <g key={x}><circle cx={x} cy={y} r={6} fill="#fff" stroke={DARK} strokeWidth={1.4} /><circle cx={x + (emotion === "shy" ? -1.5 : 0.5)} cy={y + (emotion === "shy" ? 2 : 0.8)} r={3} fill={DARK} /><circle cx={x + 1.6} cy={y - 0.6} r={1} fill="#fff" /></g>
      ))}</>;
  }
}

function Brows({ g, look, emotion }: { g: ShapeGeo; look: Look; emotion: Emotion }) {
  const y = g.faceY - 9;
  const L = 50 - g.eyeDX;
  const R = 50 + g.eyeDX;
  const w = look.brows === "thick" ? 3.2 : 2;
  let tilt = 0; // + = inner side down (angry)
  if (emotion === "angry" || emotion === "determined") tilt = 4;
  else if (emotion === "sad" || emotion === "cry" || emotion === "nervous" || look.brows === "worried") tilt = -3.2;
  else if (emotion === "surprised") tilt = -1;
  if (look.brows === "none" && tilt === 0) return null;
  const dy = emotion === "surprised" ? -3 : 0;
  const width = look.brows === "none" ? 2 : w;
  return (
    <g stroke={DARK} strokeWidth={width} strokeLinecap="round" fill="none">
      <path d={`M${L - 5} ${y + dy - tilt / 2} L${L + 4} ${y + dy + tilt / 2}`} />
      <path d={`M${R + 5} ${y + dy - tilt / 2} L${R - 4} ${y + dy + tilt / 2}`} />
    </g>
  );
}

function Mouth({ g, emotion, look }: { g: ShapeGeo; emotion: Emotion; look: Look }) {
  const y = g.faceY + 12 + (look.accessory === "mustache" ? 3 : 0);
  const s = { stroke: DARK, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (emotion) {
    case "happy":
      return <path d={`M44 ${y - 1} Q50 ${y + 8} 56 ${y - 1} Z`} fill="#7a2e2e" stroke={DARK} strokeWidth={1.6} strokeLinejoin="round" />;
    case "laugh":
      return (
        <g>
          <path d={`M41 ${y - 2} Q50 ${y + 12} 59 ${y - 2} Z`} fill="#7a2e2e" stroke={DARK} strokeWidth={1.6} strokeLinejoin="round" />
          <path d={`M46 ${y + 4.5} Q50 ${y + 2} 54 ${y + 4.5} Q50 ${y + 8} 46 ${y + 4.5} Z`} fill="#ff8a8a" />
        </g>
      );
    case "sad":
      return <path d={`M45 ${y + 3} Q50 ${y - 2} 55 ${y + 3}`} {...s} />;
    case "cry":
      return <path d={`M43 ${y + 4} Q46 ${y - 2} 50 ${y + 1} Q54 ${y - 2} 57 ${y + 4} Q50 ${y + 7} 43 ${y + 4} Z`} fill="#7a2e2e" stroke={DARK} strokeWidth={1.4} />;
    case "angry":
      return <path d={`M43 ${y + 2} L46 ${y - 1} L49 ${y + 2} L52 ${y - 1} L55 ${y + 2} L57 ${y}`} {...s} />;
    case "surprised":
      return <ellipse cx={50} cy={y + 1} rx={3.4} ry={4.4} fill="#7a2e2e" stroke={DARK} strokeWidth={1.6} />;
    case "love":
      return <path d={`M43 ${y} Q46.5 ${y + 4} 50 ${y} Q53.5 ${y + 4} 57 ${y}`} {...s} />;
    case "shy":
      return <path d={`M46 ${y + 1} Q48 ${y - 1} 50 ${y + 1} Q52 ${y + 3} 54 ${y + 1}`} {...s} strokeWidth={1.8} />;
    case "smug":
      return <path d={`M45 ${y + 1} Q52 ${y + 3} 57 ${y - 3}`} {...s} />;
    case "nervous":
    case "dizzy":
      return <path d={`M43 ${y + 1} Q45 ${y - 2} 47 ${y + 1} Q49 ${y + 4} 51 ${y + 1} Q53 ${y - 2} 55 ${y + 1} Q56 ${y + 2} 57 ${y + 1}`} {...s} strokeWidth={1.8} />;
    case "sleepy":
      return <ellipse cx={50} cy={y + 1} rx={2} ry={2.4} fill="#7a2e2e" />;
    case "thinking":
      return <path d={`M46 ${y + 1} L54 ${y}`} {...s} />;
    case "determined":
      return <path d={`M44 ${y + 1} Q50 ${y - 1} 56 ${y + 1}`} {...s} strokeWidth={2.6} />;
    default:
      return <path d={`M45 ${y} Q50 ${y + 4} 55 ${y}`} {...s} />;
  }
}

function HairBack({ look, g }: { look: Look; g: ShapeGeo }) {
  const c = look.hairColor;
  const o = ink(c);
  const T = g.top;
  const W = g.topW;
  if (look.hair === "long") {
    return <path d={`M${50 - W / 2 - 6} ${T + 22} C${50 - W / 2 - 10} ${T - 6} ${50 + W / 2 + 10} ${T - 6} ${50 + W / 2 + 6} ${T + 22} L${50 + W / 2 + 10} ${T + 58} Q${50 + W / 2} ${T + 64} ${50 + W / 2 - 4} ${T + 56} L${50 - W / 2 + 4} ${T + 56} Q${50 - W / 2} ${T + 64} ${50 - W / 2 - 10} ${T + 58} Z`}
      fill={c} stroke={o} strokeWidth={2.2} strokeLinejoin="round" />;
  }
  if (look.hair === "afro") {
    return <g fill={c} stroke={o} strokeWidth={2.2}>
      {[[-22, 6], [-12, -6], [2, -10], [16, -5], [24, 7], [-26, 18], [28, 19]].map(([dx, dy], i) => (
        <circle key={i} cx={50 + dx} cy={T + 8 + dy} r={13} />
      ))}
    </g>;
  }
  return null;
}

function Hair({ look, g }: { look: Look; g: ShapeGeo }) {
  const c = look.hairColor;
  const o = ink(c);
  const T = g.top;
  const W = g.topW;
  const st = { fill: c, stroke: o, strokeWidth: 2.2, strokeLinejoin: "round" as const };
  const hl = shade(c, 0.35);
  switch (look.hair) {
    case "tuft":
      return <path d={`M50 ${T + 2} C44 ${T - 10} 54 ${T - 18} 60 ${T - 12} C54 ${T - 12} 52 ${T - 6} 55 ${T}`} {...st} />;
    case "sprout":
      return (
        <g>
          <path d={`M50 ${T + 1} Q51 ${T - 8} 50 ${T - 12}`} stroke="#4c8a3a" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <path d={`M50 ${T - 11} C42 ${T - 22} 32 ${T - 14} 36 ${T - 8} C42 ${T - 6} 47 ${T - 8} 50 ${T - 11} Z`} fill="#7ccf5a" stroke="#3f7a30" strokeWidth={1.8} />
          <path d={`M50 ${T - 11} C58 ${T - 24} 70 ${T - 16} 65 ${T - 9} C59 ${T - 6} 53 ${T - 8} 50 ${T - 11} Z`} fill="#94dd6c" stroke="#3f7a30" strokeWidth={1.8} />
        </g>
      );
    case "bowl":
      return (
        <g>
          <path d={`M${50 - W / 2 - 3} ${T + 22} C${50 - W / 2 - 4} ${T - 6} ${50 + W / 2 + 4} ${T - 6} ${50 + W / 2 + 3} ${T + 22} L${50 + W / 2 - 4} ${T + 21} L${50 + W / 4} ${T + 16} L${50} ${T + 19} L${50 - W / 4} ${T + 15} L${50 - W / 2 + 4} ${T + 21} Z`} {...st} />
          <path d={`M${50 - W / 4} ${T + 4} Q${50} ${T - 2} ${50 + W / 5} ${T + 3}`} stroke={hl} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </g>
      );
    case "spiky":
      return <path d={`M${50 - W / 2} ${T + 14} L${50 - W / 2 + 2} ${T - 2} L${50 - W / 4} ${T + 6} L${50 - W / 8} ${T - 12} L${50 + 2} ${T + 3} L${50 + W / 6} ${T - 13} L${50 + W / 4 + 2} ${T + 4} L${50 + W / 2 - 1} ${T - 4} L${50 + W / 2 + 1} ${T + 14} Q${50} ${T + 6} ${50 - W / 2} ${T + 14} Z`} {...st} />;
    case "bun":
      return (
        <g>
          <circle cx={50} cy={T - 7} r={10} {...st} />
          <path d={`M${50 - W / 2 + 2} ${T + 14} C${50 - W / 2} ${T - 2} ${50 + W / 2} ${T - 2} ${50 + W / 2 - 2} ${T + 14} Q50 ${T + 7} ${50 - W / 2 + 2} ${T + 14} Z`} {...st} />
          <rect x={44} y={T - 1.5} width={12} height={4} rx={2} fill="#ff7a6b" stroke={o} strokeWidth={1.2} />
        </g>
      );
    case "pigtails":
      return (
        <g>
          <circle cx={50 - W / 2 - 6} cy={T + 12} r={9} {...st} />
          <circle cx={50 + W / 2 + 6} cy={T + 12} r={9} {...st} />
          <path d={`M${50 - W / 2 + 1} ${T + 15} C${50 - W / 2} ${T - 4} ${50 + W / 2} ${T - 4} ${50 + W / 2 - 1} ${T + 15} Q${50 + W / 4} ${T + 6} ${50} ${T + 11} Q${50 - W / 4} ${T + 6} ${50 - W / 2 + 1} ${T + 15} Z`} {...st} />
          <circle cx={50 - W / 2 - 1} cy={T + 7} r={3} fill="#ffcf4d" stroke={o} strokeWidth={1} />
          <circle cx={50 + W / 2 + 1} cy={T + 7} r={3} fill="#ffcf4d" stroke={o} strokeWidth={1} />
        </g>
      );
    case "long":
      return <path d={`M${50 - W / 2 - 4} ${T + 24} C${50 - W / 2 - 6} ${T - 6} ${50 + W / 2 + 6} ${T - 6} ${50 + W / 2 + 4} ${T + 24} Q${50 + W / 3} ${T + 8} ${50 + 4} ${T + 13} Q${50 - W / 3} ${T + 6} ${50 - W / 2 - 4} ${T + 24} Z`} {...st} />;
    case "afro":
      return <path d={`M${50 - W / 2} ${T + 14} Q50 ${T + 2} ${50 + W / 2} ${T + 14}`} stroke={o} strokeWidth={2} fill="none" />;
    case "beanie":
      return (
        <g>
          <path d={`M${50 - W / 2 - 2} ${T + 14} C${50 - W / 2 - 2} ${T - 12} ${50 + W / 2 + 2} ${T - 12} ${50 + W / 2 + 2} ${T + 14} Z`} {...st} />
          <rect x={50 - W / 2 - 4} y={T + 9} width={W + 8} height={9} rx={4.5} fill={shade(c, -0.15)} stroke={o} strokeWidth={2} />
          {[-3, -1, 1, 3].map((k) => <path key={k} d={`M${50 + k * (W / 9)} ${T + 10} L${50 + k * (W / 9)} ${T + 17}`} stroke={o} strokeWidth={1} opacity={0.5} />)}
          <circle cx={50} cy={T - 9} r={6} fill="#fff" stroke={o} strokeWidth={1.8} />
        </g>
      );
    case "cap":
      return (
        <g>
          <path d={`M${50 - W / 2} ${T + 14} C${50 - W / 2} ${T - 8} ${50 + W / 2} ${T - 8} ${50 + W / 2} ${T + 14} Z`} {...st} />
          <path d={`M${50 + W / 2 - 6} ${T + 13} Q${50 + W / 2 + 20} ${T + 10} ${50 + W / 2 + 22} ${T + 17} Q${50 + W / 2 + 6} ${T + 19} ${50 + W / 2 - 8} ${T + 17} Z`} fill={shade(c, -0.15)} stroke={o} strokeWidth={2} />
          <circle cx={50} cy={T - 4} r={2.4} fill={o} />
        </g>
      );
    case "catears":
      return (
        <g {...st}>
          <path d={`M${50 - W / 2 + 4} ${T + 10} L${50 - W / 2 + 2} ${T - 12} L${50 - W / 6} ${T + 2} Z`} />
          <path d={`M${50 + W / 2 - 4} ${T + 10} L${50 + W / 2 - 2} ${T - 12} L${50 + W / 6} ${T + 2} Z`} />
          <path d={`M${50 - W / 2 + 6} ${T + 4} L${50 - W / 2 + 5} ${T - 5} L${50 - W / 4} ${T + 1} Z`} fill="#ffb3c7" stroke="none" />
          <path d={`M${50 + W / 2 - 6} ${T + 4} L${50 + W / 2 - 5} ${T - 5} L${50 + W / 4} ${T + 1} Z`} fill="#ffb3c7" stroke="none" />
        </g>
      );
    case "bow":
      return (
        <g transform={`translate(${50 + W / 4} ${T + 2}) rotate(15)`}>
          <path d="M0 0 L-13 -8 L-13 8 Z" {...st} />
          <path d="M0 0 L13 -8 L13 8 Z" {...st} />
          <circle cx={0} cy={0} r={4} {...st} />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d={`M${50 - 14} ${T + 4} L${50 - 16} ${T - 12} L${50 - 7} ${T - 4} L50 ${T - 15} L${50 + 7} ${T - 4} L${50 + 16} ${T - 12} L${50 + 14} ${T + 4} Z`} fill="#ffcf4d" stroke="#b8860b" strokeWidth={2} strokeLinejoin="round" />
          <circle cx={50} cy={T - 2} r={2.4} fill="#ff4f7b" />
        </g>
      );
    case "chef":
      return (
        <g>
          <rect x={50 - W / 3} y={T - 4} width={(W / 3) * 2} height={12} rx={2} fill="#fff" stroke="#9a8f8f" strokeWidth={2} />
          {[-12, 0, 12].map((dx, i) => <circle key={i} cx={50 + dx} cy={T - 12 - (i === 1 ? 4 : 0)} r={11} fill="#fff" stroke="#9a8f8f" strokeWidth={2} />)}
          <rect x={50 - W / 3 + 1} y={T - 9} width={(W / 3) * 2 - 2} height={9} fill="#fff" />
        </g>
      );
    case "side":
      return <path d={`M${50 - W / 2 - 2} ${T + 20} C${50 - W / 2 - 4} ${T - 6} ${50 + W / 2 + 4} ${T - 8} ${50 + W / 2 + 2} ${T + 16} Q${50 + W / 6} ${T + 4} ${50 - W / 4} ${T + 18} Q${50 - W / 2 + 2} ${T + 12} ${50 - W / 2 - 2} ${T + 20} Z`} {...st} />;
    default:
      return null;
  }
}

function Accessory({ look, g }: { look: Look; g: ShapeGeo }) {
  const y = g.faceY;
  const L = 50 - g.eyeDX;
  const R = 50 + g.eyeDX;
  switch (look.accessory) {
    case "glasses":
      return (
        <g stroke="#3b2a2a" strokeWidth={1.8} fill="rgba(255,255,255,0.25)">
          <circle cx={L} cy={y} r={7.2} /><circle cx={R} cy={y} r={7.2} />
          <path d={`M${L + 7} ${y - 1} Q50 ${y - 4} ${R - 7} ${y - 1}`} fill="none" />
        </g>
      );
    case "sunglasses":
      return (
        <g>
          <rect x={L - 8} y={y - 5.5} width={15} height={10} rx={4} fill="#2b2b3a" stroke="#111" strokeWidth={1.4} />
          <rect x={R - 7} y={y - 5.5} width={15} height={10} rx={4} fill="#2b2b3a" stroke="#111" strokeWidth={1.4} />
          <path d={`M${L + 7} ${y - 2} L${R - 7} ${y - 2}`} stroke="#111" strokeWidth={1.8} />
          <path d={`M${L - 5} ${y - 3} l4 0`} stroke="#fff" strokeWidth={1.4} opacity={0.7} />
          <path d={`M${R - 4} ${y - 3} l4 0`} stroke="#fff" strokeWidth={1.4} opacity={0.7} />
        </g>
      );
    case "monocle":
      return (
        <g>
          <circle cx={R} cy={y} r={7.5} fill="rgba(255,255,255,0.25)" stroke="#b8860b" strokeWidth={2} />
          <path d={`M${R + 6} ${y + 5} Q${R + 10} ${y + 18} ${R + 4} ${y + 26}`} stroke="#b8860b" strokeWidth={1.2} fill="none" />
        </g>
      );
    case "bandaid":
      return (
        <g transform={`translate(${R + 6} ${y + 7}) rotate(-20)`}>
          <rect x={-7} y={-3} width={14} height={6} rx={3} fill="#f7c59f" stroke="#c48b63" strokeWidth={1} />
          <rect x={-2.5} y={-3} width={5} height={6} fill="#e9b088" />
        </g>
      );
    case "mustache":
      return <path d={`M50 ${y + 9} C46 ${y + 6} 40 ${y + 7} 38 ${y + 11} C42 ${y + 10} 45 ${y + 12} 50 ${y + 10} C55 ${y + 12} 58 ${y + 10} 62 ${y + 11} C60 ${y + 7} 54 ${y + 6} 50 ${y + 9} Z`} fill="#4a3a3a" stroke="#2a1f1f" strokeWidth={1} />;
    case "freckles":
      return (
        <g fill="#b9764f" opacity={0.75}>
          {[[-1, 0], [-4, 3], [2, 3]].map(([dx, dy], i) => <circle key={"l" + i} cx={L - 4 + dx} cy={y + 8 + dy} r={0.9} />)}
          {[[1, 0], [4, 3], [-2, 3]].map(([dx, dy], i) => <circle key={"r" + i} cx={R + 4 + dx} cy={y + 8 + dy} r={0.9} />)}
        </g>
      );
    case "flower":
      return (
        <g transform={`translate(${50 - g.topW / 2 + 4} ${g.top + 8})`}>
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-5} rx={3.4} ry={5} fill="#ff9ad5" stroke="#d1609b" strokeWidth={0.8} transform={`rotate(${a})`} />)}
          <circle r={3} fill="#ffcf4d" />
        </g>
      );
    default:
      return null;
  }
}

function Front({ look, g }: { look: Look; g: ShapeGeo }) {
  // accessories drawn over hair
  if (look.accessory === "headphones") {
    const T = g.top;
    const W = g.topW;
    return (
      <g>
        <path d={`M${50 - W / 2 - 3} ${T + 20} C${50 - W / 2 - 4} ${T - 10} ${50 + W / 2 + 4} ${T - 10} ${50 + W / 2 + 3} ${T + 20}`} stroke="#3b3b5c" strokeWidth={3.4} fill="none" />
        <rect x={50 - W / 2 - 9} y={T + 14} width={11} height={16} rx={5} fill="#ff7a6b" stroke="#3b3b5c" strokeWidth={2} />
        <rect x={50 + W / 2 - 2} y={T + 14} width={11} height={16} rx={5} fill="#ff7a6b" stroke="#3b3b5c" strokeWidth={2} />
      </g>
    );
  }
  if (look.accessory === "scarf") {
    const y = g.faceY + 24;
    return (
      <g>
        <path d={`M${50 - g.sideX + 4} ${y} Q50 ${y + 9} ${50 + g.sideX - 4} ${y} L${50 + g.sideX - 5} ${y + 8} Q50 ${y + 17} ${50 - g.sideX + 5} ${y + 8} Z`} fill="#ff7a6b" stroke="#a8423a" strokeWidth={1.6} />
        <path d={`M${50 + 10} ${y + 10} L${50 + 16} ${y + 26} L${50 + 24} ${y + 22} L${50 + 18} ${y + 8} Z`} fill="#ff7a6b" stroke="#a8423a" strokeWidth={1.6} />
      </g>
    );
  }
  return null;
}

function Effects({ g, emotion, action, asleep }: { g: ShapeGeo; emotion: Emotion; action?: StageAction | null; asleep?: boolean }) {
  const out: ReactNode[] = [];
  const top = g.top;
  if (emotion === "angry" || action === "anger") {
    out.push(
      <g key="anger" transform={`translate(80 ${top + 4})`}>
        <g className="fx-pop">
          <path d="M-6 -2 Q-2 -2 -2 -6 M2 -6 Q2 -2 6 -2 M6 2 Q2 2 2 6 M-2 6 Q-2 2 -6 2" stroke="#e8364f" strokeWidth={2.8} fill="none" strokeLinecap="round" />
        </g>
      </g>,
    );
  }
  if (emotion === "nervous" || action === "sweat") {
    out.push(<path key="sweat" className="fx-drip" d={`M80 ${top + 6} C76 ${top + 14} 78 ${top + 18} 81 ${top + 18} C84 ${top + 18} 85 ${top + 14} 80 ${top + 6} Z`} fill="#8fd3ff" stroke="#3a8cc4" strokeWidth={1.2} />);
  }
  if (emotion === "cry") {
    out.push(
      <g key="tears" fill="#8fd3ff" opacity={0.9}>
        <path className="fx-tear" d={`M${50 - g.eyeDX - 2} ${g.faceY + 3} q-2 8 0 16 q3 -8 0 -16 Z`} />
        <path className="fx-tear fx-tear2" d={`M${50 + g.eyeDX + 2} ${g.faceY + 3} q2 8 0 16 q-3 -8 0 -16 Z`} />
      </g>,
    );
  }
  if (emotion === "sad") {
    out.push(<path key="gloom" d={`M30 ${top - 6} L30 ${top - 14} M38 ${top - 9} L38 ${top - 17} M46 ${top - 7} L46 ${top - 15}`} stroke="#7a8cc4" strokeWidth={1.6} opacity={0.6} strokeLinecap="round" />);
  }
  if (emotion === "love" || action === "heart") {
    out.push(
      <g key="hearts" className="fx-float">
        {[[72, top - 4, 1], [84, top + 8, 0.7], [64, top - 14, 0.55]].map(([x, y, s], i) => (
          <path key={i} transform={`translate(${x} ${y}) scale(${s})`} d="M0 6 C-9 0 -6 -8 0 -4 C6 -8 9 0 0 6 Z" fill="#ff4f7b" stroke="#c22d55" strokeWidth={1} />
        ))}
      </g>,
    );
  }
  if (action === "sparkle" || emotion === "determined") {
    out.push(
      <g key="sparkle" className="fx-twinkle" fill="#ffcf4d" stroke="#d99a00" strokeWidth={0.8}>
        <path transform={`translate(16 ${top + 4})`} d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" />
        <path transform={`translate(86 ${top + 22}) scale(0.7)`} d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" />
      </g>,
    );
  }
  if (emotion === "thinking" || action === "think") {
    out.push(<text key="q" className="fx-bob" x={80} y={top + 2} fontSize={18} fontWeight={800} fill="#6b5cff" stroke="#fff" strokeWidth={0.8}>?</text>);
  }
  if (emotion === "surprised") {
    out.push(<text key="ex" className="fx-pop" x={78} y={top + 4} fontSize={20} fontWeight={900} fill="#ff7a6b" stroke="#fff" strokeWidth={0.8}>!</text>);
  }
  if (emotion === "dizzy") {
    out.push(
      <g key="dizzy" className="fx-orbit">
        {[0, 120, 240].map((a) => <SvgIcon key={a} name="star" x={50 + 18 * Math.cos((a * Math.PI) / 180)} y={top - 5 + 6 * Math.sin((a * Math.PI) / 180)} size={10} />)}
      </g>,
    );
  }
  if (asleep || emotion === "sleepy") {
    out.push(
      <g key="z" className="fx-zzz" fill="#6b7cc4" fontWeight={800}>
        <text x={74} y={top + 2} fontSize={11}>z</text>
        <text x={82} y={top - 8} fontSize={14}>Z</text>
      </g>,
    );
  }
  return <>{out}</>;
}

/** The character drawn in its 100x110 local box. */
export function AvatarG({ look, emotion = "neutral", action, asleep, facing = 1, idle = true, walking, actionKey }: AvatarProps) {
  const rid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const g = SHAPES[look.shape] ?? SHAPES.round;
  const body = look.color;
  const out = ink(body);
  const showBlush = look.blush || emotion === "shy" || emotion === "love" || emotion === "laugh";
  const actCls = action && action !== "none" ? `act-${action}` : "";
  return (
    <g className={`avatar ${idle ? "idle" : ""} ${walking ? "walking" : ""}`}>
      <ellipse cx={50} cy={101} rx={28} ry={5} fill="rgba(40,30,30,0.18)" />
      <g key={String(actionKey ?? "")} className={`avatar-act ${actCls}`}>
        <g transform={facing === -1 ? "translate(100 0) scale(-1 1)" : undefined}>
        <g className="avatar-body">
          <defs>
            <radialGradient id={`b${rid}`} cx="38%" cy="30%" r="75%">
              <stop offset="0%" stopColor={shade(body, 0.45)} />
              <stop offset="55%" stopColor={body} />
              <stop offset="100%" stopColor={shade(body, -0.12)} />
            </radialGradient>
          </defs>
          {/* feet */}
          <ellipse className="foot foot-l" cx={37} cy={98} rx={9} ry={5} fill={shade(body, -0.18)} stroke={out} strokeWidth={2} />
          <ellipse className="foot foot-r" cx={63} cy={98} rx={9} ry={5} fill={shade(body, -0.18)} stroke={out} strokeWidth={2} />
          <HairBack look={look} g={g} />
          {/* arms */}
          <ellipse className="arm arm-l" cx={50 - g.sideX} cy={g.armY} rx={6} ry={9} fill={body} stroke={out} strokeWidth={2.2} style={{ transformOrigin: `${50 - g.sideX + 2}px ${g.armY - 6}px` }} />
          <ellipse className="arm arm-r" cx={50 + g.sideX} cy={g.armY} rx={6} ry={9} fill={body} stroke={out} strokeWidth={2.2} style={{ transformOrigin: `${50 + g.sideX - 2}px ${g.armY - 6}px` }} />
          {/* body */}
          <path d={g.path} fill={`url(#b${rid})`} stroke={out} strokeWidth={2.6} strokeLinejoin="round" />
          {look.belly && <ellipse cx={50} cy={84} rx={g.sideX * 0.55} ry={10} fill={shade(body, 0.5)} opacity={0.85} />}
          <ellipse cx={36} cy={g.top + 12} rx={7} ry={4} fill="#fff" opacity={0.35} transform={`rotate(-25 36 ${g.top + 12})`} />
          {showBlush && (
            <g fill="#ff7a8a" opacity={emotion === "shy" || emotion === "love" ? 0.75 : 0.45}>
              <ellipse cx={50 - g.eyeDX - 7} cy={g.faceY + 8} rx={6} ry={3.4} />
              <ellipse cx={50 + g.eyeDX + 7} cy={g.faceY + 8} rx={6} ry={3.4} />
            </g>
          )}
          <Brows g={g} look={look} emotion={emotion} />
          <Eyes g={g} look={look} emotion={emotion} asleep={asleep} />
          <Mouth g={g} emotion={asleep ? "sleepy" : emotion} look={look} />
          <Accessory look={look} g={g} />
          <Hair look={look} g={g} />
          <Front look={look} g={g} />
        </g>
        </g>
        <Effects g={g} emotion={asleep ? "sleepy" : emotion} action={action} asleep={asleep} />
      </g>
    </g>
  );
}

export function Avatar({ size = 80, className, style, ...p }: AvatarProps & { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size * 1.18} viewBox="-12 -24 124 138" aria-hidden>
      <AvatarG {...p} />
    </svg>
  );
}
