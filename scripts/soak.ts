import { newIsland, addCharacter, abs, opinion, stageOf } from "../server/engine";
import { PRESETS } from "../shared/presets";
import { initDay, tick } from "../server/sim";
import { resolveScene } from "../server/director";
import { resolveRequest } from "../server/requests";
import { STAGE_LABEL } from "../shared/content";

const is = newIsland("soak");
is.storyteller = (process.argv[2] as any) || "daily";
is.day = 0;
for (const p of PRESETS) addCharacter(is, { ...p, isPreset: true } as any);
is.onboarded = true; is.day = 1; is.minute = 480;
initDay(is);
let t = Date.now();
is.lastRealTick = t;
const stats: Record<string, number> = {};
let reqs = 0, maxLive = 0;
for (let i = 0; i < 3 * 1440; i++) {
  t += 1000; // 1 real second per step => 1 game min (7x at night)
  tick(is, t, false);
  const live = is.scenes.filter((s) => s.status === "live");
  maxLive = Math.max(maxLive, live.length);
  for (const s of live) if (abs(is) - (s.day * 1440 + s.time) > 20) resolveScene(is, s, null);
  for (const r of [...is.requests]) if (abs(is) - r.createdAt > 30) { reqs++; resolveRequest(is, r.id, r.options[0]?.key ?? "x"); }
  if (is.day > 4) break;
}
for (const s of is.scenes) stats[s.template] = (stats[s.template] ?? 0) + 1;
console.log("day", is.day, "min", is.minute, "scenes", is.scenes.length, "maxLive", maxLive, "requests handled", reqs);
console.log(stats);
const ids = is.characters.map((c) => c.id);
const st: Record<string, number> = {};
for (const a of ids) for (const b of ids) if (a < b) { const k = STAGE_LABEL[stageOf(is, a, b)]; st[k] = (st[k] ?? 0) + 1; }
console.log("stages", st);
console.log("money", is.money, "news", is.news.map((n) => n.day + ":" + n.status).join(","));
console.log(is.characters.map((c) => `${c.name} lv${c.level} stress${Math.round(c.stress)} hunger${Math.round(c.needs.hunger)} ${c.location}${c.asleep ? "💤" : ""}`).join("\n"));
console.log(is.chronicle.slice(-12).map((h) => `${h.day} ${h.minute} ${h.text}`).join("\n"));
