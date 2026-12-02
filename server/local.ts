// Optional local model (an OpenAI-compatible server such as `mlx_lm server`) for small, frequent tasks.
// LOCAL_LLM_URL=http://127.0.0.1:8081  MIND_BACKEND=local
const URL = process.env.LOCAL_LLM_URL?.replace(/\/$/, "");
export const localEnabled = !!URL;
export const mindBackend = process.env.MIND_BACKEND === "local" && localEnabled ? "local" : "opus";

export async function localJson<T = unknown>(system: string, user: string, maxTokens = 700): Promise<T> {
  const t0 = Date.now();
  const res = await fetch(`${URL}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens: maxTokens, temperature: 0.7, top_p: 0.9 }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`local llm ${res.status}`);
  const j: any = await res.json();
  const text: string = j.choices?.[0]?.message?.content ?? "";
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("local llm: no json");
  console.log(`[local] ${Date.now() - t0}ms ${j.usage?.completion_tokens ?? "?"} tok`);
  return JSON.parse(m[0]) as T;
}
