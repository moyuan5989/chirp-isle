// Build a distillation set for the nightly-reflection task: synthetic islands simulated by the engine, answered by Opus.
// usage: npx tsx scripts/gen-mind.ts <islands> <days> [concurrency]
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ROOT } from "../server/env";
import { structured } from "../server/llm";
import { newIsland, addCharacter, applyBond, type NewCharInput } from "../server/engine";
import { initDay, catchUp } from "../server/sim";
import { writeMind } from "../server/writer";
import { PRESETS } from "../shared/presets";
import { BODY_COLORS, HAIR_COLORS } from "../shared/content";
import type { BondKind, Island } from "../shared/types";

const N = Number(process.argv[2] ?? 40), DAYS = Number(process.argv[3] ?? 5), CONC = Number(process.argv[4] ?? 6);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

const POOL = path.join(ROOT, "data", "distill", "char-pool.json");
const CharZ = z.object({ characters: z.array(z.object({
  name: z.string(), pronoun: z.enum(["他", "她", "TA"]),
  energy: z.number(), social: z.number(), frank: z.number(), quirk: z.number(),
  quirks: z.array(z.string()), catchphrase: z.string(), backstory: z.string(), speechStyle: z.string(), barks: z.array(z.string()), romance: z.boolean(),
})) });

async function pool(): Promise<NewCharInput[]> {
  if (!fs.existsSync(POOL)) {
    const out = await structured(CharZ, "你为生活模拟游戏设计居民角色。角色像真实生活里会遇到的普通人或可爱的小动物，平实可信，不要夸张人设。", `设计 48 位风格各不相同的小岛居民：年龄、职业、家庭背景、性格都要拉开（学生、退休老人、上班族、店主、手艺人、小孩、宠物、有点怪的邻居……）。
每位：name 2~3 个字的中文名或昵称；pronoun；energy/social/frank/quirk 是 0~7 的整数；quirks 3 条具体的生活小习惯；catchphrase 一句日常口头禅（≤10字）；backstory ≤60 字；speechStyle ≤30 字；barks 4 句日常随口说的话（≤14字）；romance 是否可能谈恋爱（小孩和宠物 false）。`, { maxTokens: 16000, tag: "gen-pool" });
    fs.mkdirSync(path.dirname(POOL), { recursive: true });
    fs.writeFileSync(POOL, JSON.stringify(out.characters, null, 1));
  }
  const raw = JSON.parse(fs.readFileSync(POOL, "utf8")) as z.infer<typeof CharZ>["characters"];
  const cl = (n: number) => Math.max(0, Math.min(7, Math.round(n)));
  return raw.map((r) => ({
    name: r.name.slice(0, 6), pronoun: r.pronoun,
    look: { ...pick(PRESETS).look, color: pick(BODY_COLORS), hairColor: pick(HAIR_COLORS) },
    personality: { energy: cl(r.energy), social: cl(r.social), frank: cl(r.frank), quirk: cl(r.quirk) },
    quirks: r.quirks.slice(0, 3), catchphrase: r.catchphrase, backstory: r.backstory, speechStyle: r.speechStyle,
    barks: r.barks, romance: r.romance, voice: { pitch: Math.random(), speed: Math.random() },
  }));
}

const NAMES = ["叽喳岛", "海螺岛", "小满岛", "晴天岛", "布丁岛", "松果岛", "月牙岛", "南瓜岛", "椰子岛", "鲸尾岛"];
const TOPICS = ["码头新来了一只海狮", "小卖部的布丁又断货了", "听说下周有台风", "喷泉晚上会自己唱歌", "有人在山上看到了流星", "咖啡馆换了新菜单"];
const NOTES: Record<string, string[]> = { family: ["妹妹", "哥哥", "妈妈", "表姐", "爷爷", ""], oldfriend: ["发小", "大学室友", ""], colleague: ["高中同桌", "前同事", ""] };

function makeIsland(i: number, chars: NewCharInput[]): Island {
  const is = newIsland(`gen${Date.now().toString(36)}${i}`);
  is.name = pick(NAMES);
  is.storyteller = pick(["cozy", "daily", "daily", "drama"]);
  const n = 4 + Math.floor(Math.random() * 5);
  const nPreset = Math.floor(Math.random() * Math.min(4, n));
  const cast = [...shuffle(PRESETS).slice(0, nPreset).map((p) => ({ ...p, isPreset: true })), ...shuffle(chars).slice(0, n - nPreset)];
  for (const c of cast) addCharacter(is, c);
  const ids = is.characters.map((c) => c.id);
  for (let k = Math.floor(Math.random() * 4); k > 0; k--) {
    const [a, b] = shuffle(ids);
    const kind = pick(["family", "oldfriend", "colleague", "dating", "crush", "rival", "oldfriend", "family"]) as BondKind;
    applyBond(is, a, b, kind, pick(NOTES[kind] ?? [""]));
  }
  if (Math.random() < 0.5) is.topics = shuffle(TOPICS).slice(0, 1 + Math.floor(Math.random() * 2));
  is.onboarded = true;
  is.day = 1;
  is.minute = 8 * 60;
  initDay(is);
  return is;
}

async function runIsland(i: number, chars: NewCharInput[]) {
  const is = makeIsland(i, chars);
  for (let d = 0; d < DAYS; d++) {
    if (d > 0) catchUp(is); // simulate the day off-screen with the engine
    try { await writeMind(is); } catch (e) { console.error(`island ${i} day ${is.day}:`, (e as Error).message); }
  }
  console.log(`island ${i} done (${is.characters.length} residents, ${is.chronicle.length} chronicle entries)`);
}

const chars = await pool();
console.log(`pool: ${chars.length} characters`);
let next = 0;
await Promise.all(Array.from({ length: CONC }, async () => { while (next < N) await runIsland(next++, chars); }));
console.log("all done");
