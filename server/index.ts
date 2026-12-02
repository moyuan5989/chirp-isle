import { ROOT } from "./env";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import express, { type Request, type Response } from "express";
import type { BondKind, Island, ClientState, Character, Look, Personality, LocationId } from "../shared/types";
import { PRESETS } from "../shared/presets";
import { ITEMS, LOC, BODY_COLORS, HAIR_COLORS } from "../shared/content";
import { load, markDirty, reset, validSid, recentlyActive, flushNow } from "./store";
import { tick, initDay, forceNextMorning, skipAhead } from "./sim";
import { remember, applyBond, addXp,
  abs, addCharacter, removeCharacter, getChar, chron, toast, stageOf, type NewCharInput,
} from "./engine";
import { createScene, resolveScene, pendingScenes, lockedIds } from "./director";
import { TPL } from "./templates";
import { resolveRequest, feed, levelUpReward } from "./requests";
import { writeScene, writeNews, writeMind, fallbackNews, designCharacter, chatReply, fallbackScript } from "./writer";
import { llmEnabled, llmStats, canCall } from "./llm";
import { pick, shuffle, clamp } from "./util";
import { judgeChat, CHAT_EFFECT, LEVELS } from "./decide";

const PORT = Number(process.env.PORT || 4580);
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", true);
app.use(express.json({ limit: "64kb" }));

