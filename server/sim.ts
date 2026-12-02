import type { Island, Character, LocationId, Emotion } from "../shared/types";
import { LOC } from "../shared/content";
import {
  abs, DAY, moveTo, opinion, edge, expireMods, toast, chron, getChar, moodOf,
} from "./engine";
import { planDay, sceneStep, pendingScenes } from "./director";
import { genRequests } from "./requests";
import { clamp, pick, rand, uid, weighted } from "./util";

export const NIGHT_START = 22 * 60 + 30;
export const MORNING = 6 * 60;
/** game minutes per real second at 1x: a day (06:00–22:30) takes about 40 real minutes */
export const CLOCK_RATE = 0.42;
const NIGHT_FAST = 12;
/** a page that hasn't polled for this long counts as "away" */
const AWAY_AFTER_SEC = 45;

export function isNight(minute: number) {
  return minute >= NIGHT_START || minute < MORNING;
}

function wakeTime(c: Character) {
  return 6 * 60 + 30 + (7 - c.personality.energy) * 12 + ((c.homeIndex * 7) % 20);
}
function sleepTime(c: Character) {
  return 21 * 60 + 40 + c.personality.energy * 8 + ((c.homeIndex * 11) % 25);
}

function chooseDestination(is: Island, c: Character): LocationId {
  const h = is.minute / 60;
  const p = c.personality;
  const w: Record<LocationId, number> = { homes: 1, cafe: 1, plaza: 1, beach: 1, pier: 1, forest: 1, market: 0.6, hill: 0.6 };
  if (c.needs.hunger > 55) { w.cafe += 4; w.market += 3; }
  if (h < 10) w.cafe += 2;
  if (h >= 11 && h < 13) { w.cafe += 1.5; w.market += 1; }
  if (h >= 18 && h < 21) { w.plaza += 1.5; w.beach += 1; w.cafe += 1; }
  if (h >= 20) { w.hill += 2.5; w.homes += 1.5; }
  if (c.needs.fun < 45) { w.beach += 1 + p.energy / 3; w.plaza += 1 + p.social / 4; w.hill += 0.5 + p.quirk / 5; }
  w.forest += (7 - p.energy) / 3 + p.quirk / 6;
  w.pier += (7 - p.social) / 3;
  w.plaza += p.social / 4;
  if (c.needs.social < 45) {
    for (const o of is.characters) {
      if (o.id === c.id || o.asleep) continue;
      const op = opinion(is, c.id, o.id);
      if (op > 15) w[o.location] += op / 25;
    }
  }
  w[c.location] *= 0.35; // prefer moving around
  const items = (Object.keys(w) as LocationId[]).map((k) => ({ item: k, w: w[k] }));
  return weighted(items) ?? "plaza";
}

function schedule(is: Island) {
  const now = abs(is);
  for (const c of is.characters) {
    if (c.busyUntil > now) continue;
    const wake = wakeTime(c);
    const sleep = sleepTime(c);
    const shouldSleep = is.minute >= sleep || is.minute < wake;
    if (shouldSleep) {
      if (!c.asleep) {
        moveTo(is, c, "homes");
        c.asleep = true;
      }
      continue;
    }
    if (c.asleep) {
      c.asleep = false;
      c.nextMoveAt = now + 5 + Math.floor(rand() * 40);
    }
    if (now >= c.nextMoveAt) {
      moveTo(is, c, chooseDestination(is, c));
      c.nextMoveAt = now + 45 + Math.floor(rand() * 80);
    }
  }
}

