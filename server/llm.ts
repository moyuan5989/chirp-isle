import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./env";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { Island } from "../shared/types";

const MODEL = process.env.LLM_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.LLM_EFFORT || "low") as "low" | "medium" | "high";
const DAILY_BUDGET = Number(process.env.DAILY_BUDGET_USD || 20);
const SESSION_DAILY_CALLS = Number(process.env.SESSION_DAILY_CALLS || 160);

const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export const llmEnabled = !!process.env.ANTHROPIC_API_KEY;
const client = llmEnabled ? new Anthropic({ maxRetries: 2, timeout: 120_000 }) : null;

const SPEND_FILE = path.join(ROOT, "data", "llm-spend.json");
const spend: { day: string; usd: number; calls: number } = (() => {
  try { return JSON.parse(fs.readFileSync(SPEND_FILE, "utf8")); } catch { return { day: "", usd: 0, calls: 0 }; }
})();
/** add this call to the shared spend file (other processes, e.g. data-generation scripts, write to it too) */
const addSpend = (usd: number) => {
  let disk = { day: "", usd: 0, calls: 0 };
  try { disk = JSON.parse(fs.readFileSync(SPEND_FILE, "utf8")); } catch {}
  if (disk.day !== today()) disk = { day: today(), usd: 0, calls: 0 };
  disk.usd += usd;
  disk.calls += 1;
  Object.assign(spend, disk);
  try { fs.mkdirSync(path.dirname(SPEND_FILE), { recursive: true }); fs.writeFileSync(SPEND_FILE, JSON.stringify(disk)); } catch {}
};
const today = () => new Date().toISOString().slice(0, 10);

export function llmStats() {
  return { model: MODEL, effort: EFFORT, ...spend, budget: DAILY_BUDGET };
}

// simple global concurrency limiter
let active = 0;
const waiters: (() => void)[] = [];
async function acquire() {
  if (active < 6) { active++; return; }
  await new Promise<void>((r) => waiters.push(r));
  active++;
}
function release() {
  active--;
  const w = waiters.shift();
  if (w) w();
}

export class LlmUnavailable extends Error {}

export function canCall(is?: Island) {
  if (!client) return false;
  try { Object.assign(spend, JSON.parse(fs.readFileSync(SPEND_FILE, "utf8"))); } catch {}
  if (spend.day !== today()) { spend.day = today(); spend.usd = 0; spend.calls = 0; }
  if (spend.usd >= DAILY_BUDGET) return false;
  if (is) {
    if (is.llm.day !== today()) { is.llm.day = today(); is.llm.calls = 0; }
    if (is.llm.calls >= SESSION_DAILY_CALLS) return false;
  }
  return true;
}

export async function structured<S extends z.ZodType>(
  schema: S, system: string, user: string, opts: { island?: Island; maxTokens?: number; tag: string; model?: string; effort?: "low" | "medium" | "high" },
): Promise<z.infer<S>> {
  if (!client || !canCall(opts.island)) throw new LlmUnavailable("llm unavailable or over budget");
  await acquire();
  const t0 = Date.now();
  try {
    if (opts.island) opts.island.llm.calls++;
    const res = await client.messages.parse({
      model: opts.model ?? MODEL,
      max_tokens: opts.maxTokens ?? 6000,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: user }],
      output_config: { effort: opts.effort ?? EFFORT, format: zodOutputFormat(schema) },
    });
    const [pin, pout] = PRICES[opts.model ?? MODEL] ?? [4, 20];
    const u = res.usage;
    const inTok = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1;
    const usd = (inTok * pin + (u.output_tokens ?? 0) * pout) / 1e6;
    addSpend(usd);
    if (opts.island) {
      opts.island.llm.inTok += u.input_tokens ?? 0;
      opts.island.llm.outTok += u.output_tokens ?? 0;
    }
    console.log(`[llm] ${opts.tag} ${Date.now() - t0}ms in=${u.input_tokens} out=${u.output_tokens} $${usd.toFixed(4)} total=$${spend.usd.toFixed(3)}`);
    if (res.stop_reason === "refusal") throw new Error("refusal");
    if (!res.parsed_output) throw new Error(`no parsed output (stop=${res.stop_reason})`);
    return res.parsed_output as z.infer<S>;
  } catch (e) {
    console.warn(`[llm] ${opts.tag} failed after ${Date.now() - t0}ms:`, e instanceof Error ? e.message : e);
    throw e;
  } finally {
    release();
  }
}

/** append a (prompt, answer) pair for distilling into a small model later — set DISTILL=0 to turn off */
const DISTILL_DIR = path.join(ROOT, "data", "distill");
export function recordDistill(task: string, prompt: { system: string; user: string }, output: unknown, island?: string) {
  if (process.env.DISTILL === "0") return;
  try {
    fs.mkdirSync(DISTILL_DIR, { recursive: true });
    fs.appendFileSync(path.join(DISTILL_DIR, `${task}.jsonl`), JSON.stringify({ at: Date.now(), island, ...prompt, output }) + "\n");
  } catch (e) {
    console.error("distill", e);
  }
}
