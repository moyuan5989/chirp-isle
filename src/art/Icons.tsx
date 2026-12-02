/* Chirp Isle icon set: hand-drawn in the same style as the dumpling residents
   (ink outline, flat pastel fills, a soft highlight). All icons live in a 48×48 box. */
import type { CSSProperties, ReactNode } from "react";

const K = "#3b2f2f";
const C = {
  paper: "#fffdf7", cream: "#fff1d6", coral: "#ff7a6b", sun: "#ffcf4d", mint: "#5fd0a8", sky: "#6cc6ee",
  lav: "#a998ff", pink: "#ff9ad5", wood: "#c98a5a", trunk: "#b07a4f", sand: "#f6d79b", stone: "#ddd3c3",
  leaf: "#4fbf8f", dark: "#4b4057",
};
const hl = (x: number, y: number, rx = 4, ry = 2.4, rot = -30) => (
  <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity={0.65} stroke="none" transform={`rotate(${rot} ${x} ${y})`} />
);
const eyes = (x1: number, x2: number, y: number, r = 1.9) => (
  <>
    <circle cx={x1} cy={y} r={r} fill={K} stroke="none" />
    <circle cx={x2} cy={y} r={r} fill={K} stroke="none" />
  </>
);
function starPath(cx: number, cy: number, ro: number, ri: number, n = 5, rot = -90) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
}
function gearPath(cx: number, cy: number, ro: number, ri: number, teeth = 8) {
  const pts: string[] = [];
  const step = 360 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    for (const [da, r] of [[-step * 0.22, ri], [-step * 0.14, ro], [step * 0.14, ro], [step * 0.22, ri]] as [number, number][]) {
      const a = ((a0 + da) * Math.PI) / 180;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
  }
  return `M${pts.join(" L")} Z`;
}
const sparkle = (x: number, y: number, s: number, fill = C.sun) => (
  <path d={`M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s} Z`} fill={fill} />
);
const HEART = "M24 41 C24 41 6 30 6 18 C6 11 11 7 16.5 7 C20 7 23 9 24 12 C25 9 28 7 31.5 7 C37 7 42 11 42 18 C42 30 24 41 24 41 Z";
const blob = (x: number, y: number, w: number, h: number, fill: string) => (
  <path d={`M${x - w} ${y + h} C${x - w - 1} ${y - h * 0.2} ${x - w * 0.6} ${y - h} ${x} ${y - h} C${x + w * 0.6} ${y - h} ${x + w + 1} ${y - h * 0.2} ${x + w} ${y + h} Q${x} ${y + h + 3} ${x - w} ${y + h} Z`} fill={fill} />
);
const face = (fill: string, inner: ReactNode) => (
  <>
    <circle cx={24} cy={25} r={17} fill={fill} />
    {hl(15, 15, 4, 2.4)}
    {inner}
  </>
);
const blush = (
  <>
    <ellipse cx={13.5} cy={29} rx={3} ry={1.8} fill={C.pink} stroke="none" opacity={0.8} />
    <ellipse cx={34.5} cy={29} rx={3} ry={1.8} fill={C.pink} stroke="none" opacity={0.8} />
  </>
);
const steam = (xs: number[], y = 6) => xs.map((x) => <path key={x} d={`M${x} ${y + 8} Q${x - 3} ${y + 4} ${x} ${y}`} fill="none" strokeWidth={2.4} />);

