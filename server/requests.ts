import type { Island, Request, Character, LocationId, Emotion } from "../shared/types";
import { ITEMS, LOC, GIFTS } from "../shared/content";
import { isKin,
  abs, getChar, nameOf, opinion, stageOf, addMod, addXp, toast, chron, moveTo, remember, activeNegative, edge,
} from "./engine";
import { createScene, pendingScenes } from "./director";
import { clamp, pick, rand, shuffle, uid } from "./util";

const MAX_ACTIVE = 3;

function has(is: Island, charId: string, kind: Request["kind"]) {
  return is.requests.some((r) => r.charId === charId && r.kind === kind);
}

function push(is: Island, r: Omit<Request, "id" | "createdAt" | "expiresAt">, ttl = 300) {
  const now = abs(is);
  is.requests.push({ ...r, id: uid("r"), createdAt: now, expiresAt: now + ttl });
}

export function genRequests(is: Island) {
  const now = abs(is);
  is.requests = is.requests.filter((r) => r.expiresAt > now && getChar(is, r.charId));
  if (is.requests.filter((r) => r.kind !== "levelup").length >= MAX_ACTIVE) return;
  const inScene = new Set(pendingScenes(is).filter((s) => s.status === "live").flatMap((s) => s.cast));
  for (const c of shuffle(is.characters)) {
    if (c.asleep || inScene.has(c.id) || is.requests.some((r) => r.charId === c.id)) continue;
    if (rand() > 0.14) continue;
    const r = makeRequest(is, c);
    if (r) {
      push(is, r);
      return; // at most one new request per check
    }
  }
}

function makeRequest(is: Island, c: Character): Omit<Request, "id" | "createdAt" | "expiresAt"> | null {
  const others = is.characters.filter((o) => o.id !== c.id);
  if (c.needs.hunger > 62 && !has(is, c.id, "hungry")) {
    return { charId: c.id, kind: "hungry", text: pick([`肚子咕咕叫……有吃的吗？`, `好饿啊，饿到想啃自己的拖鞋。`, `能给我点吃的吗？什么都行！（除了奇怪的东西）`]), options: [] };
  }
  if (c.stress > 40 && !has(is, c.id, "sad")) {
    return {
      charId: c.id, kind: "sad", text: pick([`唉……今天什么都不顺。`, `我有点不开心，但也说不上为什么。`, `你能陪我待一会儿吗？`]),
      options: [{ key: "joke", label: "讲个笑话" }, { key: "hug", label: "给个抱抱" }, { key: "walk", label: "带TA去散步" }],
    };
  }
  const grudge = others.find((o) => activeNegative(is, c.id, o.id));
  if (grudge && !has(is, c.id, "makeup") && rand() < 0.6) {
    return {
      charId: c.id, kind: "makeup", otherId: grudge.id, text: `我和${grudge.name}吵架了……其实我也不想这样。`,
      options: [{ key: "help", label: "我来帮你们和好" }, { key: "time", label: "先冷静几天吧" }],
    };
  }
  if (c.needs.fun < 30 && !has(is, c.id, "bored")) {
    const locs = shuffle(["beach", "plaza", "hill", "forest", "pier", "cafe"] as LocationId[]).slice(0, 3);
    return {
      charId: c.id, kind: "bored", text: pick([`好无聊啊……有什么好玩的地方吗？`, `我已经数完了天上所有的云。`, `无聊到开始和自己猜拳了。`]),
      options: locs.map((l) => ({ key: l, label: `去${LOC[l].name}` })),
    };
  }
  const want = others.filter((o) => ["stranger", "acquaintance"].includes(stageOf(is, c.id, o.id)) && opinion(is, c.id, o.id) >= 8);
  if (want.length && rand() < 0.5) {
    const o = pick(want);
    return {
      charId: c.id, kind: "befriend", otherId: o.id, text: `我想和${o.name}交朋友，但不知道怎么开口……`,
      options: [{ key: "intro", label: "我来介绍你们认识" }, { key: "self", label: "你自己去打个招呼吧" }],
    };
  }
  if (others.length && rand() < 0.45) {
    const o = pick(others);
    return {
      charId: c.id, kind: "opinion", otherId: o.id, text: `你觉得我和${o.name}……怎么样？`,
      options: [{ key: "great", label: "超配的！" }, { key: "ok", label: "还行吧" }, { key: "no", label: "不太合适" }],
    };
  }
  if (rand() < 0.4) {
    const loved = GIFTS.filter((g) => (c.giftPrefs[g.id] ?? 0) >= 1);
    const g = pick(loved.length ? loved : GIFTS);
    return {
      charId: c.id, kind: "gift", text: `我好想要一个${g.emoji}${g.name}……`,
      options: [{ key: g.id, label: (is.inventory[g.id] ?? 0) > 0 ? `送给TA（背包里有）` : `买给TA（${g.price}金币）` }, { key: "later", label: "下次吧" }],
    };
  }
  return null;
}

export interface ReactResult {
  ok: boolean;
  error?: string;
  line?: string;
  emotion?: Emotion;
  notes?: string[];
  charId?: string;
  sceneId?: string;
}

