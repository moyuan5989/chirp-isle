// Run a Claude model on the per-resident mind test prompts. usage: LLM_MODEL=claude-haiku-5-5 npx tsx scripts/infer-claude.ts in.jsonl out.jsonl
import fs from "node:fs";
import { z } from "zod";
import { structured } from "../server/llm";
import { EMOTIONS, type Emotion } from "../shared/content";

const OneZ = z.object({
  reflection: z.string(),
  concern: z.object({ kind: z.enum(["closer", "makeup", "confess", "avoid", "help", "self", "none"]), with: z.string(), text: z.string() }),
  lines: z.array(z.object({ text: z.string(), to: z.string(), emotion: z.enum(EMOTIONS as [Emotion, ...Emotion[]]) })),
});
const [inp, outp] = process.argv.slice(2);
const rows = fs.readFileSync(inp, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const out: any[] = new Array(rows.length);
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < rows.length) {
    const i = next++, r = rows[i], t0 = Date.now();
    try {
      const o = await structured(OneZ, r.system, r.user, { maxTokens: 3000, tag: "infer" });
      out[i] = { ...r, pred: JSON.stringify(o), sec: (Date.now() - t0) / 1000 };
    } catch (e) { out[i] = { ...r, pred: "", err: (e as Error).message }; }
  }
}));
fs.writeFileSync(outp, out.map((x) => JSON.stringify(x)).join("\n") + "\n");
