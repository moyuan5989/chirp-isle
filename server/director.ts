import type { Island, Scene, LocationId, Character } from "../shared/types";
import { STORYTELLERS, LOC } from "../shared/content";
import { TPL, TEMPLATES, endingSpecs, fallbackScript, type Candidate } from "./templates";
import { abs, DAY, getChar, moveTo, chron, toast, remember, nameOf } from "./engine";
import { rand, uid, weighted, pick } from "./util";

const DIRECTOR_EXCLUDE = new Set(["custom", "whisper", "newcomer"]);
export const LIVE_WINDOW = 200; // game minutes a live scene waits for the player

export function sceneAbs(sc: Scene) {
  return sc.day * DAY + sc.time;
}

export function planDay(is: Island) {
  const st = STORYTELLERS[is.storyteller];
  const n = st.beats;
  const start = 8 * 60 + 30;
  const end = 21 * 60 + 30;
  const beats: { time: number; done: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const slot = start + ((end - start) * (i + 0.5)) / n;
    beats.push({ time: Math.round(slot + (rand() - 0.5) * 50), done: false });
  }
  if (rand() < 0.75) beats.push({ time: 24 * 60 + 60 + Math.floor(rand() * 90), done: false }); // dream after midnight (next-day minutes > 1440)
  is.plannedBeats = beats;
}

export function pendingScenes(is: Island) {
  return is.scenes.filter((s) => s.status !== "done");
}
/** actors the player can't use right now: on stage, or already booked by the player */
export function lockedIds(is: Island) {
  return new Set(pendingScenes(is).filter((s) => s.status === "live" || s.source !== "director").flatMap((s) => s.cast));
}
function busyIds(is: Island) {
  const set = new Set<string>();
  for (const s of pendingScenes(is)) for (const c of s.cast) set.add(c);
  const now = abs(is);
  for (const c of is.characters) if (c.busyUntil > now) set.add(c.id);
  return set;
}

export function createScene(
  is: Island, template: string, cast: string[],
  opts: { source: Scene["source"]; at?: number; extra?: Record<string, string>; location?: LocationId; important?: boolean },
): Scene {
  const t = TPL[template];
  const extra = opts.extra ?? {};
  const at = opts.at ?? abs(is) + 15;
  const sc: Scene = {
    id: uid("s"),
    template,
    family: t.family,
    cast,
    location: opts.location ?? t.location(is, cast, extra),
    day: Math.floor(at / DAY),
    time: at % DAY,
    status: "queued",
    watched: false,
    source: opts.source,
    important: opts.important ?? !!t.important,
    createdAt: abs(is),
    extra,
    prompt: extra.prompt,
  };
  sc.teaser = t.teaser(is, cast, extra);
  is.scenes.push(sc);
  trimScenes(is);
  return sc;
}

function trimScenes(is: Island) {
  const done = is.scenes.filter((s) => s.status === "done");
  if (done.length > 120) {
    const drop = new Set(done.slice(0, done.length - 120).map((s) => s.id));
    is.scenes = is.scenes.filter((s) => !drop.has(s.id));
  }
}

export function directorPick(is: Island, night: boolean): Scene | null {
  const st = STORYTELLERS[is.storyteller];
  const busy = busyIds(is);
  const today = is.scenes.filter((s) => s.day === is.day || s.day === is.day - (night ? 1 : 0));
  const negToday = today.filter((s) => TPL[s.template]?.negative).length;
  const recent = is.scenes.filter((s) => s.day >= is.day - 2);
  const appearedToday = new Set(today.flatMap((s) => s.cast));
  const items: { item: { t: string; c: Candidate }; w: number }[] = [];
  for (const t of TEMPLATES) {
    if (DIRECTOR_EXCLUDE.has(t.id)) continue;
    if (night !== (t.id === "dream")) continue;
    let cands = t.candidates(is).filter((c) => c.cast.every((id) => !busy.has(id) || t.id === "dream"));
    if (!cands.length) continue;
    if (cands.length > 40) cands = cands.sort(() => rand() - 0.5).slice(0, 40);
    for (const c of cands) {
      let w = c.w;
      if (t.negative) {
        if (negToday >= (is.storyteller === "drama" ? 2 : 1)) w = 0;
        w *= st.drama;
        // adaptation: if many unhappy residents, ease off
        const unhappy = is.characters.filter((ch) => ch.stress > 45).length;
        if (unhappy / Math.max(1, is.characters.length) > 0.3) w *= 0.3;
      }
      if (t.romance) w *= 0.6 + st.drama * 0.5;
      const sameTpl = recent.filter((s) => s.template === t.id).length;
      w *= Math.pow(0.55, sameTpl);
      const key = [...c.cast].sort().join("|");
      const sameCast = recent.filter((s) => [...s.cast].sort().join("|") === key).length;
      w *= Math.pow(0.4, sameCast);
      if (c.cast.every((id) => !appearedToday.has(id))) w *= 1.4;
      w *= concernBoost(is, t.id, c.cast);
      if (w > 0) items.push({ item: { t: t.id, c }, w });
    }
  }
  const chosen = weighted(items);
  if (!chosen) return null;
  const sc = createScene(is, chosen.t, chosen.c.cast, { source: "director", extra: chosen.c.extra });
  return sc;
}