function needs(is: Island, minutes: number) {
  const byLoc: Record<string, Character[]> = {};
  for (const c of is.characters) if (!c.asleep) (byLoc[c.location] ??= []).push(c);
  for (const c of is.characters) {
    const n = c.needs;
    if (c.asleep) {
      n.hunger = clamp(n.hunger + 0.02 * minutes, 0, 100);
      c.stress = clamp(c.stress - 0.02 * minutes, 0, 100);
      continue;
    }
    n.hunger = clamp(n.hunger + 0.085 * minutes, 0, 100);
    const loc = LOC[c.location];
    n.fun = clamp(n.fun - 0.07 * minutes + (loc.fun / 60) * minutes * 0.9, 0, 100);
    const company = (byLoc[c.location]?.length ?? 1) - 1;
    n.social = clamp(n.social - 0.05 * minutes + company * 0.06 * minutes, 0, 100);
    if (loc.food && n.hunger > 50 && rand() < 0.02 * minutes) n.hunger = clamp(n.hunger - 40, 0, 100); // buys a snack
    c.stress = clamp(c.stress - 0.01 * minutes + (n.hunger > 85 ? 0.02 * minutes : 0), 0, 100);
  }
}

const GREET_GOOD = ["{B}，又见面啦。", "{B}，吃了没？", "嘿，{B}，要不要一起坐会儿？", "{B}，你也在这儿啊。", "{B}，昨天睡得好吗？"];
const GREET_BAD = ["哼，{B}也在。", "（假装没看到{B}）", "……我先走了。"];
const GREET_LOVE = ["{B}，你、你也来啦？", "（偷偷看了{B}一眼）", "{B}，要不要一起走走？"];
const TOPIC_LINES = ["听说了吗？{T}", "{T}，你们怎么看？", "最近大家都在说{T}。", "{T}……是真的吗？"];

function ambient(is: Island) {
  const now = abs(is);
  is.ambient = is.ambient.filter((a) => now - a.at < 60);
  const byLoc: Record<string, Character[]> = {};
  const momentAt = new Set((is.moments ?? []).filter((m) => m.status === "playing").map((m) => m.location));
  for (const c of is.characters) if (!c.asleep && c.busyUntil <= now && !momentAt.has(c.location)) (byLoc[c.location] ??= []).push(c);
  const slotNow = Math.floor((is.minute - 7 * 60) / 105); // one more of today's lines unlocks every ~1h45 from 07:00
  for (const group of Object.values(byLoc)) {
    if (group.length < 1) continue;
    const chance = group.length >= 2 ? 0.35 : 0.08;
    if (rand() > chance) continue;
    const a = pick(group);
    if (is.ambient.some((x) => x.charId === a.id && now - x.at < 12)) continue;
    const others = group.filter((o) => o.id !== a.id);
    let text = pick(a.barks.length ? a.barks : [a.catchphrase]);
    let emotion: Emotion = pick(["happy", "neutral", "laugh", "thinking", "smug"] as Emotion[]);
    const r = rand();
    // today's lines written by the nightly reflection: addressed ones need that person nearby
    const pool = (a.chatter ?? []).filter((l) => (l.slot ?? 0) <= slotNow && (!l.to || others.some((o) => o.id === l.to)));
    const line = pool.find((l) => l.to) && rand() < 0.8 ? pool.find((l) => l.to) : pool.length && rand() < 0.85 ? pool[0] : undefined;
    if (line) {
      text = line.text;
      emotion = line.emotion;
      a.chatter = a.chatter!.filter((l) => l !== line);
      if (line.to) {
        const op = opinion(is, a.id, line.to);
        if (op >= -10) { edge(is, a.id, line.to).chatBonus = Math.min(6, edge(is, a.id, line.to).chatBonus + 0.3); edge(is, line.to, a.id).chatBonus = Math.min(6, edge(is, line.to, a.id).chatBonus + 0.2); }
      }
    } else if (others.length && r < 0.35) {
      const b = pick(others);
      const op = opinion(is, a.id, b.id);
      const pool = edge(is, a.id, b.id).crush ? GREET_LOVE : op < -10 ? GREET_BAD : GREET_GOOD;
      text = pick(pool).replaceAll("{B}", b.name);
      emotion = pool === GREET_LOVE ? "shy" : pool === GREET_BAD ? "angry" : "happy";
      const e = edge(is, a.id, b.id);
      if (op >= -10) e.chatBonus = Math.min(6, e.chatBonus + 0.3);
      const e2 = edge(is, b.id, a.id);
      if (op >= -10) e2.chatBonus = Math.min(6, e2.chatBonus + 0.2);
    } else if (is.topics.length && r < 0.5) {
      text = pick(TOPIC_LINES).replaceAll("{T}", pick(is.topics));
      emotion = "surprised";
    }
    if (!line && moodOf(a) < 30 && rand() < 0.5) emotion = "sad";
    is.ambient.push({ id: uid("a"), charId: a.id, text, at: now, emotion });
  }
}

