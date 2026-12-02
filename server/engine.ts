import type { BondKind,
  Island, Character, Edge, Stage, LocationId, ChronicleEntry, Toast, Personality, Look,
} from "../shared/types";
import { bondSentence, FOODS, GIFTS, LOC } from "../shared/content";
import { clamp, hashStr, pick, rand, shuffle, uid } from "./util";

export const DAY = 1440;
export const abs = (is: Island) => is.day * DAY + is.minute;

export function newIsland(id: string): Island {
  return {
    id,
    name: "叽喳岛",
    createdAt: Date.now(),
    onboarded: false,
    day: 1,
    minute: 8 * 60,
    storyteller: "daily",
    money: 600,
    energy: 6,
    energyMax: 6,
    characters: [],
    rels: {},
    scenes: [],
    requests: [],
    ambient: [],
    news: [],
    chronicle: [],
    toasts: [],
    topics: [],
    inventory: { onigiri: 2, icecream: 1, cake: 1, fries: 2, flowers: 1, rock: 1 },
    plannedBeats: [],
    lastRealTick: Date.now(),
    paused: false,
    speed: 1,
    llm: { calls: 0, day: "", inTok: 0, outTok: 0 },
    pendingLevelUps: [],
    chats: {},
    chatBudget: {},
    firsts: [],
    seq: 0,
  };
}

export function getChar(is: Island, id: string): Character | undefined {
  return is.characters.find((c) => c.id === id);
}
export function nameOf(is: Island, id: string) {
  return getChar(is, id)?.name ?? "某人";
}

export interface NewCharInput {
  name: string;
  pronoun: "他" | "她" | "TA";
  look: Look;
  personality: Personality;
  quirks: string[];
  catchphrase: string;
  backstory: string;
  speechStyle: string;
  barks: string[];
  romance: boolean;
  voice: { pitch: number; speed: number };
  favoriteFood?: string;
  worstFood?: string;
  lovedGift?: string;
  isPreset?: boolean;
}

export function addCharacter(is: Island, input: NewCharInput): Character {
  const id = uid("c");
  const foodPrefs: Record<string, number> = {};
  for (const f of FOODS) foodPrefs[f.id] = pick([-1, 0, 0, 0, 1, 1]);
  const fav = input.favoriteFood && foodPrefs[input.favoriteFood] !== undefined ? input.favoriteFood : pick(FOODS).id;
  let worst = input.worstFood && foodPrefs[input.worstFood] !== undefined ? input.worstFood : pick(FOODS).id;
  if (worst === fav) worst = FOODS.find((f) => f.id !== fav)!.id;
  foodPrefs[fav] = 2;
  foodPrefs[worst] = -2;
  const giftPrefs: Record<string, number> = {};
  for (const g of GIFTS) giftPrefs[g.id] = pick([-1, 0, 0, 1, 1]);
  const loved = input.lovedGift && giftPrefs[input.lovedGift] !== undefined ? input.lovedGift : pick(GIFTS).id;
  giftPrefs[loved] = 2;
  const hated = shuffle(GIFTS.filter((g) => g.id !== loved))[0].id;
  giftPrefs[hated] = -2;

  const usedHomes = new Set(is.characters.map((c) => c.homeIndex));
  let homeIndex = 0;
  while (usedHomes.has(homeIndex)) homeIndex++;

  const ch: Character = {
    id,
    name: input.name.slice(0, 12),
    pronoun: input.pronoun,
    look: input.look,
    personality: input.personality,
    quirks: input.quirks.slice(0, 3),
    catchphrase: input.catchphrase.slice(0, 30),
    backstory: input.backstory.slice(0, 300),
    speechStyle: input.speechStyle.slice(0, 160),
    barks: input.barks.slice(0, 10),
    romance: input.romance,
    voice: input.voice,
    foodPrefs,
    giftPrefs,
    favoriteFood: fav,
    worstFood: worst,
    needs: { hunger: 20 + rand() * 30, fun: 50 + rand() * 30, social: 40 + rand() * 30 },
    xp: 0,
    level: 1,
    stress: 10,
    memories: [],
    whisper: null,
    location: "homes",
    spot: freeSpot(is, "homes"),
    nextMoveAt: abs(is) + 5 + Math.floor(rand() * 30),
    busyUntil: 0,
    asleep: false,
    homeIndex,
    createdAt: abs(is),
    isPreset: input.isPreset,
  };
  for (const other of is.characters) {
    initEdge(is, ch, other);
    initEdge(is, other, ch);
  }
  is.characters.push(ch);
  is.chatBudget[id] = 8;
  return ch;
}