// ---------- session ----------
function sidOf(req: Request, res: Response): string {
  const raw = req.headers.cookie ?? "";
  const m = raw.match(/(?:^|;\s*)cisid=([a-z0-9]+)/);
  if (m && validSid(m[1])) return m[1];
  const sid = crypto.randomBytes(12).toString("hex");
  res.setHeader("Set-Cookie", `cisid=${sid}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
  return sid;
}

type Handler = (is: Island, req: Request, res: Response) => unknown | Promise<unknown>;
function route(handler: Handler, opts: { tick?: boolean } = {}) {
  return async (req: Request, res: Response) => {
    const sid = sidOf(req, res);
    const is = load(sid);
    try {
      if (opts.tick !== false) tick(is, Date.now(), !!req.body?.paused);
      const out = await handler(is, req, res);
      markDirty(sid);
      if (!res.headersSent) res.json(out ?? { ok: true });
    } catch (e) {
      console.error(e);
      markDirty(sid);
      if (!res.headersSent) res.status(500).json({ ok: false, error: e instanceof Error ? e.message : "server error" });
    }
  };
}

function snapshot(is: Island): ClientState {
  const { scenes, chats: _c, ...rest } = is;
  const characters = is.characters.map((c) => {
    const { foodPrefs: _f, giftPrefs: _g, favoriteFood: _ff, worstFood: _wf, chatter: _ch, ...pub } = c;
    return pub as unknown as Character;
  });
  return {
    island: {
      ...rest,
      characters,
      chronicle: is.chronicle.slice(-160),
      scenes: scenes.slice(-80).map(({ script: _s, ...s }) => ({ ...s, title: _s?.title } as Omit<typeof s, "script"> & { title?: string })),
    },
    serverTime: Date.now(),
    llmReady: llmEnabled && canCall(is),
  };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const spendEnergy = (is: Island, n: number) => {
  if (is.energy < n) throw new Error(`体力不够（需要 ${n} 点，明天早上恢复）`);
  is.energy -= n;
};

// ---------- API ----------
app.post("/api/state", route((is) => snapshot(is)));

app.post("/api/onboard", route((is, req) => {
  if (is.onboarded) return snapshot(is);
  is.name = str(req.body.name, 10) || "叽喳岛";
  const st = req.body.storyteller;
  if (st === "cozy" || st === "daily" || st === "drama") is.storyteller = st;
  const keys: string[] = Array.isArray(req.body.presets) ? req.body.presets : [];
  const overrides = req.body.overrides && typeof req.body.overrides === "object" ? req.body.overrides : {};
  is.day = 0;
  const idOf: Record<string, string> = {};
  for (const p of PRESETS.filter((x) => keys.includes(x.key))) {
    const ov = overrides[p.key];
    let input: NewCharInput = { ...p, isPreset: true };
    if (ov && typeof ov === "object") {
      try { input = { ...parseChar({ ...p, ...ov }), isPreset: true }; } catch { /* keep the preset as is */ }
    }
    idOf[`preset:${p.key}`] = addCharacter(is, input).id;
  }
  applyRelations(is, req.body.relations, (x) => idOf[x] ?? x);
  for (const c of is.characters) chron(is, "event", `${c.name} 搬到了岛上`, [c.id], "neutral");
  is.onboarded = true;
  is.day = 1;
  is.minute = 8 * 60;
  is.lastRealTick = Date.now();
  initDay(is);
  is.mindDue = true;
  // founding issue (day 0)
  is.news.push({ day: 0, headline: "", subhead: "", stories: [], weather: "", fortune: "", classified: "", status: "generating", read: false });
  // a gentle opening scene after a minute
  if (is.characters.length >= 2) {
    // residents the player made themselves get the first scene
    const mine = is.characters.filter((c) => !c.isPreset);
    const cast = [...shuffle(mine), ...shuffle(is.characters.filter((c) => c.isPreset))].slice(0, Math.min(4, is.characters.length)).map((c) => c.id);
    createScene(is, cast.length >= 3 ? "group" : "meet", cast, { source: "director", at: abs(is) + 25, extra: { activity: "开岛纪念野餐" }, location: "plaza" });
  }
  toast(is, `🏝️ 欢迎来到${is.name}！点点居民头上的气泡，看看他们需要什么`, "info");
  return snapshot(is);
}, { tick: false }));

function parseLook(v: any): Look {
  const one = <T extends string>(x: unknown, allowed: readonly T[], d: T): T => (allowed.includes(x as T) ? (x as T) : d);
  return {
    shape: one(v?.shape, ["round", "bean", "pear", "square", "drop"] as const, "round"),
    color: one(v?.color, BODY_COLORS, BODY_COLORS[0]),
    eyes: one(v?.eyes, ["dot", "shiny", "sleepy", "smile", "wide"] as const, "dot"),
    brows: one(v?.brows, ["none", "thin", "thick", "worried"] as const, "thin"),
    hair: one(v?.hair, ["none", "tuft", "sprout", "bowl", "spiky", "bun", "pigtails", "long", "beanie", "cap", "catears", "bow", "crown", "chef", "afro", "side"] as const, "none"),
    hairColor: one(v?.hairColor, HAIR_COLORS, HAIR_COLORS[0]),
    accessory: one(v?.accessory, ["none", "glasses", "sunglasses", "bandaid", "scarf", "mustache", "freckles", "headphones", "flower", "monocle"] as const, "none"),
    blush: !!v?.blush,
    belly: !!v?.belly,
  };
}
function parsePersonality(v: any): Personality {
  const n = (x: unknown) => Math.max(0, Math.min(7, Math.round(Number(x) || 0)));
  return { energy: n(v?.energy), social: n(v?.social), frank: n(v?.frank), quirk: n(v?.quirk) };
}
/** a rename after the island opened is an event: text that still says the old name gets updated, history stays as it was */
function renameResident(is: Island, c: Character, to: string) {
  const from = c.name;
  const sub = (s: string) => (from.length >= 2 ? s.replaceAll(from, to) : s);
  for (const o of is.characters) {
    for (const m of o.memories) m.text = sub(m.text);
    if (o.whisper) o.whisper.text = sub(o.whisper.text);
    if (o.concern) o.concern.text = sub(o.concern.text);
    if (o.chatter) for (const l of o.chatter) l.text = sub(l.text);
  }
  for (const e of Object.values(is.rels)) {
    if (e.bondText) e.bondText = sub(e.bondText);
    for (const m of e.mods) m.label = sub(m.label);
  }
  is.topics = is.topics.map(sub);
  for (const sc of is.scenes) {
    if (sc.status === "done") continue;
    if (sc.teaser) sc.teaser = sub(sc.teaser);
    if (sc.script && from.length >= 2) sc.script = JSON.parse(JSON.stringify(sc.script).replaceAll(from, to));
  }
  c.formerNames = [...(c.formerNames ?? []).filter((n) => n !== to), from].slice(-3);
  for (const o of is.characters) if (o.id !== c.id) remember(is, o.id, `${from}改名叫${to}了`);
  remember(is, c.id, `我把名字从${from}改成了${to}`);
  chron(is, "event", `${from} 改名叫 ${to} 了`, [c.id], "neutral");
  toast(is, `✏️ ${from} 改名叫 ${to} 了`, "info");
}

const BOND_IDS = new Set(["family", "oldfriend", "colleague", "dating", "married", "crush", "rival"]);
function applyRelations(is: Island, list: unknown, resolve: (x: string) => string, allowClear = false) {
  if (!Array.isArray(list)) return;
  for (const r of list.slice(0, 40)) {
    const a = resolve(String(r?.a ?? "")), b = resolve(String(r?.b ?? ""));
    const kind = String(r?.kind ?? "");
    if (!getChar(is, a) || !getChar(is, b) || a === b) continue;
    if (kind === "none" && allowClear) applyBond(is, a, b, "none");
    else if (BOND_IDS.has(kind)) applyBond(is, a, b, kind as BondKind, str(r?.note, 10));
  }
}
function parseChar(b: any): NewCharInput {
  const name = str(b.name, 8);
  if (!name) throw new Error("名字不能为空");
  const arr = (x: unknown, n: number, len: number) => (Array.isArray(x) ? x.map((s) => str(s, len)).filter(Boolean).slice(0, n) : []);
  return {
    name,
    pronoun: ["他", "她", "TA"].includes(b.pronoun) ? b.pronoun : "TA",
    look: parseLook(b.look),
    personality: parsePersonality(b.personality),
    quirks: arr(b.quirks, 3, 24),
    catchphrase: str(b.catchphrase, 24) || "……",
    backstory: str(b.backstory, 300),
    speechStyle: str(b.speechStyle, 120) || "普通地说话",
    barks: arr(b.barks, 10, 30),
    romance: b.romance !== false,
    voice: { pitch: Math.max(0, Math.min(1, Number(b.voice?.pitch ?? 0.5))), speed: Math.max(0, Math.min(1, Number(b.voice?.speed ?? 0.5))) },
    favoriteFood: ITEMS[b.favoriteFood]?.kind === "food" ? b.favoriteFood : undefined,
    worstFood: ITEMS[b.worstFood]?.kind === "food" ? b.worstFood : undefined,
    lovedGift: ITEMS[b.lovedGift]?.kind === "gift" ? b.lovedGift : undefined,
  };
}

app.post("/api/character/design", route(async (is, req) => {
  const d = str(req.body.description, 300);
  if (!d) throw new Error("先写一句描述吧");
  if (!llmEnabled || !canCall(is)) throw new Error("AI 暂时不可用，请手动捏人");
  const out = await designCharacter(is, d);
  return { ok: true, sheet: out };
}, { tick: false }));

app.post("/api/character", route((is, req) => {
  if (is.characters.length >= 16) throw new Error("小岛住满了（最多 16 人）");
  const input = parseChar(req.body);
  if (!input.barks.length) input.barks = [input.catchphrase];
  const c = addCharacter(is, input);
  applyRelations(is, (Array.isArray(req.body.relations) ? req.body.relations : []).map((r: any) => ({ ...r, a: c.id, b: r?.to })), (x) => x);
  if (is.onboarded) {
    chron(is, "event", `${c.name} 搬到了岛上`, [c.id], "good");
    toast(is, `🏠 ${c.name} 搬进了${is.name}！`, "info", { charId: c.id });
  }
  if (is.onboarded && is.characters.length >= 2) {
    const others = shuffle(is.characters.filter((o) => o.id !== c.id && !o.asleep)).slice(0, 3).map((o) => o.id);
    if (others.length) createScene(is, "newcomer", [c.id, ...others], { source: "player", at: abs(is) + 10 });
  }
  return { ok: true, id: c.id, state: snapshot(is) };
}));

app.put("/api/character/:id", route((is, req) => {
  const c = getChar(is, String(req.params.id));
  if (!c) throw new Error("居民不存在");
  const input = parseChar({ ...c, ...req.body });
  if (input.name !== c.name) {
    if (is.characters.some((o) => o.id !== c.id && o.name === input.name)) throw new Error(`岛上已经有一位叫 ${input.name} 的居民了`);
    if (is.onboarded) renameResident(is, c, input.name);
  }
  Object.assign(c, {
    name: input.name, pronoun: input.pronoun, look: input.look, personality: input.personality, quirks: input.quirks,
    catchphrase: input.catchphrase, backstory: input.backstory, speechStyle: input.speechStyle, romance: input.romance, voice: input.voice,
    barks: input.barks.length ? input.barks : c.barks,
  });
  applyRelations(is, (Array.isArray(req.body.relations) ? req.body.relations : []).map((r: any) => ({ ...r, a: c.id, b: r?.to })), (x) => x, true);
  return snapshot(is);
}));

app.delete("/api/character/:id", route((is, req) => {
  const c = getChar(is, String(req.params.id));
  if (!c) throw new Error("居民不存在");
  removeCharacter(is, c.id);
  if (is.onboarded) chron(is, "event", `${c.name} 搬离了小岛`, [], "neutral");
  return snapshot(is);
}));

app.post("/api/scene/:id/open", route((is, req) => {
  const sc = is.scenes.find((s) => s.id === req.params.id);
  if (!sc) throw new Error("这段剧情找不到了");
  if (sc.status === "done") {
    if (!sc.script) throw new Error("这件事发生在你不在的时候，没有留下录像（但日报里有报道）");
    const ending = sc.script.endings.find((e) => e.key === sc.endingKey);
    return { ok: true, replay: true, scene: { ...sc, script: { ...sc.script, endings: ending ? [ending] : [] } } };
  }
  if (sc.status !== "live") {
    if (sc.status === "ready" || sc.script) {
      // allow early watching once ready
    } else throw new Error("剧情还在准备中……");
  }
  sc.watched = true;
  if (sc.status !== "live") {
    sc.status = "live";
    for (const id of sc.cast) {
      const c = getChar(is, id);
      if (c) c.busyUntil = abs(is) + 220;
    }
  }
  const { endings: _e, ...rest } = sc.script!;
  return { ok: true, replay: false, scene: { ...sc, script: { ...rest, endings: [] } } };
}));

app.post("/api/scene/:id/choose", route((is, req) => {
  const sc = is.scenes.find((s) => s.id === req.params.id);
  if (!sc) throw new Error("这段剧情找不到了");
  if (sc.status !== "done") resolveScene(is, sc, typeof req.body.option === "string" ? req.body.option : null);
  const ending = sc.script?.endings.find((e) => e.key === sc.endingKey);
  return { ok: true, endingKey: sc.endingKey, ending, effects: sc.effects ?? [], state: snapshot(is) };
}));

app.post("/api/request/:id", route((is, req) => {
  const r = resolveRequest(is, String(req.params.id), str(req.body.option, 40));
  return { ...r, state: snapshot(is) };
}));

app.post("/api/feed", route((is, req) => {
  const r = feed(is, str(req.body.charId, 40), str(req.body.itemId, 40));
  return { ...r, state: snapshot(is) };
}));

app.post("/api/shop/buy", route((is, req) => {
  const item = ITEMS[str(req.body.itemId, 40)];
  const qty = Math.max(1, Math.min(9, Number(req.body.qty) || 1));
  if (!item) throw new Error("没有这个商品");
  if (is.money < item.price * qty) throw new Error("金币不够");
  is.money -= item.price * qty;
  is.inventory[item.id] = (is.inventory[item.id] ?? 0) + qty;
  return { ok: true, state: snapshot(is) };
}));

app.post("/api/action/matchmake", route((is, req) => {
  const a = getChar(is, str(req.body.a, 40));
  const b = getChar(is, str(req.body.b, 40));
  if (!a || !b || a.id === b.id) throw new Error("请选两位不同的居民");
  if (lockedIds(is).has(a.id) || lockedIds(is).has(b.id)) throw new Error("他们之中有人正在忙别的剧情");
  spendEnergy(is, 1);
  const st = stageOf(is, a.id, b.id);
  const tpl = st === "stranger" ? "meet" : st === "dating" || st === "married" ? "date" : pick(["hangout", "hangout", "advice", "compete", "cooking"]);
  const extra: Record<string, string> = tpl === "compete" ? { contest: pick(["吃辣大赛", "沙雕比赛", "瞪眼不眨比赛"]) } : tpl === "cooking" ? { dish: pick(Object.keys(ITEMS).filter((k) => ITEMS[k].kind === "food")) } : { topic: is.topics.length ? pick(is.topics) : "" };
  const sc = createScene(is, tpl, [a.id, b.id], { source: "player", extra });
  chron(is, "player", `你撮合了 ${a.name} 和 ${b.name}`, [a.id, b.id], "neutral");
  return { ok: true, sceneId: sc.id, state: snapshot(is) };
}));

app.post("/api/action/whisper", route((is, req) => {
  const c = getChar(is, str(req.body.charId, 40));
  const text = str(req.body.text, 60);
  if (!c || !text) throw new Error("要选一位居民并写下念头");
  if (lockedIds(is).has(c.id)) throw new Error(`${c.name} 正在忙别的剧情`);
  spendEnergy(is, 1);
  c.whisper = { text, day: is.day };
  const locked = lockedIds(is);
  const others = is.characters.filter((o) => o.id !== c.id && !locked.has(o.id));
  const mentioned = others.find((o) => text.includes(o.name));
  const partner = mentioned ?? (others.length && Math.random() < 0.7 ? pick(others) : undefined);
  const sc = createScene(is, "whisper", partner ? [c.id, partner.id] : [c.id], { source: "player", extra: { prompt: text } });
  chron(is, "player", `你对 ${c.name} 说了悄悄话：“${text}”`, [c.id], "neutral");
  return { ok: true, sceneId: sc.id, state: snapshot(is) };
}));

app.post("/api/action/topic", route((is, req) => {
  const text = str(req.body.text, 30);
  if (!text) throw new Error("写一个话题吧");
  spendEnergy(is, 1);
  is.topics = [text, ...is.topics.filter((t) => t !== text)].slice(0, 6);
  chron(is, "player", `你在岛上散播了一个话题：“${text}”`, [], "neutral");
  toast(is, `📢 “${text}”成了岛上的新话题`, "info");
  return { ok: true, state: snapshot(is) };
}));

app.post("/api/action/direct", route((is, req) => {
  const ids: string[] = Array.isArray(req.body.cast) ? req.body.cast.map((x: unknown) => str(x, 40)) : [];
  const cast = [...new Set(ids)].filter((id) => getChar(is, id)).slice(0, 4);
  const prompt = str(req.body.prompt, 120);
  if (!cast.length || !prompt) throw new Error("选好演员并写下情境");
  if (cast.some((c) => lockedIds(is).has(c))) throw new Error("有演员正在忙别的剧情，等一会儿吧");
  spendEnergy(is, 2);
  const loc = str(req.body.location, 20) as LocationId;
  const sc = createScene(is, "custom", cast, { source: "player", extra: { prompt, loc: LOC[loc] ? loc : "" }, at: abs(is) + 5 });
  chron(is, "player", `你导演了一场戏：“${prompt}”`, cast, "neutral");
  return { ok: true, sceneId: sc.id, state: snapshot(is) };
}));

app.post("/api/chat/:id", route(async (is, req) => {
  const c = getChar(is, String(req.params.id));
  if (!c) throw new Error("居民不存在");
  const msg = str(req.body.message, 120);
  if (!msg) throw new Error("说点什么吧");
  if ((is.chatBudget[c.id] ?? 0) <= 0) {
    return { ok: true, reply: `${c.name}打了个大哈欠：今天聊太多了，明天再来找我玩吧！`, emotion: "sleepy", budget: 0 };
  }
  is.chatBudget[c.id] = (is.chatBudget[c.id] ?? 8) - 1;
  // the engine decides how the message lands (decision model → dice), the writer performs it
  const j = await judgeChat(is, c, msg);
  if (j) console.log(`[decide] ${j.source} ${j.ms}ms ${c.name}: ${j.intent} → ${LEVELS[j.level]}${j.unsafe ? " UNSAFE" : ""}`);
  // plain insults aren't filtered: they land, hurt, and are remembered. Anything else flagged (sexual, real-world politics…) is ignored.
  // (the decision model's "unsafe" also covers abuse, and it often reads a put-down as "teasing")
  if (j?.unsafe && (j.intent === "冒犯或贬低" || j.intent === "开玩笑调侃" || j.level <= 1)) j.level = 0;
  else if (j?.unsafe) {
    return { ok: true, reply: `${c.name}歪着脑袋：诶？这种话我听不懂啦……我们聊点别的吧？`, emotion: "nervous", budget: is.chatBudget[c.id], effect: { blocked: true } };
  }
  const hist = (is.chats[c.id] ??= []);
  hist.push({ role: "user", text: msg });
  let reply = "", emotion: any = "neutral";
  try {
    const r = await chatReply(is, c, hist, j ? { intent: j.intent, feeling: LEVELS[j.level] } : undefined);
    reply = r.reply.slice(0, 120);
    emotion = r.emotion;
  } catch {
    reply = pick(c.barks.length ? c.barks : [c.catchphrase]);
    emotion = "thinking";
  }
  hist.push({ role: "assistant", text: reply, emotion });
  if (hist.length > 30) hist.splice(0, hist.length - 30);
  const short = msg.slice(0, 24);
  if (j) {
    const fx = CHAT_EFFECT[j.level];
    c.stress = clamp(c.stress + fx.stress, 0, 100);
    c.needs.social = clamp(c.needs.social + fx.social, 0, 100);
    c.needs.fun = clamp(c.needs.fun + fx.fun, 0, 100);
    if (fx.xp) addXp(is, c.id, fx.xp);
    // strong reactions are remembered (and come up in the nightly reflection); otherwise every third message
    if (j.level <= 1 && (j.intent === "冒犯或贬低" || j.intent === "开玩笑调侃")) remember(is, c.id, `岛主说了${j.level === 0 ? "很伤人" : "让我不舒服"}的话：“${short}”`);
    else if (j.intent === "表白或示爱") remember(is, c.id, `岛主对我说：“${short}”，我${j.level >= 3 ? "心里怦怦跳" : "不知道怎么回应"}`);
    else if (j.intent === "夸奖" && j.level >= 3) remember(is, c.id, `岛主夸我：“${short}”`);
    else if (hist.filter((h) => h.role === "user").length % 3 === 1) remember(is, c.id, `岛主来找我聊天，说：“${short}”`);
  } else {
    c.needs.social = Math.min(100, c.needs.social + 6);
    if (hist.filter((h) => h.role === "user").length % 3 === 1) remember(is, c.id, `岛主来找我聊天，说：“${short}”`);
  }
  return { ok: true, reply, emotion, budget: is.chatBudget[c.id], effect: j ? { level: j.level, feeling: LEVELS[j.level], intent: j.intent } : null };
}, { tick: false }));

app.post("/api/chat/:id/history", route((is, req) => {
  const c = getChar(is, String(req.params.id));
  return { ok: true, history: c ? is.chats[c.id] ?? [] : [], budget: c ? is.chatBudget[c.id] ?? 8 : 0 };
}, { tick: false }));

app.post("/api/levelup/:id", route((is, req) => {
  const kind = req.body.kind === "catchphrase" || req.body.kind === "quirk" ? req.body.kind : "money";
  const r = levelUpReward(is, String(req.params.id), kind, str(req.body.text, 30));
  return { ...r, state: snapshot(is) };
}));

app.post("/api/news/read", route((is, req) => {
  const n = is.news.find((x) => x.day === Number(req.body.day));
  if (n) n.read = true;
  return { ok: true };
}, { tick: false }));

app.post("/api/settings", route((is, req) => {
  const st = req.body.storyteller;
  if (st === "cozy" || st === "daily" || st === "drama") is.storyteller = st;
  if (typeof req.body.speed === "number") is.speed = Math.max(1, Math.min(4, req.body.speed));
  if (typeof req.body.name === "string" && str(req.body.name, 10)) is.name = str(req.body.name, 10);
  if (typeof req.body.hold === "boolean") is.paused = req.body.hold;
  return snapshot(is);
}));

app.post("/api/skip", route((is) => {
  if (!is.onboarded) throw new Error("还没开岛");
  const skipped = skipAhead(is);
  return { ...snapshot(is), skipped };
}));

app.post("/api/sleep", route((is) => {
  if (!is.onboarded) throw new Error("还没开岛");
  for (const sc of pendingScenes(is)) if (sc.status === "live") resolveScene(is, sc, null);
  forceNextMorning(is);
  return snapshot(is);
}));

app.post("/api/reset", route((_is, req, res) => {
  const sid = sidOf(req, res);
  return snapshot(reset(sid));
}, { tick: false }));

app.get("/api/health", (_req, res) => res.json({ ok: true, llm: llmStats(), active: recentlyActive(10 * 60_000).length }));

// ---------- background jobs: scene writing & news ----------
const inflight = new Set<string>();
async function runJobs() {
  for (const is of recentlyActive(30 * 60_000)) {
    const busy = [...inflight].filter((k) => k.startsWith(is.id)).length;
    if (busy >= 3) continue;
    const sc = is.scenes
      .filter((s) => s.status === "queued" && !inflight.has(`${is.id}:${s.id}`))
      .sort((a, b) => Number(a.source === "director") - Number(b.source === "director") || (a.day * 1440 + a.time) - (b.day * 1440 + b.time))[0];
    if (sc) {
      const key = `${is.id}:${sc.id}`;
      inflight.add(key);
      sc.status = "generating";
      (async () => {
        try {
          if (!llmEnabled || !canCall(is)) throw new Error("llm off");
          sc.script = await writeScene(is, sc);
          sc.fallback = false;
        } catch (e) {
          sc.script = fallbackScript(is, sc);
          sc.fallback = true;
          sc.error = e instanceof Error ? e.message : String(e);
        } finally {
          if (sc.status === "generating") sc.status = "ready";
          inflight.delete(key);
          markDirty(is.id);
        }
      })();
      continue;
    }
    if (is.mindDue && !inflight.has(`${is.id}:mind`) && is.characters.length) {
      const key = `${is.id}:mind`;
      inflight.add(key);
      is.mindDue = false;
      (async () => {
        try {
          if (!llmEnabled || !canCall(is)) throw new Error("llm off");
          await writeMind(is);
        } catch (e) {
          console.error("mind", e instanceof Error ? e.message : e);
        } finally {
          inflight.delete(key);
          markDirty(is.id);
        }
      })();
      continue;
    }
    const issue = is.news.find((n) => n.status === "generating" && !inflight.has(`${is.id}:news${n.day}`));
    if (issue) {
      const key = `${is.id}:news${issue.day}`;
      inflight.add(key);
      (async () => {
        try {
          if (!llmEnabled || !canCall(is)) throw new Error("llm off");
          await writeNews(is, issue);
          toast(is, issue.day === 0 ? `🗞️ 《叽喳岛日报》创刊号出炉了！` : `🗞️ 今天的《叽喳岛日报》到了：${issue.headline}`, "news");
        } catch {
          fallbackNews(is, issue);
          toast(is, `🗞️ 今天的《叽喳岛日报》到了`, "news");
        } finally {
          inflight.delete(key);
          markDirty(is.id);
        }
      })();
    }
  }
}
setInterval(() => { runJobs().catch((e) => console.error("jobs", e)); }, 800);

// ---------- static client ----------
const dist = path.join(ROOT, "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: "1h", index: false }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(PORT, "127.0.0.1", () => {
  console.log(`🏝️  Chirp Isle on http://127.0.0.1:${PORT}  llm=${llmEnabled ? llmStats().model : "off"}`);
});
process.on("exit", () => flushNow());
void TPL;