function morning(is: Island) {
  // new day processing at 06:00
  expireMods(is);
  is.energy = is.energyMax;
  const donation = 80 + is.characters.length * 20;
  is.money += donation;
  for (const c of is.characters) is.chatBudget[c.id] = 8;
  planDay(is);
  for (const c of is.characters) c.chatter = [];
  is.mindDue = true;
  toast(is, `☀️ 第 ${is.day} 天早上好！居民们凑了 ${donation} 金币给你`, "info");
  chron(is, "system", `第 ${is.day} 天开始了`, [], "neutral");
  // news for previous day
  const prev = is.day - 1;
  if (prev >= 1 && !is.news.some((n) => n.day === prev)) {
    is.news.push({ day: prev, headline: "", subhead: "", stories: [], weather: "", fortune: "", classified: "", status: "generating", read: false });
    if (is.news.length > 30) is.news.splice(0, is.news.length - 30);
  }
}

function stepMinute(is: Island, offscreen: boolean) {
  is.minute += 1;
  if (is.minute >= DAY) {
    is.minute -= DAY;
    is.day += 1;
  }
  if (is.minute === MORNING) morning(is);
  if (is.minute % 5 === 0) {
    schedule(is);
    needs(is, 5);
  }
  if (is.minute % 4 === 0 && !offscreen && !isNight(is.minute)) ambient(is);
  if (!offscreen) moments(is);
  if (is.minute % 20 === 0 && !offscreen) genRequests(is);
  sceneStep(is, offscreen);
}

export function tick(is: Island, now: number, clientPaused: boolean) {
  const dtReal = (now - is.lastRealTick) / 1000;
  is.lastRealTick = now;
  if (!is.onboarded) return;
  if (clientPaused || is.paused) return;
  if (dtReal > AWAY_AFTER_SEC) {
    awayCatchUp(is, dtReal);
    return;
  }
  const dt = Math.min(Math.max(dtReal, 0), 4);
  const live = pendingScenes(is).some((s) => s.status === "live");
  const nightFast = isNight(is.minute) && !live ? NIGHT_FAST : 1;
  is.seq += dt * CLOCK_RATE * is.speed * nightFast;
  let steps = Math.floor(is.seq);
  is.seq -= steps;
  steps = Math.min(steps, 60);
  for (let i = 0; i < steps; i++) stepMinute(is, false);
}

export function catchUp(is: Island) {
  // Player was away: fast-forward to next morning, resolving events off-screen.
  const startDay = is.day;
  const target = (is.minute < MORNING ? is.day : is.day + 1) * DAY + MORNING;
  let guard = 0;
  while (abs(is) < target && guard++ < 2 * DAY) stepMinute(is, true);
  if (is.day !== startDay) toast(is, "🌙 你不在的时候，岛上又过了一夜。看看今天的日报吧！", "news");
}

/** the player was away: the island lives on at the same pace (off-screen), at most until the next morning */
function awayCatchUp(is: Island, sec: number) {
  const start = abs(is), startDay = is.day;
  const target = (is.minute < MORNING ? is.day : is.day + 1) * DAY + MORNING;
  let budget = sec, guard = 0;
  while (abs(is) < target && budget > 0 && guard++ < 2 * DAY) {
    const live = pendingScenes(is).some((s) => s.status === "live");
    budget -= 1 / (CLOCK_RATE * is.speed * (isNight(is.minute) && !live ? NIGHT_FAST : 1));
    stepMinute(is, true);
  }
  is.seq = 0;
  const passed = abs(is) - start;
  if (is.day !== startDay) toast(is, "🌙 你不在的时候，岛上又过了一夜。看看今天的日报吧！", "news");
  else if (passed >= 60) toast(is, `🌅 你离开的这会儿，岛上过了 ${Math.floor(passed / 60)} 个多小时`, "info");
}