function similarity(a: Personality, b: Personality) {
  const d =
    Math.abs(a.energy - b.energy) + Math.abs(a.social - b.social) +
    Math.abs(a.frank - b.frank) + Math.abs(a.quirk - b.quirk);
  return 1 - d / 28; // 0..1
}

function initEdge(is: Island, a: Character, b: Character) {
  const seed = hashStr([a.id, b.id].sort().join("|"));
  const sim = similarity(a.personality, b.personality);
  const base = Math.round(-8 + seed * 18 + sim * 12);
  is.rels[`${a.id}>${b.id}`] = { base, mods: [], stage: "stranger", crush: false, chatBonus: 0 };
}

export function removeCharacter(is: Island, id: string) {
  is.characters = is.characters.filter((c) => c.id !== id);
  for (const k of Object.keys(is.rels)) if (k.startsWith(id + ">") || k.endsWith(">" + id)) delete is.rels[k];
  is.requests = is.requests.filter((r) => r.charId !== id && r.otherId !== id);
  is.scenes = is.scenes.filter((s) => s.status === "done" || !s.cast.includes(id));
  delete is.chats[id];
}

export function edge(is: Island, a: string, b: string): Edge {
  const k = `${a}>${b}`;
  if (!is.rels[k]) is.rels[k] = { base: 0, mods: [], stage: "stranger", crush: false, chatBonus: 0 };
  return is.rels[k];
}

export function opinion(is: Island, a: string, b: string): number {
  const e = edge(is, a, b);
  const mods = e.mods.reduce((s, m) => s + m.value, 0);
  return clamp(Math.round(e.base + mods + e.chatBonus + stageBonus(e.stage)), -100, 100);
}
function stageBonus(s: Stage) {
  switch (s) {
    case "acquaintance": return 4;
    case "friend": return 12;
    case "bestie": return 25;
    case "dating": return 30;
    case "married": return 38;
    case "ex": return -8;
    case "rival": return -12;
    default: return 0;
  }
}

export function addMod(is: Island, a: string, b: string, label: string, value: number, days: number, sceneId?: string) {
  const e = edge(is, a, b);
  e.mods.push({ label: label.slice(0, 24), value, expires: is.day + days, day: is.day, sceneId });
  if (e.mods.length > 14) e.mods.splice(0, e.mods.length - 14);
}

/** player-defined relationship between a and b (kind "none" clears it) */
export function applyBond(is: Island, a: string, b: string, kind: BondKind | "none", note = "") {
  const ca = getChar(is, a), cb = getChar(is, b);
  if (!ca || !cb || a === b) return;
  const ab = edge(is, a, b), ba = edge(is, b, a);
  for (const e of [ab, ba]) { delete e.bond; delete e.bondText; }
  ab.crush = false;
  if (kind === "none") return;
  const text = bondSentence(ca.name, cb.name, kind, note.slice(0, 10));
  const both = (base: number) => { for (const e of [ab, ba]) { e.bond = kind; e.bondText = text; e.base = base; } };
  switch (kind) {
    case "family": setStage(is, a, b, "friend"); both(Math.max(ab.base, 18)); ba.crush = false; break;
    case "oldfriend": setStage(is, a, b, "bestie"); both(Math.max(ab.base, 10)); break;
    case "colleague": setStage(is, a, b, "friend"); both(Math.max(ab.base, 3)); break;
    case "dating": setStage(is, a, b, "dating"); both(Math.max(ab.base, 10)); break;
    case "married": setStage(is, a, b, "married"); both(Math.max(ab.base, 12)); break;
    case "rival": setStage(is, a, b, "rival"); both(Math.min(ab.base, -6)); break;
    case "crush":
      if (ab.stage === "stranger") setStage(is, a, b, "acquaintance");
      ab.bond = "crush"; ab.bondText = text; ab.crush = true; ab.base = Math.max(ab.base, 14);
      ba.bondText = undefined;
      break;
  }
}
export const isKin = (is: Island, a: string, b: string) => edge(is, a, b).bond === "family";

