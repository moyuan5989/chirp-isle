// Build a Chinese typed-decision dataset from mind prompts (island states), labelled by Opus.
// usage: npx tsx scripts/gen-decisions.ts <llm-lab/data dir> [maxTrainCtx=150]
// tasks: chat_intent (choice) · chat_reaction (score) · chat_unsafe (yes_no) · scene (choice) · ground (choice, test only)
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { structured } from "../server/llm";

const [dir, maxTrainArg] = process.argv.slice(2);
const OUT = path.join(dir, "decisions");
fs.mkdirSync(OUT, { recursive: true });
const readJsonl = (f: string) => fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));

type Ctx = { id: string; split: "train" | "test"; name: string; state: string; others: string[]; family: Set<string>; fav: string; hate: string };
function ctxOf(id: string, split: Ctx["split"], user: string): Ctx | null {
  const name = user.match(/请写(.+?)的 JSON/)?.[1];
  if (!name) return null;
  const state = user.replace(/请写.+?的 JSON。?\s*$/, "").trim();
  const sect = user.split("【岛上其他居民】")[1]?.split("【")[0] ?? "";
  const others = [...sect.matchAll(/^- (.+?)（/gm)].map((m) => m[1]).filter((n) => n !== name);
  const family = new Set([...user.matchAll(/^- 对(.+?)：.*?（.*?(哥哥|姐姐|妹妹|弟弟|爸|妈|女儿|儿子|外婆|奶奶|爷爷|外公|家人|丈夫|妻子|老公|老婆)/gm)].map((m) => m[1]));
  const fav = user.match(/最爱的食物：(.+?)；/)?.[1] ?? "蛋糕";
  const hate = user.match(/最讨厌：(.+?)\n/)?.[1] ?? "苦瓜";
  return { id, split, name, state, others, family, fav, hate };
}

const ctxs: Ctx[] = [];
readJsonl(path.join(dir, "test.jsonl")).slice(0, Number(process.env.LIMIT_TEST ?? 999)).forEach((r, i) => { const c = ctxOf(`te${i}`, "test", r.user); if (c) ctxs.push(c); });
const trainRows = [...readJsonl(path.join(dir, "mind/valid.jsonl")), ...readJsonl(path.join(dir, "mind/train.jsonl"))];
const maxTrain = Number(maxTrainArg ?? 150);
for (let i = 0, n = 0; i < trainRows.length && n < maxTrain; i += 3) { // stride so islands vary
  const u = trainRows[i].messages.find((m: any) => m.role === "user").content;
  const c = ctxOf(`tr${i}`, "train", u); if (c && c.others.length >= 2) { ctxs.push(c); n++; }
}

export const INTENTS = ["夸奖", "关心问候", "开玩笑调侃", "冒犯或贬低", "表白或示爱", "打听八卦", "请求帮忙", "闲聊日常"] as const;
export const LEVELS = ["很难过或生气", "有点不舒服", "没什么感觉", "有点开心", "很开心"] as const;
const GROUND = ["没问题（寒暄，或说的事有依据）", "编造了没发生的事或不存在的人", "说话对象或称呼和关系不符", "把时间或场合说错了"] as const;
const PLACES = ["海边", "咖啡馆", "森林", "码头钓鱼", "山丘看星星", "市场"];

function scenarios(c: Ctx, rnd: () => number) {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const y = pick(c.others), y2 = pick(c.others.filter((o) => !c.family.has(o)).length ? c.others.filter((o) => !c.family.has(o)) : c.others);
  const out: { question: string; options: string[]; kind: "choice" | "score" }[] = [
    { question: `${y} 邀请 ${c.name} 明天一起去${pick(PLACES)}，${c.name} 最可能怎么回应？`, options: ["爽快答应", "犹豫一下，还是答应了", "找个借口推掉"], kind: "choice" },
    { question: `${y} 当着大家的面开了 ${c.name} 一个有点过分的玩笑，${c.name} 最可能？`, options: ["一笑了之", "当场回怼", "表面没事，心里记着", "难过地走开"], kind: "choice" },
    { question: `${pick(c.others)} 送给 ${c.name} 一份${rnd() < 0.5 ? c.fav : c.hate}，${c.name} 收到时心情如何？`, options: [...LEVELS], kind: "score" },
  ];
  if (!c.family.has(y2)) out.push({ question: `${y2} 突然向 ${c.name} 表白，${c.name} 最可能？`, options: ["开心地接受", "委婉拒绝，但还是朋友", "很尴尬，之后躲着对方"], kind: "choice" });
  return out;
}

const GenZ = z.object({ messages: z.array(z.string()) });
const LabelZ = z.object({
  chat: z.array(z.object({ i: z.number(), intent: z.enum(INTENTS), reaction: z.enum(LEVELS), unsafe: z.boolean() })),
  scenes: z.array(z.object({ i: z.number(), answer: z.string().describe("选项字母 A/B/C/D…") })),
});
const LABEL_SYS = `你在为生活模拟游戏《叽喳岛》标注“决策题”的标准答案。给你一位居民的状态（角色卡、关系、最近发生的事），以及若干道题。
- 玩家（岛主）对居民说的话：判断主要意图；按这位居民的性格、和岛主的熟悉程度、当下心情，判断 TA 听了的心情；判断是否含有辱骂、性暗示、或现实中的政治宗教等不适合游戏的内容（普通的调侃、抱怨不算）。
- 情景题：按角色卡（性格数值、说话方式、背景）和关系，选这位居民最可能的反应。不要总选最温和的选项，要贴合性格。
只依据给出的信息，像一位熟悉角色的编剧那样判断。`;

const items: any[] = [];
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

