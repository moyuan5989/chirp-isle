import type { Stage, Character } from "../shared/types";
import type { CState } from "./store";

const STAGE_BONUS: Record<Stage, number> = { stranger: 0, acquaintance: 4, friend: 12, bestie: 25, dating: 30, married: 38, ex: -8, rival: -12 };
export function edgeOf(is: CState, a: string, b: string) {
  return is.rels[`${a}>${b}`] ?? { base: 0, mods: [], stage: "stranger" as Stage, crush: false, chatBonus: 0 };
}
export function opinionOf(is: CState, a: string, b: string) {
  const e = edgeOf(is, a, b);
  const v = e.base + e.mods.reduce((s, m) => s + m.value, 0) + e.chatBonus + STAGE_BONUS[e.stage];
  return Math.max(-100, Math.min(100, Math.round(v)));
}
export function moodOf(c: Character) {
  const n = c.needs;
  return Math.max(0, Math.min(100, 100 - n.hunger * 0.45 + (n.fun - 50) * 0.35 + (n.social - 50) * 0.3 - c.stress * 0.4));
}
export function moodEmoji(m: number) {
  return m >= 75 ? "😄" : m >= 55 ? "🙂" : m >= 35 ? "😐" : m >= 20 ? "😟" : "😢";
}
export function moodEmotion(c: Character) {
  if (c.asleep) return "sleepy" as const;
  const m = moodOf(c);
  return m >= 75 ? ("happy" as const) : m >= 40 ? ("neutral" as const) : c.stress > 50 ? ("nervous" as const) : ("sad" as const);
}
export const absOf = (is: { day: number; minute: number }) => is.day * 1440 + is.minute;
export function cx(...a: (string | false | null | undefined)[]) {
  return a.filter(Boolean).join(" ");
}