export function setStage(is: Island, a: string, b: string, stage: Stage) {
  edge(is, a, b).stage = stage;
  edge(is, b, a).stage = stage;
}
export function stageOf(is: Island, a: string, b: string): Stage {
  return edge(is, a, b).stage;
}
export function partnerOf(is: Island, a: string): string | null {
  for (const c of is.characters) {
    if (c.id === a) continue;
    const s = stageOf(is, a, c.id);
    if (s === "dating" || s === "married") return c.id;
  }
  return null;
}
export function crushOf(is: Island, a: string): string | null {
  for (const c of is.characters) if (c.id !== a && edge(is, a, c.id).crush) return c.id;
  return null;
}

export function chron(
  is: Island, kind: ChronicleEntry["kind"], text: string, cast: string[],
  tone: ChronicleEntry["tone"] = "neutral", sceneId?: string,
) {
  is.chronicle.push({ id: uid("h"), day: is.day, minute: is.minute, kind, text, cast, tone, sceneId });
  if (is.chronicle.length > 400) is.chronicle.splice(0, is.chronicle.length - 400);
}

export function toast(is: Island, text: string, kind: Toast["kind"] = "info", extra: Partial<Toast> = {}) {
  is.toasts.push({ id: uid("t"), text, at: abs(is), kind, ...extra });
  if (is.toasts.length > 30) is.toasts.splice(0, is.toasts.length - 30);
}

export function remember(is: Island, charId: string, text: string) {
  const c = getChar(is, charId);
  if (!c || !text) return;
  c.memories.push({ day: is.day, text: text.slice(0, 60) });
  if (c.memories.length > 14) c.memories.splice(0, c.memories.length - 14);
}

export function addXp(is: Island, charId: string, n: number) {
  const c = getChar(is, charId);
  if (!c) return;
  c.xp += n;
  const need = c.level * 100;
  if (c.xp >= need) {
    c.xp -= need;
    c.level += 1;
    if (!is.pendingLevelUps.includes(c.id)) is.pendingLevelUps.push(c.id);
    toast(is, `🎉 ${c.name} 升到了 Lv.${c.level}！`, "levelup", { charId: c.id });
    chron(is, "event", `${c.name} 升到了 Lv.${c.level}`, [c.id], "good");
  }
}

export function freeSpot(is: Island, loc: LocationId, exceptId?: string): number {
  const used = new Set(is.characters.filter((c) => c.location === loc && c.id !== exceptId).map((c) => c.spot));
  const n = LOC[loc].spots.length;
  for (let i = 0; i < n; i++) if (!used.has(i)) return i;
  return Math.floor(rand() * n);
}

export function moveTo(is: Island, c: Character, loc: LocationId) {
  if (c.location === loc) return;
  c.location = loc;
  c.spot = freeSpot(is, loc, c.id);
}

export function moodOf(c: Character): number {
  // 0..100
  const n = c.needs;
  return clamp(100 - n.hunger * 0.45 + (n.fun - 50) * 0.35 + (n.social - 50) * 0.3 - c.stress * 0.4, 0, 100);
}

export function activeNegative(is: Island, a: string, b: string) {
  return edge(is, a, b).mods.some((m) => m.value <= -10 && m.expires > is.day);
}

export function expireMods(is: Island) {
  for (const e of Object.values(is.rels)) {
    e.mods = e.mods.filter((m) => m.expires > is.day);
    e.chatBonus = Math.max(0, e.chatBonus - 1.5);
  }
}
