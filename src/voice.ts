// Tiny WebAudio "voice beeps" (original babble synth) + UI sfx.
let ctx: AudioContext | null = null;
let muted = localStorage.getItem("ci-muted") === "1";
const subs = new Set<() => void>();
export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem("ci-muted", m ? "1" : "0");
  subs.forEach((f) => f());
}
export function onMute(f: () => void) {
  subs.add(f);
  return () => { subs.delete(f); };
}
function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.08, when = 0, slide = 0) {
  const a = ac();
  if (!a || muted) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
/** one syllable blip; pitch 0..1 */
export function blip(ch: string, pitch: number) {
  if (muted || !ch.trim() || /[，。！？、…—,.!?~～（）()“”"]/.test(ch)) return;
  const code = ch.codePointAt(0) ?? 0;
  const base = 170 + pitch * 330;
  const f = base * (1 + ((code % 7) - 3) * 0.045);
  tone(f, 0.055, "square", 0.028, 0, 1.08);
  tone(f * 2, 0.04, "sine", 0.02);
}
export const sfx = {
  tap: () => tone(660, 0.06, "sine", 0.06, 0, 1.3),
  pop: () => { tone(520, 0.07, "sine", 0.08, 0, 1.6); },
  open: () => { tone(440, 0.09, "triangle", 0.07); tone(660, 0.09, "triangle", 0.07, 0.07); tone(880, 0.12, "triangle", 0.07, 0.14); },
  good: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, "triangle", 0.07, i * 0.07)); },
  bad: () => { tone(330, 0.2, "sawtooth", 0.04, 0, 0.7); tone(247, 0.3, "sawtooth", 0.04, 0.15, 0.7); },
  love: () => { [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.22, "sine", 0.07, i * 0.09)); },
  levelup: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, "square", 0.035, i * 0.08)); },
  alert: () => { tone(880, 0.08, "triangle", 0.07); tone(1175, 0.12, "triangle", 0.07, 0.1); },
  news: () => { tone(392, 0.1, "triangle", 0.06); tone(523, 0.16, "triangle", 0.06, 0.1); },
};
