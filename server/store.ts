import fs from "node:fs";
import path from "node:path";
import type { Island } from "../shared/types";
import { newIsland } from "./engine";
import { ROOT } from "./env";

const DIR = path.join(ROOT, "data", "islands");
fs.mkdirSync(DIR, { recursive: true });

const mem = new Map<string, Island>();
const dirty = new Set<string>();
const lastSeen = new Map<string, number>();

export const validSid = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]{16,40}$/.test(s);

export function load(sid: string): Island {
  lastSeen.set(sid, Date.now());
  let is = mem.get(sid);
  if (is) return is;
  const f = path.join(DIR, `${sid}.json`);
  if (fs.existsSync(f)) {
    try {
      is = JSON.parse(fs.readFileSync(f, "utf8")) as Island;
    } catch {
      is = newIsland(sid);
    }
  } else is = newIsland(sid);
  mem.set(sid, is);
  return is;
}

export function reset(sid: string): Island {
  const is = newIsland(sid);
  mem.set(sid, is);
  markDirty(sid);
  return is;
}

export function markDirty(sid: string) {
  dirty.add(sid);
}

export function loaded() {
  return [...mem.values()];
}

export function recentlyActive(ms: number) {
  const now = Date.now();
  return [...mem.values()].filter((is) => now - (lastSeen.get(is.id) ?? 0) < ms);
}

function flush() {
  for (const sid of dirty) {
    const is = mem.get(sid);
    if (!is) continue;
    const f = path.join(DIR, `${sid}.json`);
    try {
      fs.writeFileSync(f + ".tmp", JSON.stringify(is));
      fs.renameSync(f + ".tmp", f);
    } catch (e) {
      console.warn("save failed", sid, e);
    }
  }
  dirty.clear();
  // evict islands idle for > 2h from memory (they stay on disk)
  const now = Date.now();
  for (const [sid, t] of lastSeen) {
    if (now - t > 2 * 3600_000 && !dirty.has(sid)) {
      mem.delete(sid);
      lastSeen.delete(sid);
    }
  }
}
setInterval(flush, 1500).unref();
process.on("SIGINT", () => { flush(); process.exit(0); });
process.on("SIGTERM", () => { flush(); process.exit(0); });
export const flushNow = flush;
