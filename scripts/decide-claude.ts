// Claude baseline for typed decisions (no logprobs: one-hot probs). usage: npx tsx scripts/decide-claude.ts <test.jsonl> <out.jsonl> <model> [limit]
import fs from "node:fs";
import { z } from "zod";
import { structured } from "../server/llm";

const [inp, outp, model, lim] = process.argv.slice(2);
const items = fs.readFileSync(inp, "utf8").trim().split("\n").map((l) => JSON.parse(l)).slice(0, Number(lim ?? 1e9));
const out: string[] = [];
let next = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < items.length) {
    const it = items[next++];
    const opts: string[] = it.kind === "yes_no" ? ["是", "否"] : it.options;
    const labels = opts.map((_, j) => String.fromCharCode(65 + j));
    const Z = z.object({ answer: z.enum(labels as [string, ...string[]]) });
    const user = `${it.state}\n\n问题：${it.question}\n${opts.map((o, j) => `${labels[j]}. ${o}`).join("\n")}\n只选一个字母。`;
    const t0 = Date.now();
    try {
      const r = await structured(Z, "你是一个决策函数：根据给出的状态回答一道选择题。", user, { tag: "decide", model, maxTokens: 2000 });
      const j = labels.indexOf(r.answer);
      out.push(JSON.stringify({ id: it.id, task: it.task, kind: it.kind, gold: it.gold, probs: opts.map((_, k) => (k === j ? 1 : 0)), sec: (Date.now() - t0) / 1000 }));
    } catch (e) { console.error(it.id, (e as Error).message); }
  }
}));
fs.writeFileSync(outp, out.join("\n") + "\n");
