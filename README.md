# 叽喳岛 Chirp Isle

An AI "island life" sim. You design little dumpling residents (or describe them in one sentence and let AI design them); they live on their own, make friends, fight, fall in love, and the island newspaper reports on it every morning. You're the island owner watching from the sidelines: chat with residents, feed them, give gifts, play matchmaker, whisper to them, or open director mode and stage a scene yourself.

**Each browser gets its own island** (httpOnly cookie → `data/islands/<sid>.json`).

## Quick start

Requires Node.js 20+ (developed on Node 23) and an [Anthropic API key](https://console.anthropic.com/).

```bash
npm install
cp .env.example .env      # then fill in ANTHROPIC_API_KEY
./start.sh                # builds the client if needed, starts the server in the background
open http://127.0.0.1:4580
```

- `./stop.sh` stops it.
- `tail -f logs/server.log` shows the log; every LLM call is logged with its cost.
- `start.sh` uses `zsh` and macOS `caffeinate` (keeps the machine awake). On Linux run `npm run build && npm start`.

### Development

```bash
npm run dev:server    # tsx watch, API on :4580
npm run dev:client    # Vite on :5199, proxies /api to :4580
npm run typecheck
```

## Configuration (`.env`)

`.env` is gitignored, **never commit it**. See [`.env.example`](.env.example) for the full annotated list.

| Key | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | (required) | Claude API key |
| `SECRETS_ENV_FILE` | none | Instead of putting the key here, point at another `.env` that has it. Only `ANTHROPIC_API_KEY` is read from it. |
| `PORT` | `4580` | HTTP port |
| `LLM_MODEL` / `LLM_EFFORT` | `claude-opus-5-5` / `low` | Model used for all writing tasks |
| `DAILY_BUDGET_USD` | `20` | Global daily spending cap (resets at UTC midnight, persisted in `data/llm-spend.json`). Once it's exceeded, the game falls back to built-in canned text and keeps running. |
| `SESSION_DAILY_CALLS` | `160` | Daily LLM call cap per island |
| `DISTILL` | on | Logs every (prompt, answer) pair to `data/distill/` for training small models. Set to `0` to turn it off. |
| `LOCAL_LLM_URL`, `MIND_BACKEND=local` | off | Experimental: run the nightly reflection on a local OpenAI-compatible server (e.g. `mlx_lm server`) |

Load order (first wins): real environment variables → `.env` → `SECRETS_ENV_FILE`.

## Sharing it publicly

The server listens on `127.0.0.1` only. To let friends play, put it behind a reverse proxy or a tunnel (e.g. `tailscale funnel`, `cloudflared`). Keep `DAILY_BUDGET_USD` set: every visitor spends your API credits.

## Architecture: "the engine decides, the LLM performs"

Rules and dice live in code. Claude only writes the words, so the world stays consistent and cheap to run, and it keeps working when the LLM is unavailable.

| Path | Role |
|---|---|
| `server/engine.ts` | Relationship ledger (expiring modifiers + stages), needs, money, level-ups |
| `server/sim.ts` | Clock and daily rhythm (details below) |
| `server/director.ts` | Picks events by storyteller (cozy / daily / drama), drama budget, freshness and adaptive difficulty; books the cast, goes live, resolves |
| `server/templates.ts` | 20 event templates (meet / fight / crush / confession / breakup / rumor / compete / dream / director mode…). The engine decides cast, choices, outcome probabilities and effects. |
| `server/writer.ts` | Everything Claude writes, as structured output validated with zod: scene scripts, the morning newspaper, character design from one line, 1:1 chat, the nightly reflection (each resident's concern + tomorrow's lines + small moments) |
| `server/llm.ts` | Claude client: structured output, cost accounting, daily budget, per-island call cap |
| `server/index.ts` | Express API + static client |
| `shared/` | Types, content tables, preset residents |
| `src/` | React + SVG client: dumpling character kit (5 body shapes × 15 expressions × 16 hairstyles × 10 accessories), island map, theater, newspaper, share cards |

How `server/sim.ts` keeps time:

- **Speed:** daytime runs at 0.42 game minutes per real second, so a game day takes about 40 real minutes. Nights run 12× faster.
- **Life on the island:** residents follow schedules, and ambient chatter and small moments happen on their own.
- **Mornings:** each new day starts with a morning-processing step.
- **Catch-up:** when you've been away, the island fast-forwards in proportion to how long you were gone.

### Scripts (`scripts/`)

Offline tools for evaluating models on the game's tasks. They call the API and count toward the same daily budget.

| Script | What it does |
|---|---|
| `soak.ts` | Runs the engine for 3 game days with no LLM and prints the events. A quick sanity check. |
| `gen-mind.ts` | Builds a distillation set for the nightly-reflection task (synthetic islands, answered by Claude) |
| `infer-claude.ts`, `judge-mind.ts` | Run a Claude model on held-out prompts, then blind-judge several systems against each other |
| `gen-decisions.ts`, `decide-claude.ts` | Build and baseline a Chinese "typed decision" dataset (intent / reaction / moderation / scene choice / line grounding) |

```bash
npx tsx scripts/soak.ts [cozy|daily|drama]
```