function reward(is: Island, c: Character, xp: number, coins: number, notes: string[]) {
  addXp(is, c.id, xp);
  if (coins) {
    is.money += coins;
    notes.push(`💰 +${coins} 金币（${c.name}的谢礼）`);
  }
  notes.push(`✨ ${c.name} 幸福度 +${xp}`);
}

export function resolveRequest(is: Island, reqId: string, option: string, payload?: { text?: string }): ReactResult {
  const r = is.requests.find((x) => x.id === reqId);
  if (!r) return { ok: false, error: "这个请求已经过期了" };
  const c = getChar(is, r.charId);
  if (!c) return { ok: false, error: "居民不存在" };
  const notes: string[] = [];
  const done = () => (is.requests = is.requests.filter((x) => x.id !== reqId));
  const o = r.otherId ? getChar(is, r.otherId) : undefined;
  switch (r.kind) {
    case "sad": {
      done();
      c.stress = clamp(c.stress - 25, 0, 100);
      c.needs.social = clamp(c.needs.social + 20, 0, 100);
      const lines: Record<string, string[]> = {
        joke: [`噗……哈哈哈！这个笑话好冷，但我笑了。`, `……我本来不想笑的。${c.catchphrase}`],
        hug: [`……谢谢。你身上有阳光的味道。`, `抱抱充电完成！`],
        walk: [`散步的时候，烦恼好像被风吹走了一点。`, `我们走到了一个我从没注意过的角落。`],
      };
      if (option === "walk") moveTo(is, c, pick(["forest", "beach", "pier"] as LocationId[]));
      reward(is, c, 30, 20, notes);
      chron(is, "player", `你安慰了${c.name}`, [c.id], "good");
      return { ok: true, line: pick(lines[option] ?? lines.hug), emotion: "happy", notes, charId: c.id };
    }
    case "bored": {
      done();
      const loc = option as LocationId;
      if (LOC[loc]) moveTo(is, c, loc);
      c.needs.fun = clamp(c.needs.fun + 35, 0, 100);
      c.nextMoveAt = abs(is) + 90;
      reward(is, c, 20, 10, notes);
      return { ok: true, line: `${LOC[loc]?.name ?? "那里"}？好主意！出发！`, emotion: "happy", notes, charId: c.id };
    }
    case "befriend": {
      done();
      if (!o) return { ok: false, error: "对方不在岛上了" };
      if (option === "intro") {
        const sc = createScene(is, stageOf(is, c.id, o.id) === "stranger" ? "meet" : "hangout", [c.id, o.id], { source: "request" });
        reward(is, c, 20, 0, notes);
        notes.push(`📣 很快就会看到他们的见面了`);
        return { ok: true, line: `真的吗？！我、我去准备一下！`, emotion: "happy", notes, charId: c.id, sceneId: sc.id };
      }
      const success = rand() < 0.5 + c.personality.social / 14;
      addMod(is, c.id, o.id, success ? "鼓起勇气打了招呼" : "打招呼失败了", success ? 6 : -2, 7);
      if (success) addMod(is, o.id, c.id, "TA主动来打招呼", 6, 7);
      reward(is, c, 15, 0, notes);
      return { ok: true, line: success ? `我做到了！${o.name}对我笑了！` : `我走过去……然后假装在看风景走掉了。`, emotion: success ? "happy" : "nervous", notes, charId: c.id };
    }
    case "makeup": {
      done();
      if (!o) return { ok: false, error: "对方不在岛上了" };
      if (option === "help") {
        const sc = createScene(is, "makeup", [c.id, o.id], { source: "request" });
        reward(is, c, 15, 0, notes);
        notes.push(`📣 你安排了一次“偶遇”，去看看吧`);
        return { ok: true, line: `……好，我试试看。`, emotion: "determined", notes, charId: c.id, sceneId: sc.id };
      }
      c.stress = clamp(c.stress - 8, 0, 100);
      reward(is, c, 10, 0, notes);
      return { ok: true, line: `嗯……那我先去吃点东西冷静一下。`, emotion: "sad", notes, charId: c.id };
    }
    case "opinion": {
      done();
      if (!o) return { ok: false, error: "对方不在岛上了" };
      const v = option === "great" ? 10 : option === "ok" ? 2 : -8;
      addMod(is, c.id, o.id, option === "great" ? "岛主说我们很配" : option === "ok" ? "岛主说还行" : "岛主说不太合适", v, 10);
      if (option === "great" && c.romance && o.romance && !isKin(is, c.id, o.id) && opinion(is, c.id, o.id) > 45 && !edge(is, c.id, o.id).crush && rand() < 0.35) {
        edge(is, c.id, o.id).crush = true;
        remember(is, c.id, `岛主说我和${o.name}很配……我好像真的在意起来了`);
        notes.push(`💗 ${c.name} 好像开始在意 ${o.name} 了……`);
      }
      reward(is, c, 15, 15, notes);
      const line = option === "great" ? `真、真的吗？嘿嘿……${c.catchphrase}` : option === "ok" ? `还行吧……嗯，还行。` : `是吗……那我离TA远一点好了。`;
      return { ok: true, line, emotion: option === "great" ? "shy" : option === "ok" ? "thinking" : "sad", notes, charId: c.id };
    }
    case "gift": {
      done();
      if (option === "later") return { ok: true, line: `好吧……那我继续想着它。`, emotion: "sad", notes, charId: c.id };
      const g = ITEMS[option];
      if (!g) return { ok: false, error: "没有这个东西" };
      if ((is.inventory[g.id] ?? 0) > 0) is.inventory[g.id] -= 1;
      else if (is.money >= g.price) is.money -= g.price;
      else return { ok: false, error: "金币不够" };
      return giveReaction(is, c, g.id, notes, true);
    }
    case "hungry":
      return { ok: false, error: "请从背包里选一样食物" };
    default:
      done();
      return { ok: true, notes, charId: c.id };
  }
}

