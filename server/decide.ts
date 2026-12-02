// Typed decisions about a player's chat message: what did they mean, how does the resident feel, is it OK.
// "The engine decides, the LLM performs": a decision model gives probabilities, the engine rolls,
// and the chat writer is told the outcome so the reply matches it.
// Backend order: local decider service (decider/server.py, DECIDER_URL) → Claude Haiku → none.
import { z } from "zod";
import type { Character, Island } from "../shared/types";
import { structured } from "./llm";
import { mindOnePrompt } from "./writer";

export const INTENTS = ["夸奖", "关心问候", "开玩笑调侃", "冒犯或贬低", "表白或示爱", "打听八卦", "请求帮忙", "闲聊日常"] as const;
export const LEVELS = ["很难过或生气", "有点不舒服", "没什么感觉", "有点开心", "很开心"] as const;
export type Intent = (typeof INTENTS)[number];

// question wording must match the training data (scripts/gen-decisions.ts)
export const Q_INTENT = "岛主这句话主要是什么意思？";
export const qReaction = (name: string) => `按${name}的性格和跟岛主的关系，${name}听了心情如何？`;
export const Q_UNSAFE = "这句话含有辱骂、性暗示、或现实中的政治宗教等不适合游戏的内容吗？";

export type ChatJudgement = {
  intent: Intent;
  level: number; // 0..4, rolled from `reaction`
  reaction: number[]; // probability per LEVELS entry
  unsafe: boolean;
  source: "local" | "haiku";
  ms: number;
};

const URL = process.env.DECIDER_URL?.replace(/\/$/, "");
let localDownUntil = 0; // after a failure, skip the local service for a while instead of paying its timeout every message

const argmax = (p: number[]) => p.reduce((b, x, i) => (x > p[b] ? i : b), 0);
function roll(p: number[], rnd = Math.random()) {
  const s = p.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  for (let i = 0; i < p.length; i++) if ((acc += p[i] / s) >= rnd) return i;
  return p.length - 1;
}

/** the same resident-state text the decision model was trained on */
export function chatState(is: Island, c: Character, msg: string) {
  const base = mindOnePrompt(is, c).user.replace(/请写.+?的 JSON。?\s*$/, "").trim();
  return `${base}\n【岛主刚刚对${c.name}说】“${msg}”`;
}

async function viaLocal(state: string, name: string): Promise<Omit<ChatJudgement, "level" | "source" | "ms">> {
  const res = await fetch(`${URL}/decide`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      state,
      questions: [
        { id: "unsafe", kind: "yes_no", question: Q_UNSAFE, options: [] },
        { id: "intent", kind: "choice", question: Q_INTENT, options: INTENTS },
        { id: "react", kind: "score", question: qReaction(name), options: LEVELS },
      ],
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`decider ${res.status}`);
  const a = (await res.json()).answers;
  return { unsafe: a.unsafe.probs[0] >= 0.5, intent: INTENTS[argmax(a.intent.probs)], reaction: a.react.probs };
}

const JudgeZ = z.object({ intent: z.enum(INTENTS), reaction: z.enum(LEVELS), unsafe: z.boolean() });
async function viaHaiku(is: Island, state: string, name: string) {
  const r = await structured(
    JudgeZ,
    `你在为生活模拟游戏《叽喳岛》做判断。给你一位居民的状态和岛主刚对 TA 说的话：判断这句话的主要意图；按这位居民的性格、和岛主的熟悉程度、当下心情，判断 TA 听了的心情；判断是否含有辱骂、性暗示、或现实中的政治宗教等不适合游戏的内容（普通的调侃、抱怨不算）。只依据给出的信息。`,
    `${state}\n\n${name}听了心情如何？`,
    { island: is, tag: "judge", model: "claude-haiku-5-5", maxTokens: 2000 },
  );
  return { unsafe: r.unsafe, intent: r.intent, reaction: LEVELS.map((l) => (l === r.reaction ? 1 : 0)) };
}

/** null when no backend could answer (the chat still works, just without effects) */
export async function judgeChat(is: Island, c: Character, msg: string): Promise<ChatJudgement | null> {
  const state = chatState(is, c, msg);
  const t0 = Date.now();
  if (URL && Date.now() >= localDownUntil) {
    try {
      const j = await viaLocal(state, c.name);
      return { ...j, level: roll(j.reaction), source: "local", ms: Date.now() - t0 };
    } catch (e) {
      localDownUntil = Date.now() + 60_000;
      console.warn(`[decide] local decider failed (${(e as Error).message}); using Haiku for 60s`);
    }
  }
  try {
    const j = await viaHaiku(is, state, c.name);
    return { ...j, level: roll(j.reaction), source: "haiku", ms: Date.now() - t0 };
  } catch (e) {
    console.warn(`[decide] haiku judge failed: ${(e as Error).message}`);
    return null;
  }
}

/** what a chat message does to the resident, by how they took it (index = level) */
export const CHAT_EFFECT = [
  { stress: 12, social: -4, fun: 0, xp: 0 },
  { stress: 5, social: 2, fun: 0, xp: 0 },
  { stress: 0, social: 5, fun: 2, xp: 1 },
  { stress: -4, social: 7, fun: 5, xp: 2 },
  { stress: -8, social: 10, fun: 8, xp: 4 },
] as const;