export const ICONS: Record<string, ReactNode> = {
  /* ---------- navigation & chrome ---------- */
  island: (
    <>
      <ellipse cx={24} cy={36} rx={21} ry={7.5} fill={C.sky} />
      <path d="M7 35 Q24 21 41 35 Q24 39 7 35 Z" fill={C.sand} />
      <path d="M22.6 32 Q24.6 22 21.2 13 L24.2 12.4 Q27.8 22 26.2 32 Z" fill={C.trunk} />
      <path d="M22.5 13 Q15 6 7 12 Q15 11 22.5 14.5 Z" fill={C.mint} />
      <path d="M23 13 Q31 4 40 10 Q31 10 23.5 14.5 Z" fill={C.mint} />
      <path d="M22.5 13.5 Q20 20 13 22 Q16 15 22.5 13.5 Z" fill={C.leaf} />
      <circle cx={25.5} cy={15.5} r={2} fill={C.wood} />
    </>
  ),
  residents: (
    <>
      {blob(31, 25, 9, 12, C.lav)}
      {eyes(28.5, 34, 23, 1.6)}
      {blob(18, 29, 11, 11, C.mint)}
      {eyes(14.5, 21.5, 27)}
      {hl(13, 22, 3, 1.8)}
    </>
  ),
  sparkle: (
    <>
      {sparkle(22, 26, 17)}
      {sparkle(38, 10, 6, C.pink)}
      {sparkle(39, 37, 4, C.sky)}
    </>
  ),
  news: (
    <>
      <rect x={6} y={8} width={36} height={32} rx={3.5} fill={C.paper} />
      <rect x={10.5} y={12.5} width={27} height={6} rx={1.5} fill={C.coral} />
      <path d="M10.5 25 H23 M10.5 30 H23 M10.5 35 H23" strokeWidth={2.4} />
      <rect x={27} y={24} width={10.5} height={11.5} rx={1.5} fill={C.sky} />
    </>
  ),
  book: (
    <>
      <path d="M3.5 13 V40 Q14 37.5 24 42 Q34 37.5 44.5 40 V13 Z" fill={C.coral} />
      <path d="M24 13 Q15 8 6.5 10 V36.5 Q15 34.5 24 39 Z" fill={C.paper} />
      <path d="M24 13 Q33 8 41.5 10 V36.5 Q33 34.5 24 39 Z" fill={C.paper} />
      <path d="M11 17 Q15 16 19.5 18 M11 23 Q15 22 19.5 24 M28.5 18 Q33 16 37 17 M28.5 24 Q33 22 37 23" strokeWidth={2.2} fill="none" />
    </>
  ),
  sun: (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return <path key={i} d={`M${24 + 14 * Math.cos(a)} ${24 + 14 * Math.sin(a)} L${24 + 19 * Math.cos(a)} ${24 + 19 * Math.sin(a)}`} strokeWidth={3.2} />;
      })}
      <circle cx={24} cy={24} r={9.5} fill={C.sun} />
      {hl(20.5, 20.5, 3, 1.8)}
    </>
  ),
  dawn: (
    <>
      <path d="M24 10 V6 M13 14 L10.5 11 M35 14 L37.5 11" strokeWidth={3} />
      <path d="M12 30 A12 12 0 0 1 36 30 Z" fill="#ffb36b" />
      <rect x={4} y={30} width={40} height={11} rx={5} fill={C.sky} />
      <path d="M10 35.5 Q13 33.5 16 35.5 M27 35.5 Q30 33.5 33 35.5" fill="none" strokeWidth={2.2} />
    </>
  ),
  dusk: (
    <>
      <path d="M12 30 A12 12 0 0 1 36 30 Z" fill="#ff8a5c" />
      <rect x={4} y={30} width={40} height={11} rx={5} fill="#8f8ad8" />
      <path d="M10 35.5 Q13 33.5 16 35.5 M27 35.5 Q30 33.5 33 35.5" fill="none" strokeWidth={2.2} />
      {sparkle(39, 11, 3.5, C.paper)}
    </>
  ),
  moon: (
    <>
      <path d="M28 6 A18 18 0 1 0 42 31 A14 14 0 1 1 28 6 Z" fill={C.sun} />
      {hl(14, 20, 3, 1.8, -60)}
      {sparkle(38, 12, 4.5, C.paper)}
    </>
  ),
  bolt: (
    <>
      <path d="M28 3.5 L10 27.5 H22 L18.5 44.5 L38 18.5 H26.5 Z" fill={C.sun} />
      {hl(22, 15, 2.6, 1.5, -50)}
    </>
  ),
  coin: (
    <>
      <ellipse cx={24} cy={27} rx={17} ry={16} fill="#f0b030" />
      <ellipse cx={24} cy={24} rx={17} ry={16} fill={C.sun} />
      <ellipse cx={24} cy={24} rx={10.5} ry={9.5} fill="none" strokeWidth={2.2} opacity={0.5} />
      <path d={starPath(24, 24.5, 6.5, 3)} fill="#f0b030" strokeWidth={2} />
      {hl(15, 15, 3.5, 2)}
    </>
  ),
  speaker: (
    <>
      <path d="M7 18.5 H14.5 L24 10 V38 L14.5 29.5 H7 Z" fill={C.lav} />
      <path d="M30 18 Q34 24 30 30 M35.5 13 Q42 24 35.5 35" fill="none" strokeWidth={3.2} />
    </>
  ),
  mute: (
    <>
      <path d="M7 18.5 H14.5 L24 10 V38 L14.5 29.5 H7 Z" fill={C.lav} />
      <path d="M31 19 L41 29 M41 19 L31 29" strokeWidth={3.4} />
    </>
  ),
  pause: (
    <>
      <rect x={11} y={9} width={9} height={30} rx={3.5} fill={C.coral} />
      <rect x={28} y={9} width={9} height={30} rx={3.5} fill={C.coral} />
    </>
  ),
  play: <path d="M14 8.5 Q14 6 16.5 7.3 L38.5 21.6 Q41 23.5 38.5 25.4 L16.5 39.7 Q14 41 14 38.5 Z" fill={C.mint} />,
  skip: (
    <>
      <path d="M6 10 L24 24 L6 38 Z" fill={C.sky} />
      <path d="M22 10 L40 24 L22 38 Z" fill={C.sky} />
      <rect x={39} y={10} width={5} height={28} rx={2} fill={K} stroke="none" />
    </>
  ),
  replay: (
    <>
      <path d="M37 19 A14 14 0 1 0 38 29" fill="none" strokeWidth={6.5} />
      <path d="M37 19 A14 14 0 1 0 38 29" fill="none" stroke={C.mint} strokeWidth={2.6} />
      <path d="M31 17.5 L40 21 L41.5 11 Z" fill={C.mint} />
    </>
  ),
  camera: (
    <>
      <rect x={15} y={9.5} width={13} height={8} rx={2} fill={C.sky} />
      <rect x={5} y={15} width={38} height={25} rx={6} fill={C.sky} />
      <circle cx={24} cy={27.5} r={8.5} fill={C.paper} />
      <circle cx={24} cy={27.5} r={4.2} fill={C.lav} />
      <circle cx={36.5} cy={20.5} r={1.8} fill={K} stroke="none" />
    </>
  ),
  tape: (
    <>
      <rect x={4.5} y={11} width={39} height={26} rx={4} fill={C.lav} />
      <rect x={10} y={15} width={28} height={9} rx={2} fill={C.paper} />
      <circle cx={17} cy={30} r={3.2} fill={C.paper} />
      <circle cx={31} cy={30} r={3.2} fill={C.paper} />
    </>
  ),
  clapper: (
    <>
      <rect x={6} y={20} width={36} height={22} rx={3.5} fill={C.dark} />
      <path d="M12 28 H36 M12 34 H28" stroke={C.paper} strokeWidth={2.4} opacity={0.7} />
      <path d="M5.5 19.5 L39 10 L41 17 L7.5 26.5 Z" fill={C.paper} />
      <path d="M13 17.5 L16.5 23.5 M21.5 15 L25 21 M30 12.6 L33.5 18.6" strokeWidth={3} />
    </>
  ),
  alert: (
    <>
      <circle cx={24} cy={24} r={18} fill={C.coral} />
      <rect x={21.2} y={11} width={5.6} height={16} rx={2.8} fill="#fff" stroke="none" />
      <circle cx={24} cy={33.5} r={3.2} fill="#fff" stroke="none" />
    </>
  ),
  heart: (
    <>
      <path d={HEART} fill={C.pink} />
      {hl(14, 15, 3.5, 2.2)}
    </>
  ),
  hearts: (
    <>
      <path d={HEART} fill={C.pink} transform="translate(1 9) scale(0.78)" />
      <path d={HEART} fill={C.coral} transform="translate(22 2) scale(0.52)" />
      {hl(11, 20, 2.8, 1.8)}
    </>
  ),
  heartbreak: (
    <>
      <path d={HEART} fill={C.pink} />
      <path d="M24 12 L19.5 20 L27 25 L21.5 33 L24 40" fill="none" strokeWidth={3} />
    </>
  ),
  chat: (
    <>
      <path d="M8 12 Q8 7 13 7 H35 Q40 7 40 12 V27 Q40 32 35 32 H21 L12.5 40 L14 32 H13 Q8 32 8 27 Z" fill={C.paper} />
      {[17, 24, 31].map((x) => <circle key={x} cx={x} cy={19.5} r={2.4} fill={K} stroke="none" />)}
    </>
  ),
  whisper: (
    <>
      <path d="M10 14 Q10 9 15 9 H33 Q38 9 38 14 V26 Q38 31 33 31 H22 L15 38 L16 31 H15 Q10 31 10 26 Z" fill={C.lav} />
      <path d="M17 20 Q24 25 31 20" fill="none" strokeWidth={2.6} />
      <circle cx={17.5} cy={16} r={1.8} fill={K} stroke="none" />
      <circle cx={30.5} cy={16} r={1.8} fill={K} stroke="none" />
      {sparkle(40, 8, 3.5, C.paper)}
    </>
  ),
  thought: (
    <>
      <path d="M12 30 Q5 30 6 23 Q7 17 13 18 Q14 10 22 11 Q28 6 34 11 Q42 11 41 19 Q45 25 39 29 Q36 33 30 31 Q24 35 18 31 Q15 32 12 30 Z" fill={C.paper} />
      <circle cx={13} cy={37} r={3} fill={C.paper} />
      <circle cx={7.5} cy={42} r={1.8} fill={C.paper} />
    </>
  ),
  megaphone: (
    <>
      <rect x={13} y={28} width={6} height={11} rx={2} fill={C.coral} />
      <rect x={5} y={17.5} width={7} height={13} rx={2.5} fill={C.paper} />
      <path d="M11 18 L32 8.5 V39.5 L11 30 Z" fill={C.coral} />
      <ellipse cx={32.5} cy={24} rx={4} ry={15.5} fill={C.sun} />
      <path d="M39 15 L43.5 12 M40 24 H45 M39 33 L43.5 36" strokeWidth={2.8} />
    </>
  ),
  shop: (
    <>
      <rect x={9} y={19} width={30} height={22} rx={1.5} fill={C.paper} />
      <rect x={20} y={28} width={8.5} height={13} rx={1.5} fill={C.wood} />
      <rect x={31} y={26} width={5} height={5} rx={1} fill={C.sky} />
      <path d="M5 19 L9 8 H39 L43 19 Z" fill={C.coral} />
      <path d="M16 8 L14.5 19 M24 8 V19 M32 8 L33.5 19" stroke={C.paper} strokeWidth={3.4} />
      <path d="M5 19 Q8 24 11.5 19 Q15 24 18 19 Q21 24 24 19 Q27 24 30 19 Q33 24 36.5 19 Q40 24 43 19" fill={C.coral} />
    </>
  ),
  gear: (
    <>
      <path d={gearPath(24, 24, 19, 14.5)} fill={C.lav} />
      <circle cx={24} cy={24} r={5.5} fill={C.paper} />
    </>
  ),
  tea: (
    <>
      <ellipse cx={23} cy={41} rx={18} ry={3.6} fill={C.paper} />
      <path d="M36 23 Q44 22 43 29 Q42 34 35 33" fill="none" strokeWidth={3} />
      <path d="M8.5 20 H37.5 V29 Q37.5 40 23 40 Q8.5 40 8.5 29 Z" fill={C.mint} />
      <ellipse cx={23} cy={20} rx={14.5} ry={3.4} fill="#c9ecb3" />
      {steam([18, 27], 5)}
    </>
  ),
  suncloud: (
    <>
      {Array.from({ length: 6 }, (_, i) => {
        const a = ((i * 60 - 150) * Math.PI) / 180;
        return <path key={i} d={`M${18 + 12 * Math.cos(a)} ${18 + 12 * Math.sin(a)} L${18 + 16 * Math.cos(a)} ${18 + 16 * Math.sin(a)}`} strokeWidth={2.8} />;
      })}
      <circle cx={18} cy={18} r={8.5} fill={C.sun} />
      <path d="M14 39 Q7.5 39 8.5 32.5 Q9.5 27.5 15.5 28.5 Q17.5 21.5 25.5 22 Q33 22 34 28.5 Q40.5 27.5 41.5 33.5 Q41.5 39 35.5 39 Z" fill={C.paper} />
    </>
  ),
  chili: (
    <>
      <path d="M14 13 Q10 31 30 40.5 Q39 44 41 38 Q31 34 25 23 Q21 15 17.5 12.5 Z" fill={C.coral} />
      {hl(16, 22, 1.8, 4, 15)}
      <ellipse cx={15} cy={12} rx={5} ry={3.4} fill={C.mint} />
      <path d="M14 10 Q12 5.5 17 4" fill="none" strokeWidth={3} />
    </>
  ),
  palette: (
    <>
      <path d="M24 6 C35 6 43 13 43 22 C43 29 36.5 29.5 33 28 C30 27 27.5 30 29.5 34 C32 39 28 42.5 23 42.5 C12 42.5 5 34 5 24 C5 13 13 6 24 6 Z" fill={C.cream} />
      <circle cx={14.5} cy={21} r={3.6} fill={C.coral} />
      <circle cx={21.5} cy={13} r={3.6} fill={C.sun} />
      <circle cx={31} cy={13} r={3.6} fill={C.mint} />
      <circle cx={14.5} cy={31} r={3.6} fill={C.sky} />
    </>
  ),
  mind: (
    <>
      <path d="M24 10 Q18 5.5 12.5 9.5 Q6.5 11 7.5 18 Q3.5 23 7.5 28.5 Q7.5 35.5 14.5 36.5 Q19 41.5 24 38 Q29 41.5 33.5 36.5 Q40.5 35.5 40.5 28.5 Q44.5 23 40.5 18 Q41.5 11 35.5 9.5 Q30 5.5 24 10 Z" fill={C.pink} />
      <path d="M24 10 V38 M13 19 Q17 20 17 25 M35 19 Q31 20 31 25 M14 31 Q18 30 20 33 M34 31 Q30 30 28 33" fill="none" strokeWidth={2.4} />
    </>
  ),
  scroll: (
    <>
      <rect x={11} y={9} width={26} height={30} fill={C.paper} />
      <rect x={8} y={5.5} width={32} height={7} rx={3.5} fill={C.sand} />
      <rect x={8} y={35.5} width={32} height={7} rx={3.5} fill={C.sand} />
      <path d="M16 19 H32 M16 24.5 H32 M16 30 H26" strokeWidth={2.4} />
    </>
  ),
  note: (
    <>
      <path d="M19 12 L39 7.5 V14 L19 18.5 Z" fill={K} />
      <path d="M19 35 V12 M39 31 V8" strokeWidth={3} />
      <ellipse cx={14} cy={36} rx={6.5} ry={4.8} fill={C.lav} transform="rotate(-20 14 36)" />
      <ellipse cx={34} cy={32} rx={6.5} ry={4.8} fill={C.lav} transform="rotate(-20 34 32)" />
    </>
  ),
  dice: (
    <>
      <path d="M24 5 L41 13.5 L24 22 L7 13.5 Z" fill={C.paper} />
      <path d="M7 13.5 L24 22 V43 L7 34.5 Z" fill="#ffe1cf" />
      <path d="M41 13.5 L24 22 V43 L41 34.5 Z" fill="#f3c2a6" />
      <ellipse cx={24} cy={13.5} rx={3} ry={1.8} fill={C.coral} stroke="none" />
      <circle cx={12} cy={22} r={1.8} fill={K} stroke="none" />
      <circle cx={19} cy={33} r={1.8} fill={K} stroke="none" />
      <circle cx={29} cy={26} r={1.8} fill={K} stroke="none" />
      <circle cx={36} cy={30.5} r={1.8} fill={K} stroke="none" />
    </>
  ),
  pencil: (
    <g transform="rotate(45 24 24)">
      <rect x={19} y={4} width={10} height={7} rx={2.5} fill={C.pink} />
      <rect x={19} y={10.5} width={10} height={23} fill={C.sun} />
      <path d="M19 33.5 H29 L24 44 Z" fill={C.sand} />
      <path d="M22.4 40.5 H25.6 L24 44 Z" fill={K} />
    </g>
  ),
  suitcase: (
    <>
      <path d="M18 15 V10.5 Q18 8 20.5 8 H27.5 Q30 8 30 10.5 V15" fill="none" strokeWidth={3} />
      <rect x={6.5} y={15} width={35} height={25} rx={5} fill={C.wood} />
      <rect x={14} y={15} width={4} height={25} fill={C.sun} />
      <rect x={30} y={15} width={4} height={25} fill={C.sun} />
    </>
  ),
  pin: (
    <>
      <path d="M24 44 Q12 29 12 19 A12 12 0 0 1 36 19 Q36 29 24 44 Z" fill={C.coral} />
      <circle cx={24} cy={19} r={4.6} fill={C.paper} />
    </>
  ),
  boom: (
    <>
      <path d={starPath(24, 24, 20, 11, 9)} fill={C.coral} />
      <path d={starPath(24, 24, 10, 5.5, 7)} fill={C.sun} />
    </>
  ),
  crystal: (
    <>
      <path d="M13 36 H35 L38 43 H10 Z" fill={C.wood} />
      <circle cx={24} cy={21} r={15} fill={C.lav} />
      {hl(17, 14, 4.5, 2.6)}
      {sparkle(29, 24, 4, C.paper)}
    </>
  ),
  mailbox: (
    <>
      <rect x={21.5} y={30} width={5} height={13} fill={C.wood} />
      <path d="M8 18 Q8 8 18 8 H30 Q40 8 40 18 V31 H8 Z" fill={C.coral} />
      <rect x={15} y={15} width={18} height={3.6} rx={1.8} fill={K} stroke="none" />
      <path d="M8 18 Q8 8 18 8" fill="none" />
    </>
  ),
  party: (
    <>
      <path d="M6 42 L15 15 L33 33 Z" fill={C.sun} />
      <path d="M10.5 29 L19.5 38 M13 22 L26 35" stroke={C.coral} strokeWidth={3} />
      <path d="M6 42 L15 15 L33 33 Z" fill="none" />
      <path d="M24 10 Q27 6 30 9 M33 18 Q38 14 41 18 M38 27 Q41 26 43 29" fill="none" strokeWidth={2.6} />
      <circle cx={31} cy={4.5} r={2} fill={C.mint} />
      <circle cx={43} cy={11} r={2} fill={C.pink} />
      <rect x={20} y={2.5} width={4} height={4} rx={1} fill={C.sky} transform="rotate(20 22 4.5)" />
    </>
  ),
  mic: (
    <>
      <rect x={20} y={24} width={8} height={17} rx={3} fill={C.coral} />
      <circle cx={24} cy={15} r={10} fill={C.stone} />
      <path d="M17 11 H31 M15 16 H33 M17 21 H31" stroke="#a99d8e" strokeWidth={1.8} />
      <circle cx={24} cy={15} r={10} fill="none" />
    </>
  ),
  pan: (
    <>
      <rect x={33} y={22} width={13} height={5} rx={2.5} fill={K} transform="rotate(-15 33 24)" />
      <circle cx={21} cy={26} r={16} fill="#5c5466" />
      <path d="M12 26 Q11 17 20 17 Q28 15 30 22 Q33 30 25 34 Q15 37 12 26 Z" fill={C.paper} />
      <circle cx={21.5} cy={25.5} r={5} fill={C.sun} />
    </>
  ),
  trophy: (
    <>
      <path d="M13 12 Q5 12 6.5 19 Q8 25 15 25 M35 12 Q43 12 41.5 19 Q40 25 33 25" fill="none" strokeWidth={3} />
      <rect x={20.5} y={29} width={7} height={7} fill={C.sun} />
      <rect x={13} y={36} width={22} height={7} rx={2} fill={C.wood} />
      <path d="M13 6 H35 V17 Q35 31 24 31 Q13 31 13 17 Z" fill={C.sun} />
      {hl(17.5, 12, 1.8, 3.8, 0)}
    </>
  ),
  ghost: (
    <>
      <path d="M10 42 V21 Q10 7 24 7 Q38 7 38 21 V42 L33 38 L28.5 42 L24 38 L19.5 42 L15 38 Z" fill={C.paper} />
      {eyes(19, 29, 21, 2.4)}
      <ellipse cx={24} cy={29} rx={3} ry={3.6} fill={K} stroke="none" />
    </>
  ),
  house: (
    <>
      <rect x={31} y={9} width={5.5} height={9} fill={C.coral} />
      <rect x={10} y={21} width={28} height={20} rx={1.5} fill={C.paper} />
      <path d="M5 23.5 L24 7 L43 23.5 Z" fill={C.coral} />
      <rect x={19.5} y={28.5} width={9} height={12.5} rx={2} fill={C.wood} />
      <rect x={31} y={26.5} width={5} height={5} rx={1} fill={C.sky} />
    </>
  ),
  cup: (
    <>
      <path d="M34 19 Q42 18.5 41.5 25.5 Q41 31 33 30.5" fill="none" strokeWidth={3} />
      <path d="M9 16 H35 V31 Q35 40.5 22 40.5 Q9 40.5 9 31 Z" fill={C.coral} />
      <ellipse cx={22} cy={16} rx={13} ry={3.2} fill="#8a5a3a" />
      <path d="M22 27 m-3.5 -1.5 a2.2 2.2 0 0 1 3.5 -1 a2.2 2.2 0 0 1 3.5 1 q0 2.5 -3.5 5 q-3.5 -2.5 -3.5 -5 Z" fill={C.paper} stroke="none" />
      {steam([17, 26], 3)}
    </>
  ),
  fountain: (
    <>
      <ellipse cx={24} cy={38} rx={19} ry={6} fill={C.stone} />
      <ellipse cx={24} cy={36.5} rx={14} ry={3.2} fill={C.sky} />
      <rect x={21} y={21} width={6} height={15} fill={C.stone} />
      <path d="M12.5 20.5 Q24 29 35.5 20.5 Z" fill={C.stone} />
      <path d="M24 3.5 C20.5 9 20 14 21 20 H27 C28 14 27.5 9 24 3.5 Z" fill={C.sky} />
    </>
  ),
  umbrella: (
    <>
      <ellipse cx={24} cy={42} rx={17} ry={3.4} fill={C.sand} />
      <path d="M24 22 V41" strokeWidth={3.2} />
      <path d="M5 24 Q24 1 43 24 Q38 20.5 33.5 24 Q28.5 20.5 24 24 Q19.5 20.5 14.5 24 Q10 20.5 5 24 Z" fill={C.coral} />
      <path d="M24 5.5 Q19 13 19 23 M24 5.5 Q29 13 29 23" fill="none" stroke={C.paper} strokeWidth={3.2} />
      <path d="M5 24 Q24 1 43 24" fill="none" />
    </>
  ),
  anchor: (
    <>
      <circle cx={24} cy={9} r={4.2} fill="none" strokeWidth={3} />
      <path d="M9 27 Q11 41.5 24 41.5 Q37 41.5 39 27" fill="none" strokeWidth={8} />
      <path d="M9 27 Q11 41.5 24 41.5 Q37 41.5 39 27" fill="none" stroke={C.sky} strokeWidth={3.4} />
      <rect x={21.3} y={13} width={5.4} height={27} rx={2.4} fill={C.sky} />
      <rect x={14} y={16.5} width={20} height={5} rx={2.4} fill={C.sky} />
      <path d="M5 29.5 L9.5 23.5 L13.5 29.5 Z M34.5 29.5 L38.5 23.5 L43 29.5 Z" fill={C.sky} />
    </>
  ),
  tree: (
    <>
      <rect x={20} y={28} width={8} height={14} rx={2} fill={C.trunk} />
      <path d="M12 32 Q4 31 5.5 23 Q7 15.5 14 15.5 Q16 6 24 6 Q32 6 34 15.5 Q41 15.5 42.5 23 Q44 31 36 32 Z" fill={C.mint} />
      {hl(15, 20, 3.2, 2)}
    </>
  ),
  telescope: (
    <>
      <path d="M24 27 L15 43 M24 27 L33 43 M24 27 V43" strokeWidth={3} />
      <g transform="rotate(-28 24 20)">
        <rect x={6} y={15} width={32} height={10} rx={3} fill={C.lav} />
        <rect x={36} y={12.5} width={7} height={15} rx={2.5} fill={C.sun} />
        <rect x={2.5} y={17} width={5} height={6} rx={1.5} fill={C.paper} />
      </g>
    </>
  ),
  star: (
    <>
      <path d={starPath(24, 25.5, 20, 9.5)} fill={C.sun} />
      {hl(19, 18, 2.6, 1.6)}
    </>
  ),
  bigstar: (
    <>
      <path d={starPath(22, 26, 18, 8.5)} fill={C.sun} />
      {sparkle(40, 9, 5, C.pink)}
      {sparkle(41, 33, 3.5, C.sky)}
    </>
  ),
  gift: (
    <>
      <path d="M24 14 Q14 3.5 12.5 10.5 Q12 15.5 24 14 Z M24 14 Q34 3.5 35.5 10.5 Q36 15.5 24 14 Z" fill={C.sun} />
      <rect x={8} y={21} width={32} height={20} rx={2} fill={C.coral} />
      <rect x={6} y={14} width={36} height={8} rx={2} fill={C.coral} />
      <rect x={21} y={14} width={6} height={27} fill={C.sun} />
    </>
  ),
  balloon: (
    <>
      <path d="M24 33 Q19.5 38 25 45" fill="none" strokeWidth={2.2} />
      <path d="M21.5 34 L24 31 L26.5 34 Z" fill={C.coral} />
      <ellipse cx={24} cy={17.5} rx={12.5} ry={14} fill={C.coral} />
      {hl(18.5, 11.5, 3.2, 2)}
    </>
  ),
  friend: (
    <>
      {blob(14.5, 29, 9.5, 11, C.mint)}
      {eyes(12, 18, 27, 1.7)}
      {blob(33.5, 29, 9.5, 11, C.sky)}
      {eyes(30, 36, 27, 1.7)}
      {sparkle(24, 9, 5.5)}
    </>
  ),
  drop: (
    <>
      <path d="M24 5 Q37 21.5 37 30 A13 13 0 0 1 11 30 Q11 21.5 24 5 Z" fill={C.sky} />
      {hl(18, 29, 2, 3.6, 10)}
    </>
  ),
  bandaid: (
    <g transform="rotate(-35 24 24)">
      <rect x={3} y={15.5} width={42} height={17} rx={8.5} fill="#f6c9a0" />
      <rect x={17} y={15.5} width={14} height={17} fill="#fff0e0" />
      {[[20.5, 20.5], [27.5, 20.5], [20.5, 27.5], [27.5, 27.5]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.2} fill="#d9a07a" stroke="none" />)}
    </g>
  ),
  question: (
    <>
      <circle cx={24} cy={24} r={18} fill={C.lav} />
      <path d="M18 18.5 Q18 12 24.5 12 Q31 12 31 18 Q31 22.5 26.5 24 Q24.5 25 24.5 28" fill="none" stroke="#fff" strokeWidth={4.4} />
      <circle cx={24.5} cy={34.5} r={2.8} fill="#fff" stroke="none" />
    </>
  ),
  zzz: (
    <>
      <path d="M8 18 H20 L8 32 H20" fill="none" stroke="#6b7cc4" strokeWidth={4.2} />
      <path d="M26 9 H36 L26 20 H36" fill="none" stroke="#6b7cc4" strokeWidth={3.4} />
      <path d="M28 30 H35 L28 38 H35" fill="none" stroke="#6b7cc4" strokeWidth={2.8} />
    </>
  ),
  anger: (
    <g fill="none" stroke={C.coral} strokeWidth={5}>
      <path d="M8 20 Q19 20 19 9 M29 9 Q29 20 40 20 M40 28 Q29 28 29 39 M19 39 Q19 28 8 28" />
    </g>
  ),
  dizzy: <path d="M24 24 m-2 0 a2 2 0 1 1 4 0 a5 5 0 1 1 -9 -1 a9 9 0 1 1 17 4 a13 13 0 1 1 -24 -8" fill="none" stroke={C.lav} strokeWidth={4} />,
  /* ---------- mood faces ---------- */
  "face-happy": face("#ffe9a8", (
    <>
      <path d="M14.5 22 Q17.5 18 20.5 22 M27.5 22 Q30.5 18 33.5 22" fill="none" strokeWidth={2.6} />
      <path d="M17 28 Q24 37 31 28 Z" fill={C.coral} />
      {blush}
    </>
  )),
  "face-love": face("#ffe9a8", (
    <>
      <path d={HEART} fill={C.coral} transform="translate(12.5 16.5) scale(0.22)" strokeWidth={9} />
      <path d={HEART} fill={C.coral} transform="translate(25 16.5) scale(0.22)" strokeWidth={9} />
      <path d="M18 30 Q24 35 30 30" fill="none" strokeWidth={2.6} />
      {blush}
    </>
  )),
  "face-ok": face("#ffe9a8", (
    <>
      {eyes(18, 30, 22, 2.2)}
      <path d="M18.5 29.5 Q24 34 29.5 29.5" fill="none" strokeWidth={2.6} />
    </>
  )),
  "face-meh": face("#f3e6c2", (
    <>
      {eyes(18, 30, 22, 2.2)}
      <path d="M18.5 31 H29.5" strokeWidth={2.6} />
    </>
  )),
  "face-worried": face("#f3e6c2", (
    <>
      <path d="M14.5 17.5 L20 15.5 M33.5 17.5 L28 15.5" strokeWidth={2.4} />
      {eyes(18, 30, 22.5, 2.2)}
      <path d="M18.5 32.5 Q24 28 29.5 32.5" fill="none" strokeWidth={2.6} />
    </>
  )),
  "face-sad": face("#e8e3d4", (
    <>
      {eyes(18, 30, 22.5, 2.2)}
      <path d="M18.5 33 Q24 28 29.5 33" fill="none" strokeWidth={2.6} />
      <path d="M33 25 Q36 30 33.5 32 Q30.5 30 33 25 Z" fill={C.sky} strokeWidth={1.6} />
    </>
  )),
  "face-angry": face("#ffc2ac", (
    <>
      <path d="M14 17 L21 19.5 M34 17 L27 19.5" strokeWidth={2.8} />
      {eyes(18.5, 29.5, 23.5, 2.2)}
      <path d="M18.5 32.5 Q24 28.5 29.5 32.5" fill="none" strokeWidth={2.6} />
    </>
  )),
  /* ---------- foods ---------- */
  luosifen: (
    <>
      <path d="M31 4 L23 22 M38 6 L28 22" strokeWidth={3} />
      <path d="M6.5 21 H41.5 Q41.5 40 24 40 Q6.5 40 6.5 21 Z" fill={C.paper} />
      <path d="M9 28 H39" stroke={C.coral} strokeWidth={3.4} />
      <ellipse cx={24} cy={21} rx={17.5} ry={4.4} fill="#f39a5b" />
      <path d="M12 21 Q15 17.5 18 21 Q21 17.5 24 21 Q27 17.5 30 21" fill="none" stroke={C.sun} strokeWidth={2.6} />
      <circle cx={33.5} cy={20} r={1.6} fill={C.mint} stroke="none" />
    </>
  ),
  jianbing: (
    <>
      <path d="M7 34 Q5 14 24 8 Q43 14 41 34 Q24 41 7 34 Z" fill="#f3c06a" />
      <path d="M10 18 Q14 14 17 17 Q20 12 24 15 Q28 11 31 16 Q35 13 38 18" fill="none" stroke={C.leaf} strokeWidth={3} />
      <circle cx={16} cy={27} r={1.6} fill={C.leaf} stroke="none" />
      <circle cx={27} cy={30} r={1.6} fill={C.leaf} stroke="none" />
      <circle cx={32} cy={24} r={1.6} fill={C.leaf} stroke="none" />
      <circle cx={21} cy={22} r={1.4} fill="#a0522d" stroke="none" />
    </>
  ),
  cake: (
    <>
      <path d="M6 22 L18 30 V42 L6 34 Z" fill="#ffe1b8" />
      <path d="M18 30 L42 20 V32 L18 42 Z" fill="#ffe1b8" />
      <path d="M8 28.5 L16 34 M20 36 L40 27.5" stroke={C.pink} strokeWidth={3} />
      <path d="M6 22 L30 12 L42 20 L18 30 Z" fill={C.paper} />
      <path d="M26 9 Q24 4 28 5 Q31 2.5 31.5 7" fill={C.leaf} />
      <circle cx={28.5} cy={13} r={5} fill={C.coral} />
    </>
  ),
  sushi: (
    <>
      <rect x={8} y={23} width={32} height={15} rx={6.5} fill={C.paper} />
      <path d="M6 24 Q8 14 24 15 Q40 14 42 24 Q24 28.5 6 24 Z" fill="#ff9a6b" />
      <path d="M14 18 Q16 22 14 25 M22 17 Q24 21.5 22 26 M30 17 Q32 21.5 30 26" fill="none" stroke="#ffe0cc" strokeWidth={2.4} />
      <rect x={21} y={21} width={6} height={17} fill="#3d4a3d" />
    </>
  ),
  chicken: (
    <>
      <path d="M27 27 L37 37" strokeWidth={7} />
      <path d="M27 27 L37 37" stroke={C.paper} strokeWidth={3} />
      <circle cx={39} cy={35} r={3.6} fill={C.paper} />
      <circle cx={35} cy={39.5} r={3.6} fill={C.paper} />
      <path d="M11 9 Q22 4 30 13 Q36 21 30 28 Q22 34 13 28 Q5 20 11 9 Z" fill="#d98a3a" />
      {hl(15, 14, 3.4, 2)}
    </>
  ),
  watermelon: (
    <>
      <path d="M4 16 A20 20 0 0 0 44 16 Z" fill={C.mint} />
      <path d="M8.5 16 A15.5 15.5 0 0 0 39.5 16 Z" fill={C.coral} />
      {[[16, 21], [24, 26], [32, 21], [20, 29], [28, 29]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx={1.2} ry={2} fill={K} stroke="none" />)}
    </>
  ),
  tofu: (
    <>
      <path d="M6 38 L42 10" strokeWidth={3} stroke={C.wood} />
      <rect x={8} y={23} width={15} height={15} rx={3} fill="#d9a05b" transform="rotate(-38 15.5 30.5)" />
      <rect x={24} y={11} width={15} height={15} rx={3} fill="#d9a05b" transform="rotate(-38 31.5 18.5)" />
      <circle cx={15} cy={30} r={1.8} fill={C.coral} stroke="none" />
      <circle cx={31} cy={18} r={1.8} fill={C.coral} stroke="none" />
      <circle cx={19} cy={27} r={1.3} fill={C.leaf} stroke="none" />
      <circle cx={34} cy={21} r={1.3} fill={C.leaf} stroke="none" />
    </>
  ),
  xiaolongbao: (
    <>
      <rect x={5} y={33} width={38} height={9} rx={3} fill="#e2b878" />
      <path d="M9 33 Q8 21 24 13 Q40 21 39 33 Z" fill={C.paper} />
      <path d="M24 13 Q19 20 16 30 M24 13 V29 M24 13 Q29 20 32 30" fill="none" strokeWidth={2} />
      <circle cx={24} cy={12.5} r={2.6} fill={C.paper} />
      <path d="M10 37.5 H38" strokeWidth={2} opacity={0.5} />
    </>
  ),
  icecream: (
    <>
      <path d="M15 24 L24 44 L33 24 Z" fill="#e8b86b" />
      <path d="M18 29 L28 27 M20 34 L27 32.5" strokeWidth={1.8} opacity={0.6} />
      <path d="M12.5 25 Q9.5 17 16.5 16 Q16 7.5 24 7.5 Q32 7.5 31.5 16 Q38.5 17 35.5 25 Z" fill={C.pink} />
      {hl(19, 13, 3, 1.8)}
    </>
  ),
  durian: (
    <>
      <path d="M24 9 V4" strokeWidth={3.2} stroke={C.trunk} />
      <ellipse cx={24} cy={26} rx={16} ry={17} fill="#b9c24f" />
      {[[16, 18], [24, 15], [32, 18], [13, 27], [21, 24], [29, 25], [36, 28], [17, 35], [26, 34], [32, 37]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x - 2.2} ${y + 1.6} L${x} ${y - 2} L${x + 2.2} ${y + 1.6}`} fill="none" strokeWidth={1.8} />)}
    </>
  ),
  hotpot: (
    <>
      <rect x={2.5} y={22} width={6} height={5} rx={2} fill="#8a7a8f" />
      <rect x={39.5} y={22} width={6} height={5} rx={2} fill="#8a7a8f" />
      <path d="M6 21 H42 V29 Q42 40.5 24 40.5 Q6 40.5 6 29 Z" fill="#8a7a8f" />
      <ellipse cx={24} cy={21} rx={18} ry={4.6} fill="#e5576b" />
      <circle cx={16} cy={20.5} r={1.6} fill={C.sun} stroke="none" />
      <circle cx={27} cy={22} r={1.6} fill={C.mint} stroke="none" />
      <circle cx={33} cy={19.5} r={1.6} fill={C.sun} stroke="none" />
      {steam([17, 26, 34], 3)}
    </>
  ),
  bittermelon: (
    <>
      <ellipse cx={24} cy={25} rx={19} ry={8} fill={C.mint} transform="rotate(-35 24 25)" />
      {[[13, 33], [19, 28.5], [25, 24], [31, 19.5], [36, 15], [17, 34], [29, 25]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.6} fill={C.leaf} stroke="none" />)}
      <path d="M38.5 11.5 Q41 7 44 7" fill="none" strokeWidth={3} stroke={C.trunk} />
    </>
  ),
  pudding: (
    <>
      <ellipse cx={24} cy={38.5} rx={20} ry={4.4} fill={C.paper} />
      <path d="M12.5 17 H35.5 L39.5 36.5 Q24 39.5 8.5 36.5 Z" fill="#ffd27f" />
      <path d="M12.5 17 Q24 12 35.5 17 L36.5 22 Q33 25.5 30 22.5 Q27 26 24 22.5 Q21 26 18 22.5 Q15 25.5 11.5 22 Z" fill="#b5652a" />
      <circle cx={24} cy={11.5} r={4} fill={C.coral} />
    </>
  ),
  sweetpotato: (
    <>
      <path d="M5 30 Q4 18 17 14 Q31 10 41 17 Q46 22 41 30 Q33 39 18 38 Q6 37 5 30 Z" fill="#a8496b" />
      <path d="M11 26 Q14 19 24 18 Q34 17 37 23 Q33 28 24 28 Q15 29 11 26 Z" fill={C.sun} />
      <path d="M17 23 Q21 21.5 25 23" fill="none" stroke="#f0a030" strokeWidth={2} />
      {steam([19, 28], 2)}
    </>
  ),
  bubbletea: (
    <>
      <rect x={25} y={1.5} width={4.5} height={16} rx={2} fill={C.coral} transform="rotate(12 27 10)" />
      <path d="M12.5 15 H35.5 L32 43 H16 Z" fill="#e8cfae" />
      <path d="M10.5 15 Q24 4.5 37.5 15 Z" fill={C.paper} opacity={0.9} />
      {[[19, 38], [24, 39.5], [29, 38], [21.5, 34], [26.5, 34]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={2.2} fill={K} stroke="none" />)}
    </>
  ),
  cilantro: (
    <>
      <path d="M10 22 Q9 12 16 14 Q18 7 24 10 Q30 6 33 13 Q40 12 38 22 Z" fill={C.leaf} />
      <circle cx={30} cy={18} r={4} fill={C.coral} />
      <circle cx={17} cy={18} r={3} fill={C.mint} />
      <path d="M6 21 H42 Q42 40 24 40 Q6 40 6 21 Z" fill={C.paper} />
      <path d="M8 27 H40" stroke={C.mint} strokeWidth={3.2} />
    </>
  ),
  onigiri: (
    <>
      <path d="M24 6 Q30 6 37.5 22 Q44 36 36 40.5 H12 Q4 36 10.5 22 Q18 6 24 6 Z" fill={C.paper} />
      <rect x={16} y={28} width={16} height={12.5} rx={1.5} fill="#3d4a3d" />
      {hl(19, 15, 3, 1.8)}
    </>
  ),
  pizza: (
    <>
      <path d="M7 10 Q24 3.5 41 10 L24 44.5 Z" fill={C.sun} />
      <path d="M7 10 Q24 3.5 41 10 L38.8 14.6 Q24 9 9.2 14.6 Z" fill="#d9a05b" />
      <circle cx={19} cy={19} r={3.4} fill={C.coral} />
      <circle cx={29} cy={21} r={3.4} fill={C.coral} />
      <circle cx={24} cy={31} r={3} fill={C.coral} />
    </>
  ),
  egg: (
    <>
      <ellipse cx={24} cy={39} rx={19} ry={4.4} fill={C.paper} />
      <path d="M7 30 Q7 16 24 16 Q41 16 41 30 Q41 37 24 37 Q7 37 7 30 Z" fill="#9b6a3a" opacity={0.95} />
      <ellipse cx={24} cy={28} rx={8} ry={6} fill="#3f5a4c" />
      <ellipse cx={24} cy={28} rx={4} ry={2.8} fill="#6f8a5c" stroke="none" />
      <path d="M12 23 Q15 19.5 20 19" fill="none" stroke="#d9a873" strokeWidth={2} />
    </>
  ),
  fries: (
    <>
      {[[14, 9, -8], [19.5, 6, -3], [25, 5, 2], [30.5, 7, 6], [17, 12, -4], [28, 11, 4]].map(([x, y, r]) => <rect key={`${x}${y}`} x={x} y={y} width={5} height={20} rx={1.5} fill={C.sun} transform={`rotate(${r} ${x + 2.5} ${y + 10})`} />)}
      <path d="M11 21 L15.5 43 H32.5 L37 21 Q24 26 11 21 Z" fill={C.coral} />
      <path d="M20.5 32 Q24 35.5 27.5 32" fill="none" stroke="#fff" strokeWidth={2.4} />
    </>
  ),
  /* ---------- gifts ---------- */
  shark: (
    <>
      <path d="M4 28 Q12 16 29 18 L33 7.5 L37 19.5 Q44 22.5 44 28.5 Q36 36.5 18 34.5 L8.5 41 L10.5 32.5 Q6 31.5 4 28 Z" fill={C.sky} />
      <path d="M8 30.5 Q22 36 41 30" fill="none" stroke="#fff" strokeWidth={2.4} />
      <circle cx={35} cy={24} r={1.9} fill={K} stroke="none" />
      <ellipse cx={30} cy={28} rx={2} ry={1.3} fill={C.pink} stroke="none" />
    </>
  ),
  shades: (
    <>
      <path d="M4 16 H44" strokeWidth={3} />
      <path d="M5 16 H21 Q21 31 13 31 Q5 31 5 16 Z" fill={C.dark} />
      <path d="M27 16 H43 Q43 31 35 31 Q27 31 27 16 Z" fill={C.dark} />
      {hl(10, 20, 2.6, 1.4, -20)}
      {hl(32, 20, 2.6, 1.4, -20)}
    </>
  ),
  flowers: (
    <>
      <path d="M24 30 L20 14 M24 30 L28 13 M24 30 V18" strokeWidth={2.6} stroke={C.leaf} />
      <circle cx={18.5} cy={13} r={6} fill={C.coral} />
      <circle cx={29.5} cy={12} r={6} fill={C.sun} />
      <circle cx={24} cy={19} r={5.5} fill={C.lav} />
      <circle cx={18.5} cy={13} r={1.8} fill={C.sun} stroke="none" />
      <circle cx={29.5} cy={12} r={1.8} fill={C.coral} stroke="none" />
      <path d="M12 24 L24 44 L36 24 Z" fill={C.pink} />
      <path d="M20 31 L28 31" strokeWidth={2.6} />
    </>
  ),
  rock: (
    <>
      <path d="M7 36 Q5 24 13 17 Q19 9 29 11 Q41 14 42 27 Q43 38 31 40 Q15 42 7 36 Z" fill="#b9b0a6" />
      <path d="M26 20 L23 26 L28 29" fill="none" strokeWidth={2} opacity={0.6} />
      {hl(17, 20, 4, 2.2)}
    </>
  ),
  record: (
    <>
      <circle cx={24} cy={24} r={19} fill={C.dark} />
      <circle cx={24} cy={24} r={13.5} fill="none" stroke="#7a7090" strokeWidth={1.4} />
      <circle cx={24} cy={24} r={9.5} fill="none" stroke="#7a7090" strokeWidth={1.4} />
      <circle cx={24} cy={24} r={6} fill={C.coral} />
      <circle cx={24} cy={24} r={1.6} fill={K} stroke="none" />
      {hl(14, 14, 4, 1.6, -45)}
    </>
  ),
  plant: (
    <>
      <path d="M24 26 Q14 22 11 12 Q21 12 24 24 Z" fill={C.mint} />
      <path d="M24 26 Q34 20 38 10 Q27 11 24 24 Z" fill={C.leaf} />
      <path d="M24 26 Q22 15 26 6 Q30 15 24 26 Z" fill={C.mint} />
      <path d="M12 27 H36 L33 43 H15 Z" fill="#d98a5a" />
      <rect x={10} y={24} width={28} height={6} rx={2} fill="#e6a070" />
    </>
  ),
  novel: (
    <>
      <rect x={11} y={6} width={27} height={36} rx={3} fill={C.coral} />
      <rect x={11} y={6} width={6} height={36} rx={2} fill="#e5576b" />
      <rect x={21} y={13} width={12} height={8} rx={1.5} fill={C.paper} />
      <path d="M36 40 H14" stroke={C.paper} strokeWidth={2.4} />
    </>
  ),
  slippers: (
    <>
      <ellipse cx={24} cy={38} rx={19} ry={5.5} fill={C.coral} />
      {blob(23, 27, 14, 11, C.sun)}
      <path d="M32 23 Q41 23 42 27 Q37 30 31 28 Z" fill="#ff9a3c" />
      <circle cx={28} cy={20.5} r={2} fill={K} stroke="none" />
      {hl(16, 22, 3, 1.8)}
    </>
  ),
  game: (
    <>
      <rect x={7} y={9} width={34} height={30} rx={7} fill={C.lav} />
      <rect x={13} y={13} width={22} height={12} rx={2} fill="#bfe6d0" />
      <path d="M15.5 32 H22.5 M19 28.5 V35.5" strokeWidth={3.2} />
      <circle cx={30} cy={33.5} r={2.4} fill={C.coral} />
      <circle cx={35} cy={30} r={2.4} fill={C.sun} />
    </>
  ),
};

/** emoji (as it appears in text) → icon name */
export const EMOJI: Record<string, string> = {
  "🏝": "island", "👥": "residents", "✨": "sparkle", "📰": "news", "🗞": "news", "📖": "book",
  "☀": "sun", "🌅": "dawn", "🌇": "dusk", "🌙": "moon", "⚡": "bolt", "💰": "coin", "🔊": "speaker", "🔇": "mute",
  "⏸": "pause", "▶": "play", "⏭": "skip", "🔁": "replay", "📸": "camera", "📼": "tape", "🎬": "clapper",
  "❗": "alert", "💗": "heart", "💖": "heart", "❤": "heart", "💕": "hearts", "💞": "hearts", "💔": "heartbreak",
  "💬": "chat", "🤫": "whisper", "💭": "thought", "🤔": "thought", "📢": "megaphone", "📣": "megaphone",
  "🏪": "shop", "⚙": "gear", "🍵": "tea", "🌤": "suncloud", "🌶": "chili", "🎨": "palette", "🧠": "mind",
  "📜": "scroll", "🎵": "note", "🎲": "dice", "✏": "pencil", "📝": "pencil", "✍": "pencil", "🧳": "suitcase",
  "📍": "pin", "📌": "pin", "🧨": "boom", "🔮": "crystal", "📮": "mailbox", "🎉": "party", "🎊": "party",
  "🎤": "mic", "🍳": "pan", "🏆": "trophy", "⚔": "trophy", "💀": "ghost", "😵": "dizzy", "🌀": "dizzy",
  "🏠": "house", "🏡": "house", "☕": "cup", "⛲": "fountain", "🏖": "umbrella", "⚓": "anchor", "🌳": "tree",
  "🔭": "telescope", "⭐": "star", "🌟": "bigstar", "🎁": "gift", "🎈": "balloon", "🤝": "friend", "💧": "drop",
  "🩹": "bandaid", "❓": "question", "💤": "zzz", "💢": "anger",
  "😄": "face-happy", "😊": "face-happy", "😍": "face-love", "🥰": "face-love", "🙂": "face-ok", "😐": "face-meh",
  "😒": "face-meh", "😟": "face-worried", "😢": "face-sad", "😭": "face-sad", "😠": "face-angry", "😡": "face-angry",
  "🍜": "luosifen", "🌯": "jianbing", "🍰": "cake", "🍣": "sushi", "🍗": "chicken", "🍉": "watermelon", "🧆": "tofu",
  "🥟": "xiaolongbao", "🍦": "icecream", "🌰": "durian", "🍲": "hotpot", "🥒": "bittermelon", "🍮": "pudding",
  "🍠": "sweetpotato", "🧋": "bubbletea", "🥗": "cilantro", "🍙": "onigiri", "🍕": "pizza", "🥚": "egg", "🍟": "fries",
  "🦈": "shark", "🕶": "shades", "💐": "flowers", "🪨": "rock", "💿": "record", "🪴": "plant", "📕": "novel",
  "🩴": "slippers", "🎮": "game",
};

export function Icon({ name, size = "1.3em", className, style, title }: { name: string; size?: number | string; className?: string; style?: CSSProperties; title?: string }) {
  const body = ICONS[name];
  if (!body) return null;
  return (
    <svg className={className ? `ico-svg ${className}` : "ico-svg"} viewBox="-2 -2 52 52" width={size} height={size} style={style} aria-hidden={title ? undefined : true} role={title ? "img" : undefined}>
      {title && <title>{title}</title>}
      <g stroke={K} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">{body}</g>
    </svg>
  );
}

/** for use inside another <svg>: draws the icon centred at (x, y) */
export function SvgIcon({ name, x, y, size }: { name: string; x: number; y: number; size: number }) {
  const body = ICONS[name];
  if (!body) return null;
  return (
    <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox="-2 -2 52 52" overflow="visible" pointerEvents="none">
      <g stroke={K} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">{body}</g>
    </svg>
  );
}

const EMOJI_RE = /(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)/u;
/** Render text, swapping known emoji for drawn icons. Unknown emoji are dropped. */
export function rich(text: string | null | undefined, size: number | string = "1.25em"): ReactNode {
  if (!text) return text ?? null;
  if (!EMOJI_RE.test(text)) return text;
  const parts = text.split(EMOJI_RE);
  const out: ReactNode[] = [];
  parts.forEach((p, i) => {
    if (!p) return;
    if (i % 2 === 1) {
      const name = EMOJI[p.replace(/️/g, "")];
      if (name) out.push(<Icon key={i} name={name} size={size} />);
    } else out.push(p);
  });
  return out;
}
export const iconOf = (emoji: string) => EMOJI[emoji.replace(/️/g, "")];