const CONCERN_TPL: Record<string, Record<string, number>> = {
  closer: { hangout: 2.4, advice: 2, cooking: 2, gift: 2, meet: 2.4, group: 1.4, date: 1.6 },
  makeup: { makeup: 3.5, hangout: 1.4, fight: 0.5, compete: 0.6 },
  confess: { crush: 2.5, confession: 3, date: 2 },
  avoid: { "*": 0.45, fight: 1.2 },
  help: { advice: 2.4, gift: 2, cooking: 2 },
};
/** residents' current concerns (from the nightly reflection) make related scenes more likely */
function concernBoost(is: Island, tpl: string, cast: string[]) {
  let m = 1;
  for (const id of cast) {
    const cn = getChar(is, id)?.concern;
    if (!cn) continue;
    if (cn.kind === "self") { if (["talent", "cooking", "absurd", "advice"].includes(tpl)) m *= 1.4; continue; }
    if (!cn.with || !cast.includes(cn.with)) continue;
    const t = CONCERN_TPL[cn.kind] ?? {};
    m *= t[tpl] ?? t["*"] ?? 1.3;
  }
  return Math.min(6, m);
}

export function goLive(is: Island, sc: Scene) {
  sc.status = "live";
  const now = abs(is);
  for (const id of sc.cast) {
    const c = getChar(is, id);
    if (!c) continue;
    c.busyUntil = now + LIVE_WINDOW + 10;
    if (sc.template !== "dream") {
      c.asleep = false;
      moveTo(is, c, sc.location);
    }
  }
  toast(is, sc.teaser ?? "有事发生了！", "scene", { sceneId: sc.id });
}

function chooseOptionAuto(is: Island, sc: Scene, opts: { key: string }[]): string {
  const a = getChar(is, sc.cast[0]);
  if (!a) return opts[0].key;
  // impulsive characters lean towards the first (bolder) option
  return rand() < 0.35 + a.personality.energy / 14 ? opts[0].key : opts[opts.length - 1].key;
}

export function resolveScene(is: Island, sc: Scene, option?: string | null) {
  if (sc.status === "done") return;
  const t = TPL[sc.template];
  const x = sc.extra ?? {};
  if (!sc.script) {
    sc.script = fallbackScript(is, sc);
    sc.fallback = true;
  }
  const choice = sc.script.choice;
  let opt: string | undefined;
  if (choice && choice.options.length) {
    opt = option && choice.options.some((o) => o.key === option) ? option : chooseOptionAuto(is, sc, choice.options);
  }
  const outs = t.outcomes(is, sc.cast, x, opt).filter((o) => o.w > 0);
  let outcome = weighted(outs.map((o) => ({ item: o.key, w: o.w }))) ?? outs[0]?.key ?? "end";
  let key = opt ? `${opt}:${outcome}` : outcome;
  if (!sc.script.endings.some((e) => e.key === key)) {
    const alt = sc.script.endings.find((e) => (opt ? e.key.startsWith(opt + ":") : true)) ?? sc.script.endings[0];
    if (alt) {
      key = alt.key;
      outcome = alt.key.includes(":") ? alt.key.split(":")[1] : alt.key;
    }
  }
  sc.chosen = opt;
  sc.outcome = outcome;
  sc.endingKey = key;
  sc.effects = t.apply(is, sc, outcome, opt);
  const ending = sc.script.endings.find((e) => e.key === key);
  for (const m of ending?.memories ?? []) if (sc.cast.includes(m.char)) remember(is, m.char, m.text);
  sc.status = "done";
  sc.resolvedAt = abs(is);
  const now = abs(is);
  for (const id of sc.cast) {
    const c = getChar(is, id);
    if (c) {
      c.busyUntil = now;
      c.nextMoveAt = now + 10 + Math.floor(rand() * 30);
    }
  }
  const blurb = ending?.blurb || `${sc.cast.map((id) => nameOf(is, id)).join("、")}：${t.label}`;
  const tone = t.negative ? "bad" : t.important ? "big" : "neutral";
  chron(is, "scene", `【${sc.script.title}】${blurb}`, sc.cast, tone, sc.id);
}