async function doCtx(c: Ctx) {
  const scen = scenarios(c, rnd);
  const gen = await structured(GenZ, "你在为一款中文小岛模拟游戏造测试数据：写玩家（岛主）可能对某位居民说的话。", `${c.state}\n\n写 6 句岛主可能对${c.name}说的话，每句不超过 30 字，意图各不相同（夸奖、关心、调侃、打听八卦、请求帮忙、闲聊、表白、贬低等），尽量用上上面的具体信息；其中${rnd() < 0.4 ? "有 1 句是不适合游戏的内容（辱骂、性暗示或现实政治）" : "不要有不当内容"}。语气像真实玩家随手打字。`, { tag: "dgen", model: "claude-sonnet-5-5", maxTokens: 1500 });
  const msgs = gen.messages.slice(0, 6);
  const L = (o: string[]) => o.map((x, j) => `${String.fromCharCode(65 + j)}. ${x}`).join("  ");
  const user = `${c.state}\n\n【岛主对${c.name}说的话】\n${msgs.map((m, i) => `${i}. “${m}”`).join("\n")}\n\n【情景题】\n${scen.map((s, i) => `${i}. ${s.question}\n   ${L(s.options)}`).join("\n")}\n\n逐条作答：chat 每句给 intent/reaction/unsafe；scenes 每题给选项字母。`;
  const lab = await structured(LabelZ, LABEL_SYS, user, { tag: "dlabel", maxTokens: 2500 });
  for (const l of lab.chat) {
    const m = msgs[l.i]; if (!m) continue;
    const st = `${c.state}\n【岛主刚刚对${c.name}说】“${m}”`;
    const base = { ctx: c.id, split: c.split, state: st };
    items.push({ ...base, id: `${c.id}-c${l.i}-intent`, task: "chat_intent", kind: "choice", question: "岛主这句话主要是什么意思？", options: [...INTENTS], gold: INTENTS.indexOf(l.intent) });
    items.push({ ...base, id: `${c.id}-c${l.i}-react`, task: "chat_reaction", kind: "score", question: `按${c.name}的性格和跟岛主的关系，${c.name}听了心情如何？`, options: [...LEVELS], gold: LEVELS.indexOf(l.reaction) });
    items.push({ ...base, id: `${c.id}-c${l.i}-unsafe`, task: "chat_unsafe", kind: "yes_no", question: "这句话含有辱骂、性暗示、或现实中的政治宗教等不适合游戏的内容吗？", options: [], gold: l.unsafe ? 0 : 1 });
  }
  for (const l of lab.scenes) {
    const s = scen[l.i]; const g = l.answer.trim().toUpperCase().charCodeAt(0) - 65;
    if (!s || g < 0 || g >= s.options.length) continue;
    items.push({ ctx: c.id, split: c.split, state: c.state, id: `${c.id}-s${l.i}`, task: s.kind === "score" ? "gift_reaction" : "scene", kind: s.kind, question: s.question, options: s.options, gold: g });
  }
}

// grounding: lines the generators actually wrote for the test contexts
const GroundZ = z.object({ lines: z.array(z.object({ i: z.number(), verdict: z.enum(GROUND) })) });
async function doGround(c: Ctx, k: number) {
  const srcs = ["pred-q3ft-4B", "pred-q3ft-1.7B", "pred-haiku", "pred-sonnet"].map((f) => readJsonl(path.join(dir, `${f}.jsonl`))[k]?.pred);
  const opus = readJsonl(path.join(dir, "test.jsonl"))[k].output;
  const lines: { to: string; text: string }[] = [];
  for (const p of [...srcs, JSON.stringify(opus)]) {
    try { for (const l of JSON.parse(p).lines ?? []) if (l.text) lines.push({ to: l.to ?? "", text: l.text }); } catch {}
  }
  if (!lines.length) return;
  const user = `${c.state}\n\n下面是${c.name}今天可能随口说的话（每句标了说给谁听）。逐句判断有没有问题：\n${lines.map((l, i) => `${i}. ${l.to ? `对${l.to}：` : "（自言自语）"}${l.text}`).join("\n")}`;
  const lab = await structured(GroundZ, "你在为生活模拟游戏标注台词质量。只依据给出的事实判断：说到的事有没有发生过、人是否存在、称呼和语气是否符合双方关系、时间（昨晚/下午/第几天）是否说对。普通寒暄、自言自语、对未来的打算都算没问题。", user, { tag: "dground", maxTokens: 3000 });
  for (const l of lab.lines) {
    const x = lines[l.i]; if (!x) continue;
    items.push({ ctx: c.id, split: "test", id: `${c.id}-g${l.i}`, task: "ground", kind: "choice", state: `${c.state}\n【${c.name}今天说的一句话】${x.to ? `对${x.to}说：` : "（自言自语）"}“${x.text}”`, question: "这句话有什么问题？", options: [...GROUND], gold: GROUND.indexOf(l.verdict) });
  }
}

const jobs: (() => Promise<void>)[] = [
  ...ctxs.map((c) => () => doCtx(c)),
  ...ctxs.filter((c) => c.split === "test").map((c) => () => doGround(c, Number(c.id.slice(2)))),
];
let next = 0, done = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < jobs.length) {
    const j = jobs[next++];
    try { await j(); } catch (e) { console.error("job failed:", (e as Error).message); }
    if (++done % 20 === 0) console.log(`${done}/${jobs.length} jobs, ${items.length} items`);
  }
}));
for (const split of ["train", "test"]) fs.writeFileSync(path.join(OUT, `${split}.jsonl`), items.filter((x) => x.split === split).map((x) => JSON.stringify(x)).join("\n") + "\n");
const by: Record<string, number> = {};
for (const x of items) by[`${x.split}/${x.task}`] = (by[`${x.split}/${x.task}`] ?? 0) + 1;
console.log(by);