const FOOD_LINES: Record<string, string[]> = {
  "2": [`这、这是……{food}！我这辈子最爱的东西！！`, `{food}！！我要哭了！你怎么知道的！`],
  "1": [`哇，{food}！好吃！`, `嗯嗯！{food}真不错！`, `{food}！今天运气真好！`],
  "0": [`嗯……{food}，还行。`, `谢谢，{food}能吃饱。`, `{food}啊，普普通通的味道。`],
  "-1": [`呃……{food}啊……我吃、我吃。`, `{food}……我尽量。`],
  "-2": [`{food}？！这是……世界上我最讨厌的东西……`, `（盯着{food}看了很久）……你是认真的吗。`],
};

export function giveReaction(is: Island, c: Character, itemId: string, notes: string[] = [], viaRequest = false): ReactResult {
  const item = ITEMS[itemId];
  const isFood = item.kind === "food";
  const pref = (isFood ? c.foodPrefs[itemId] : c.giftPrefs[itemId]) ?? 0;
  const lines = FOOD_LINES[String(pref)];
  const line = pick(lines).replaceAll("{food}", item.name);
  if (isFood) c.needs.hunger = clamp(c.needs.hunger - 55, 0, 100);
  const xp = [8, 14, 24, 32, 50][pref + 2] + (viaRequest ? 10 : 0);
  if (pref <= -1) c.stress = clamp(c.stress + 6, 0, 100);
  else c.stress = clamp(c.stress - pref * 5, 0, 100);
  is.requests = is.requests.filter((r) => !(r.charId === c.id && r.kind === "hungry" && isFood));
  reward(is, c, xp, pref >= 1 ? 15 * pref : 0, notes);
  const emotion: Emotion = pref === 2 ? "love" : pref === 1 ? "happy" : pref === 0 ? "neutral" : pref === -1 ? "nervous" : "dizzy";
  if (pref === 2) {
    notes.push(`🌟 发现了${c.name}的最爱：${item.name}！`);
    chron(is, "player", `你送了${c.name}最爱的${item.name}`, [c.id], "good");
  } else if (pref === -2) {
    notes.push(`💀 ${c.name} 最讨厌的就是${item.name}……`);
    chron(is, "player", `你给${c.name}吃了TA最讨厌的${item.name}`, [c.id], "bad");
  }
  return { ok: true, line, emotion, notes, charId: c.id };
}

export function feed(is: Island, charId: string, itemId: string): ReactResult {
  const c = getChar(is, charId);
  const item = ITEMS[itemId];
  if (!c || !item) return { ok: false, error: "无效" };
  if ((is.inventory[itemId] ?? 0) <= 0) return { ok: false, error: "背包里没有这个" };
  is.inventory[itemId] -= 1;
  const res = giveReaction(is, c, itemId);
  return res;
}

export function levelUpReward(is: Island, charId: string, kind: "catchphrase" | "quirk" | "money", text?: string): ReactResult {
  const c = getChar(is, charId);
  if (!c) return { ok: false, error: "无效" };
  is.pendingLevelUps = is.pendingLevelUps.filter((x) => x !== charId);
  const notes: string[] = [];
  if (kind === "catchphrase" && text) {
    c.catchphrase = text.slice(0, 30);
    c.barks = [text.slice(0, 30), ...c.barks].slice(0, 10);
    notes.push(`${c.name} 学会了新口头禅：“${c.catchphrase}”`);
    chron(is, "player", `${c.name} 有了新口头禅：“${c.catchphrase}”`, [c.id], "good");
  } else if (kind === "quirk" && text) {
    c.quirks = [...c.quirks, text.slice(0, 24)].slice(-3);
    notes.push(`${c.name} 获得了新怪癖：${text.slice(0, 24)}`);
    chron(is, "player", `${c.name} 有了新怪癖：${text.slice(0, 24)}`, [c.id], "good");
  } else {
    is.money += 150;
    notes.push(`💰 ${c.name} 塞给你 150 金币`);
  }
  return { ok: true, notes, charId: c.id, line: kind === "money" ? "这是我攒的零花钱，给你！" : "嘿嘿，我好像变得更像我自己了！", emotion: "happy" };
}