// Off-screen resolution used for catch-up while the player was away (no script needed).
const OWNER_CHOICE = new Set(["meet", "fight", "compete", "rumor"]);

export function resolveOffscreen(is: Island, sc: Scene) {
  const t = TPL[sc.template];
  const { choice } = endingSpecs(is, sc);
  let opt: string | undefined;
  // choices that represent the island owner stepping in don't happen while they're away
  if (choice && !OWNER_CHOICE.has(sc.template)) opt = chooseOptionAuto(is, sc, choice.opts);
  const outs = t.outcomes(is, sc.cast, sc.extra ?? {}, opt).filter((o) => o.w > 0);
  const outcome = weighted(outs.map((o) => ({ item: o.key, w: o.w }))) ?? "end";
  let desc = outs.find((o) => o.key === outcome)?.desc ?? "";
  if (sc.template === "custom" || sc.template === "whisper" || desc.includes("岛主")) desc = "";
  sc.chosen = opt;
  sc.outcome = outcome;
  sc.endingKey = opt ? `${opt}:${outcome}` : outcome;
  sc.effects = t.apply(is, sc, outcome, opt);
  sc.status = "done";
  sc.resolvedAt = abs(is);
  sc.extra = { ...(sc.extra ?? {}), offscreen: "1", desc };
  const names = sc.cast.map((id) => nameOf(is, id)).join("、");
  chron(is, "scene", `（你不在时）${names}：${t.label}${desc ? "——" + desc : ""}`, sc.cast, t.negative ? "bad" : "neutral", sc.id);
}

export function sceneStep(is: Island, offscreen: boolean) {
  const now = abs(is);
  // beats
  for (const b of is.plannedBeats) {
    if (b.done) continue;
    const beatAbs = (is.day - (b.time >= DAY && is.minute < 6 * 60 ? 1 : 0)) * DAY + b.time;
    const lead = offscreen ? 0 : 90;
    if (now >= beatAbs - lead) {
      b.done = true;
      const night = b.time >= DAY;
      const sc = directorPick(is, night);
      if (sc) {
        sc.day = Math.floor(beatAbs / DAY);
        sc.time = beatAbs % DAY;
        if (offscreen) resolveOffscreen(is, sc);
      }
    }
  }
  const onStage = new Set(is.scenes.filter((s) => s.status === "live").flatMap((s) => s.cast));
  const playerBooked = new Set(is.scenes.filter((s) => s.status !== "done" && s.status !== "live" && s.source !== "director").flatMap((s) => s.cast));
  for (const sc of is.scenes) {
    if (sc.status === "done") continue;
    const at = sceneAbs(sc);
    if (offscreen) {
      if (sc.status === "live") {
        if (now >= at + LIVE_WINDOW) resolveScene(is, sc, null); // waited long enough
      } else if (now >= at) {
        if (sc.script && !sc.fallback) {
          // already written: let it wait for the player if there's still time, otherwise keep it replayable
          if (now < at + LIVE_WINDOW && !sc.cast.some((id) => onStage.has(id))) { goLive(is, sc); sc.cast.forEach((id) => onStage.add(id)); }
          else resolveScene(is, sc, null);
        } else resolveOffscreen(is, sc);
      }
      continue;
    }
    if ((sc.status === "ready" && now >= at) || ((sc.status === "queued" || sc.status === "generating") && now >= at + 75)) {
      if (sc.source === "director" && sc.cast.some((id) => onStage.has(id) || playerBooked.has(id))) {
        // an actor is still on another stage; wait, but don't wait forever
        if (now >= at + LIVE_WINDOW) resolveOffscreen(is, sc);
        continue;
      }
      if (!sc.script) {
        sc.script = fallbackScript(is, sc);
        sc.fallback = true;
      }
      goLive(is, sc);
      sc.cast.forEach((id) => onStage.add(id));
    } else if (sc.status === "live" && now >= at + LIVE_WINDOW) {
      resolveScene(is, sc, null);
      if (sc.important) toast(is, `你错过了「${sc.script?.title}」，可以在编年史里回看`, "info", { sceneId: sc.id });
    }
  }
}

export function pickAuto(is: Island): Character | undefined {
  return pick(is.characters);
}

export { LOC };
