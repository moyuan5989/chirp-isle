// Blind-judge several systems' answers for the same mind prompts. usage: npx tsx scripts/judge-mind.ts out.json a.jsonl b.jsonl ...
// each file: rows with {system,user,output,pred?}; the special name "opus" uses row.output from the first file.
import fs from "node:fs";
import { z } from "zod";
import { structured } from "../server/llm";

const [outPath, ...files] = process.argv.slice(2);
const arms = files.map((f) => ({ name: f === "opus" ? "opus" : f.split("/").pop()!.replace(".jsonl", ""), rows: f === "opus" ? null : fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l)) }));
const base = arms.find((a) => a.rows)!.rows!;
const n = Math.min(...arms.filter((a) => a.rows).map((a) => a.rows!.length));
const ScoreZ = z.object({ ratings: z.array(z.object({ label: z.string(), natural: z.number(), grounded: z.number(), persona: z.number(), overall: z.number(), note: z.string() })) });
const sys = `你是游戏文案评审。同一个输入下有几份匿名答案（A、B、C…），每份是某位小岛居民的“睡前回想 + 这两天在想的事 + 今天随口说的几句话”。逐份打 1~5 分（5 最好），可以同分：
- natural：台词像不像真人随口说的话；平实、简短、不做作、没有“AI味”和说教。
- grounded：是否只基于给定事实（发生过的事、关系、记忆），有没有编造事件或不存在的人；有没有用上具体的事。
- persona：是否贴合角色卡的性格、说话方式；暗恋是否保密。
- overall：整体放进游戏里的可用程度。
JSON 格式出错或无法解析的答案，各项给 1。note 用一句话说主要问题。`;
const results: any[] = [];
let next = 0;
async function one(i: number) {
  const row = base[i];
  const answers = arms.map((a) => ({ arm: a.name, text: a.rows ? String(a.rows[i].pred ?? JSON.stringify(a.rows[i].output)) : JSON.stringify(row.output) }));
  const order = answers.map((x, k) => ({ x, r: Math.random(), k })).sort((p, q) => p.r - q.r).map((p) => p.x);
  const labels = order.map((_, k) => String.fromCharCode(65 + k));
  const user = `【输入】\n${row.user}\n\n${order.map((o, k) => `【答案 ${labels[k]}】\n${o.text.slice(0, 1500)}`).join("\n\n")}`;
  try {
    const out = await structured(ScoreZ, sys, user, { maxTokens: 2000, tag: "judge" });
    for (const r of out.ratings) {
      const k = labels.indexOf(r.label.trim().replace(/^答案\s*/, ""));
      if (k >= 0) results.push({ i, arm: order[k].arm, ...r });
    }
  } catch (e) { console.error(i, (e as Error).message); }
}
await Promise.all(Array.from({ length: 6 }, async () => { while (next < n) await one(next++); }));
fs.writeFileSync(outPath, JSON.stringify(results, null, 1));
const by: Record<string, any[]> = {};
for (const r of results) (by[r.arm] ??= []).push(r);
console.log("arm".padEnd(26) + ["natural", "grounded", "persona", "overall"].map((k) => k.padStart(10)).join("") + "     n");
for (const [arm, rs] of Object.entries(by)) {
  const m = (k: string) => (rs.reduce((s, r) => s + r[k], 0) / rs.length).toFixed(2);
  console.log(arm.padEnd(26) + ["natural", "grounded", "persona", "overall"].map((k) => m(k).padStart(10)).join("") + String(rs.length).padStart(6));
}