/** "fast-forward to the next thing": run the clock until something happens (max 3 game hours) */
export function skipAhead(is: Island): number {
  if (pendingScenes(is).some((s) => s.status === "live")) throw new Error("有事正在发生，先去看看吧");
  if (isNight(is.minute)) throw new Error("大家都睡了，可以直接睡到明天早上");
  const start = abs(is);
  const known = new Set(is.requests.map((r) => r.id));
  const alreadyPlaying = new Set((is.moments ?? []).filter((m) => m.status === "playing").map((m) => m.id));
  for (let i = 0; i < 180; i++) {
    stepMinute(is, false);
    const now = abs(is);
    if (pendingScenes(is).some((s) => s.status === "live" || (s.day * DAY + s.time <= now))) break;
    if (is.requests.some((r) => !known.has(r.id))) break;
    if ((is.moments ?? []).some((m) => m.status === "playing" && !alreadyPlaying.has(m.id))) break; // a new one just started
    if (isNight(is.minute)) break;
  }
  is.seq = 0;
  return abs(is) - start;
}

// ---------- small moments (written by the nightly reflection) ----------
function moments(is: Island) {
  if (!is.moments?.length) return;
  const now = abs(is);
  const onStage = new Set(pendingScenes(is).filter((s) => s.status === "live").flatMap((s) => s.cast));
  const playing = is.moments.filter((m) => m.status === "playing");
  for (const m of playing) {
    if (now < m.nextAt) continue;
    const l = m.lines[m.idx];
    if (l && getChar(is, l.speaker)) {
      is.ambient.push({ id: uid("a"), charId: l.speaker, text: l.text, at: now, emotion: l.emotion });
      m.idx++;
      m.nextAt = now + 3;
    }
    if (m.idx >= m.lines.length) {
      m.status = "done";
      for (const a of m.cast) for (const b of m.cast) if (a !== b) { const e = edge(is, a, b); e.chatBonus = Math.min(6, e.chatBonus + 0.5); }
      const said = m.lines.map((x) => `${getChar(is, x.speaker)?.name ?? ""}：“${x.text}”`).join(" ");
      chron(is, "event", `【小插曲】${m.summary}　${said}`, m.cast, "neutral");
    }
  }
  if (playing.length) return; // one at a time
  for (const m of is.moments) {
    if (m.status !== "pending" || now < m.at) continue;
    if (now > m.at + 150) { m.status = "done"; continue; } // the moment passed
    const cast = m.cast.map((id) => getChar(is, id));
    if (cast.some((c) => !c || c.asleep || c.busyUntil > now || onStage.has(c.id))) continue;
    for (const c of cast) {
      moveTo(is, c!, m.location);
      c!.busyUntil = now + 4 + m.lines.length * 3;
      c!.nextMoveAt = c!.busyUntil + 10;
    }
    m.status = "playing";
    m.idx = 0;
    m.nextAt = now + 2; // give them a moment to walk over
    toast(is, `💬 ${cast.map((c) => c!.name).join("、")} 在${LOC[m.location]?.name ?? "岛上"}碰上了`, "info", { loc: m.location });
    break;
  }
  if (is.moments.length > 12) is.moments = is.moments.filter((m) => m.status !== "done").concat(is.moments.filter((m) => m.status === "done").slice(-4));
}

export function forceNextMorning(is: Island) {
  catchUp(is);
}

export function initDay(is: Island) {
  planDay(is);
  // drop beats already passed
  for (const b of is.plannedBeats) if (b.time < is.minute + 20) b.done = true;
  for (const c of is.characters) {
    c.location = pick(["cafe", "plaza", "beach", "forest", "pier", "hill", "market"] as LocationId[]);
    c.spot = Math.floor(rand() * 6);
  }
}

export { getChar };
