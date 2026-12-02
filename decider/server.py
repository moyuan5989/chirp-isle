"""Local typed-decision service for Chirp Isle (Apple Silicon, MLX).

The game asks small multiple-choice questions about a resident ("what did the player mean?",
"how does she feel hearing it?") and gets back a probability per option; the engine rolls the dice.

  POST /decide  {"state": str, "questions": [{"id": str, "question": str, "options": [str], "kind": "choice"|"score"|"yes_no"}]}
             -> {"answers": {id: {"probs": [float]}}, "ms": int}
  GET  /health  -> {"ok": true, "model": ..., "adapter": ...}

Questions about the same state share its KV cache, so only the question tail is re-read.
Requests are served one at a time (MLX is not thread-safe); each takes ~0.2–0.6 s for a 1.7B model.

usage: python decider/server.py --model morriszjm/Tacit-1.7B [--adapter path/to/lora] [--port 4581]
"""
import argparse, json, os, sys, time
from http.server import BaseHTTPRequestHandler, HTTPServer

import mlx.core as mx
from mlx_lm import load
from mlx_lm.models.cache import can_trim_prompt_cache, make_prompt_cache, trim_prompt_cache

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decide import label_ids, labels_for, render, user_text  # noqa: E402

KINDS = {"choice", "score", "yes_no"}


class Reader:
    """Last-position logits for a prompt, reusing the KV cache of the longest shared token prefix."""

    def __init__(self, model, tok):
        self.model, self.tok = model, tok
        self.reset()

    def reset(self):
        self.cache = make_prompt_cache(self.model)
        self.toks: list[int] = []

    def logits(self, prompt: str):
        toks = self.tok.encode(prompt, add_special_tokens=False)
        k, n = 0, min(len(toks), len(self.toks))
        while k < n and toks[k] == self.toks[k]:
            k += 1
        k = min(k, len(toks) - 1)  # always feed at least one token
        drop = len(self.toks) - k
        if drop and can_trim_prompt_cache(self.cache):
            trim_prompt_cache(self.cache, drop)
        elif drop:
            self.reset(); k = 0
        out = self.model(mx.array(toks[k:])[None], cache=self.cache)
        self.toks = toks
        return out[0, -1].astype(mx.float32)


def answer(reader: Reader, state: str, q: dict) -> list[float]:
    kind = q.get("kind", "choice")
    if kind not in KINDS:
        raise ValueError(f"bad kind {kind!r}")
    options = [str(o) for o in q.get("options", [])]
    k = 2 if kind == "yes_no" else len(options)
    if k < 2 or k > 26:
        raise ValueError("need 2..26 options")
    labs = labels_for(kind, k)
    ids = label_ids(reader.tok, labs)
    logits = reader.logits(render(reader.tok, user_text(state, str(q["question"]), kind, options, labs)))
    sel = logits[mx.array(ids)]
    return [float(x) for x in mx.softmax(sel).tolist()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="morriszjm/Tacit-1.7B")
    ap.add_argument("--adapter", default=None)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=4581)
    a = ap.parse_args()
    adapter = os.path.expanduser(a.adapter) if a.adapter else None
    model, tok = load(a.model, adapter_path=adapter)
    reader = Reader(model, tok)
    info = {"ok": True, "model": a.model, "adapter": os.path.basename(adapter.rstrip("/")) if adapter else None}

    class H(BaseHTTPRequestHandler):
        def _send(self, code, obj):
            body = json.dumps(obj, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            self._send(200, info) if self.path == "/health" else self._send(404, {"error": "not found"})

        def do_POST(self):
            if self.path != "/decide":
                return self._send(404, {"error": "not found"})
            try:
                n = int(self.headers.get("content-length", 0))
                if n > 200_000:
                    raise ValueError("body too large")
                req = json.loads(self.rfile.read(n))
                state = str(req.get("state", ""))[:20_000]
                qs = req.get("questions") or []
                if not isinstance(qs, list) or not 1 <= len(qs) <= 8:
                    raise ValueError("questions: 1..8")
                t0 = time.time()
                out = {str(q.get("id", i)): {"probs": answer(reader, state, q)} for i, q in enumerate(qs)}
                self._send(200, {"answers": out, "ms": round((time.time() - t0) * 1000)})
            except Exception as e:  # noqa: BLE001 — report to the caller, keep serving
                reader.reset()
                self._send(400, {"error": str(e)})

        def log_message(self, fmt, *args):
            pass

    print(f"decider ready on http://{a.host}:{a.port} ({a.model}{' + ' + info['adapter'] if adapter else ''})", flush=True)
    HTTPServer((a.host, a.port), H).serve_forever()


if __name__ == "__main__":
    main()
