"""Jev-style typed decisions with a local MLX causal LM (Tacit prompt + readout, optional AnyJev-style debias).

decide(model, tok, state, question, options, kind="choice", rotate=False) -> {"answer", "probs", "margin"}
  kind: "choice" | "yes_no" | "score" (options ordered lowest first)
  rotate: read every cyclic rotation of the options and average (removes position bias; k forwards)

Used by server.py; kept identical to the readout the adapters were trained and evaluated with.
"""
import math, string, sys
import mlx.core as mx
from mlx_lm import load

LETTERS = string.ascii_uppercase
SYSTEM = ("You are a decision function. You will be given a state and one question. "
          "Reply with the answer label only: no words, no punctuation, no explanation.")


def labels_for(kind, k):
    if kind == "yes_no":
        return ["Yes", "No"]
    if kind == "score":
        return [str(i + 1) for i in range(k)]
    return list(LETTERS[:k])


def user_text(state, question, kind, options, labels):
    pre = ["State:", state or "(empty)", "", "Question: %s" % question]
    suf = []
    if kind == "yes_no":
        suf.append("Answer Yes or No.")
    elif kind == "score":
        pre.append("Pick the level that applies (the levels are ordered):")
        suf += ["%s. %s" % (labels[j], o) for j, o in enumerate(options)]
        suf.append("Answer with the number only.")
    else:
        pre.append("Options:")
        suf += ["%s. %s" % (labels[j], o) for j, o in enumerate(options)]
        suf.append("Answer with the letter only.")
    return "\n".join(pre) + "\n" + "\n".join(suf)


def render(tok, user):
    msgs = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]
    try:
        return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    except TypeError:
        return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)


def label_ids(tok, labels):
    out = []
    for lab in labels:
        for c in (lab, " " + lab):
            t = tok.encode(c, add_special_tokens=False)
            if len(t) == 1:
                out.append(t[0]); break
        else:
            raise ValueError("label %r not a single token" % lab)
    return out


def _read(model, tok, prompt, ids):
    toks = mx.array(tok.encode(prompt, add_special_tokens=False))[None]
    logits = model(toks)[0, -1].astype(mx.float32)
    sel = logits[mx.array(ids)]
    lp = sel - mx.logsumexp(sel)
    return [float(x) for x in lp.tolist()]


def decide(model, tok, state, question, options, kind="choice", rotate=False):
    k = 2 if kind == "yes_no" else len(options)
    labs = labels_for(kind, k)
    ids = label_ids(tok, labs)
    if kind != "choice" or not rotate:
        lp = _read(model, tok, render(tok, user_text(state, question, kind, options, labs)), ids)
    else:
        acc = [0.0] * k
        for r in range(k):  # option j sits at position (j - r) % k
            order = [options[(p + r) % k] for p in range(k)]
            lpr = _read(model, tok, render(tok, user_text(state, question, kind, order, labs)), ids)
            for p in range(k):
                acc[(p + r) % k] += lpr[p] / k
        m = max(acc); z = math.log(sum(math.exp(a - m) for a in acc)) + m
        lp = [a - z for a in acc]
    probs = [math.exp(x) for x in lp]
    if kind == "yes_no":
        return {"answer": probs[0] >= 0.5, "p_yes": probs[0], "probs": probs}
    j = max(range(k), key=lambda i: probs[i])
    top = sorted(lp, reverse=True)
    out = {"answer": options[j], "index": j, "probs": probs, "margin": top[0] - top[1]}
    if kind == "score":
        out["score"] = sum(i * p for i, p in enumerate(probs))  # 0-based expected level
    return out
