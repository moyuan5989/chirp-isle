import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import type { Character, Emotion } from "../../shared/types";
import { BOND_LABEL, FOODS, GIFTS, ITEMS, LOC, STAGE_LABEL, opinionTier, personalityType } from "../../shared/content";
import { Avatar } from "../art/Avatar";
import { api, charById, ui, type CState } from "../store";
import { cx, edgeOf, moodEmoji, moodEmotion, moodOf, opinionOf } from "../lib";
import { blip, sfx } from "../voice";
import { Icon, iconOf, rich } from "../art/Icons";

export function Sheet({ title, icon, onClose, children, centered }: { title: ReactNode; icon?: ReactNode; onClose: () => void; children: ReactNode; centered?: boolean }) {
  return (
    <div className={cx("scrim", centered && "centered")} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          {icon}
          <h2>{typeof title === "string" ? rich(title) : title}</h2>
          <button className="btn close-x" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Bar({ v, color }: { v: number; color: string }) {
  return <div className="bar"><i style={{ width: `${Math.max(3, Math.min(100, v))}%`, background: color }} /></div>;
}

function useTyped(text: string, pitch: number) {
  const [n, setN] = useState(0);
  useEffect(() => setN(0), [text]);
  useEffect(() => {
    if (n >= text.length) return;
    const t = setTimeout(() => {
      if (n % 2 === 0) blip(text[n], pitch);
      setN(n + 1);
    }, 32);
    return () => clearTimeout(t);
  }, [n, text, pitch]);
  return text.slice(0, n);
}

/* ---------------- reaction popup ---------------- */
export interface Reaction { charId: string; line: string; emotion: Emotion; notes: string[]; sceneId?: string }

export function ReactionView({ is, r, onClose }: { is: CState; r: Reaction; onClose: () => void }) {
  const c = charById(is, r.charId);
  const shown = useTyped(r.line ?? "", c?.voice.pitch ?? 0.5);
  useEffect(() => {
    if (r.emotion === "love") sfx.love();
    else if (r.emotion === "dizzy" || r.emotion === "sad") sfx.bad();
    else sfx.good();
  }, [r]);
  if (!c) return null;
  return (
    <Sheet title={c.name} onClose={onClose} centered>
      <div className="reaction">
        <Avatar look={c.look} emotion={r.emotion} action={r.emotion === "love" ? "heart" : r.emotion === "happy" ? "hop" : r.emotion === "dizzy" ? "tremble" : "nod"} actionKey={r.line} size={150} />
        <div className="line">「{shown}」</div>
        <div className="col" style={{ gap: 6 }}>
          {r.notes.map((n, i) => <div key={i} className="effect good">{rich(n)}</div>)}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn primary grow" onClick={onClose}>{r.sceneId ? "好的，等着看！" : "继续"}</button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- item picker ---------------- */
export function ItemPicker({ is, kind, onPick, onClose, title }: { is: CState; kind: "food" | "gift"; onPick: (id: string) => void; onClose: () => void; title: string }) {
  const list = kind === "food" ? FOODS : GIFTS;
  const owned = list.filter((f) => (is.inventory[f.id] ?? 0) > 0);
  return (
    <Sheet title={title} onClose={onClose}>
      {owned.length === 0 && (
        <div className="card" style={{ padding: 14, textAlign: "center", marginBottom: 10 }}>
          背包里没有{kind === "food" ? "食物" : "礼物"}了。<br />
          <button className="btn sun small" style={{ marginTop: 8 }} onClick={() => { onClose(); ui({ type: "openAction", action: "shop" }); }}>去小卖部买点</button>
        </div>
      )}
      <div className="item-grid">
        {owned.map((f) => (
          <button key={f.id} className="item" onClick={() => onPick(f.id)}>
            <span className="ct">×{is.inventory[f.id]}</span>
            <span className="em"><Icon name={iconOf(f.emoji) ?? "gift"} size={40} /></span>
            {f.name}
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>每个人口味不同：找到 TA 的最爱会有惊喜，喂错了……也会有“惊喜”。</p>
    </Sheet>
  );
}

/* ---------------- request modal ---------------- */
export function RequestModal({ is, reqId, onClose, onReaction }: { is: CState; reqId: string; onClose: () => void; onReaction: (r: Reaction) => void }) {
  const r = is.requests.find((x) => x.id === reqId);
  const c = r ? charById(is, r.charId) : undefined;
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const shown = useTyped(r?.text ?? "", c?.voice.pitch ?? 0.5);
  if (!r || !c) return null;
  const send = async (option: string) => {
    setBusy(true);
    try {
      const out = await api<any>(`/api/request/${r.id}`, { option });
      onReaction({ charId: c.id, line: out.line ?? "谢谢！", emotion: out.emotion ?? "happy", notes: out.notes ?? [], sceneId: out.sceneId });
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const feedIt = async (itemId: string) => {
    setBusy(true);
    try {
      const out = await api<any>(`/api/feed`, { charId: c.id, itemId });
      onReaction({ charId: c.id, line: out.line, emotion: out.emotion, notes: out.notes ?? [] });
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  if (picking) return <ItemPicker is={is} kind="food" title={`给${c.name}吃点什么？`} onPick={feedIt} onClose={() => setPicking(false)} />;
  const emo: Emotion = r.kind === "sad" ? "sad" : r.kind === "hungry" ? "nervous" : r.kind === "opinion" || r.kind === "crush" ? "shy" : r.kind === "makeup" ? "sad" : r.kind === "bored" ? "sleepy" : "thinking";
  return (
    <Sheet title={c.name} onClose={onClose} centered>
      <div className="reaction">
        <Avatar look={c.look} emotion={emo} size={140} />
        <div className="line">「{shown}」</div>
        {err && <div className="effect bad" style={{ marginBottom: 8 }}>{err}</div>}
        <div className="col">
          {r.kind === "hungry" ? (
            <button className="btn sun big block" disabled={busy} onClick={() => setPicking(true)}><Icon name="onigiri" /> 从背包里选吃的</button>
          ) : (
            r.options.map((o, i) => (
              <button key={o.key} className={cx("btn block", ["sun", "sky", "mint", "lav"][i % 4])} disabled={busy} onClick={() => { sfx.tap(); send(o.key); }}>{o.label}</button>
            ))
          )}
          <button className="btn ghost small" onClick={() => { onClose(); ui({ type: "openChar", id: c.id }); }}>查看{c.name}的资料</button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- level up ---------------- */
export function LevelUpModal({ is, charId, onClose, onReaction }: { is: CState; charId: string; onClose: () => void; onReaction: (r: Reaction) => void }) {
  const c = charById(is, charId);
  const [mode, setMode] = useState<"pick" | "catchphrase" | "quirk">("pick");
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { sfx.levelup(); }, []);
  if (!c) return null;
  const send = async (kind: string) => {
    try {
      const out = await api<any>(`/api/levelup/${c.id}`, { kind, text });
      onReaction({ charId: c.id, line: out.line, emotion: "happy", notes: out.notes ?? [] });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Sheet title={`${c.name} 升级啦！`} onClose={onClose} centered>
      <div className="reaction">
        <Avatar look={c.look} emotion="laugh" action="sparkle" size={140} />
        <div className="line">Lv.{c.level}！选一个奖励吧</div>
        {err && <div className="effect bad">{err}</div>}
        {mode === "pick" ? (
          <div className="col">
            <button className="btn sun block" onClick={() => setMode("catchphrase")}><Icon name="chat" /> 教 TA 一句新口头禅</button>
            <button className="btn sky block" onClick={() => setMode("quirk")}><Icon name="sparkle" /> 给 TA 一个新小习惯</button>
            <button className="btn mint block" onClick={() => send("money")}><Icon name="coin" /> 收下 150 金币零花钱</button>
          </div>
        ) : (
          <div className="col">
            <input className="input" autoFocus maxLength={mode === "quirk" ? 24 : 30} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={mode === "quirk" ? "例如：每次紧张就开始数鸽子" : "例如：问题不大，问题很大！"} />
            <div className="row">
              <button className="btn ghost" onClick={() => setMode("pick")}>返回</button>
              <button className="btn primary grow" disabled={!text.trim()} onClick={() => send(mode)}>确定</button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/* ---------------- chat ---------------- */
type Msg = { role: "user" | "assistant"; text: string; emotion?: Emotion; note?: { text: string; tone: "pos" | "neg" | "mid" } };
export function ChatSheet({ is, charId, onClose }: { is: CState; charId: string; onClose: () => void }) {
  const c = charById(is, charId);
  const [hist, setHist] = useState<Msg[]>([]);
  const [budget, setBudget] = useState(8);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [emo, setEmo] = useState<Emotion>("happy");
  const [key, setKey] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<any>(`/api/chat/${charId}/history`).then((r) => { setHist(r.history); setBudget(r.budget); });
  }, [charId]);
  useEffect(() => { log.current?.scrollTo(0, 1e6); }, [hist, busy]);
  if (!c) return null;
  const send = async () => {
    const m = text.trim();
    if (!m || busy) return;
    setText("");
    setHist((h) => [...h, { role: "user", text: m }]);
    setBusy(true);
    try {
      const r = await api<any>(`/api/chat/${charId}`, { message: m });
      const fx = r.effect;
      const note: Msg["note"] = fx?.blocked ? { text: "这句话没有被理会", tone: "mid" }
        : fx ? { text: `${c.name}${fx.feeling}`, tone: fx.level >= 3 ? "pos" : fx.level <= 1 ? "neg" : "mid" } : undefined;
      setHist((h) => [...h, { role: "assistant", text: r.reply, emotion: r.emotion, note }]);
      setBudget(r.budget);
      setEmo(r.emotion);
      setKey((k) => k + 1);
      for (let i = 0; i < Math.min(r.reply.length, 40); i += 2) setTimeout(() => blip(r.reply[i], c.voice.pitch), i * 30);
    } catch (e) {
      setHist((h) => [...h, { role: "assistant", text: `（${(e as Error).message}）` }]);
    }
    setBusy(false);
  };
  return (
    <Sheet title={`和${c.name}聊天`} onClose={onClose} icon={<Avatar look={c.look} emotion={emo} action={key ? "nod" : "none"} actionKey={key} size={52} />}>
      <div className="chat">
        <div className="chat-log" ref={log}>
          {hist.length === 0 && <div className="muted" style={{ textAlign: "center", padding: 20 }}>{c.name}正看着你，好像在等你先开口。<br />（TA 会记得你们聊过的话）</div>}
          {hist.map((m, i) => (
            <Fragment key={i}>
              <div className={cx("msg", m.role === "user" ? "me" : "them")}>{m.text}</div>
              {m.note && <div className={cx("msg-note", m.note.tone)}>{m.note.tone === "pos" ? "♥ " : m.note.tone === "neg" ? "💧 " : ""}{m.note.text}</div>}
            </Fragment>
          ))}
          {busy && <div className="msg them"><span className="typing"><i /><i /><i /></span></div>}
        </div>
        <div className="row">
          <input className="input grow" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send()}
            placeholder={budget > 0 ? `说点什么…（今天还能聊 ${budget} 句）` : `${c.name}今天聊累了`} disabled={budget <= 0} />
          <button className="btn primary" onClick={send} disabled={busy || budget <= 0 || !text.trim()}>发送</button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- character panel ---------------- */
export function CharacterPanel({ is, charId, onClose, onReaction }: { is: CState; charId: string; onClose: () => void; onReaction: (r: Reaction) => void }) {
  const c = charById(is, charId);
  const [open, setOpen] = useState<string | null>(null);
  const [picker, setPicker] = useState<"food" | "gift" | null>(null);
  const [bark, setBark] = useState<string | null>(null);
  const [barkKey, setBarkKey] = useState(0);
  const [showStory, setShowStory] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const barkShown = useTyped(bark ?? "", c?.voice.pitch ?? 0.5);
  if (!c) return null;
  const type = personalityType(c.personality);
  const mood = moodOf(c);
  const others = is.characters.filter((o) => o.id !== c.id).map((o) => ({ o, v: opinionOf(is, c.id, o.id), e: edgeOf(is, c.id, o.id) })).sort((a, b) => b.v - a.v);
  const sceneNow = is.scenes.find((s) => s.status === "live" && s.cast.includes(c.id));
  const give = async (itemId: string) => {
    setPicker(null);
    try {
      const out = await api<any>(`/api/feed`, { charId: c.id, itemId });
      onReaction({ charId: c.id, line: out.line, emotion: out.emotion, notes: out.notes ?? [] });
    } catch (e) {
      ui({ type: "flash", text: (e as Error).message });
    }
  };
  if (picker) return <ItemPicker is={is} kind={picker} title={picker === "food" ? `给${c.name}吃点什么？` : `送${c.name}什么礼物？`} onPick={give} onClose={() => setPicker(null)} />;
  const status = rich(c.asleep ? "💤 在家睡觉" : sceneNow ? `🎬 正在${LOC[sceneNow.location].name}上演剧情` : `📍 在${LOC[c.location].name}`);
  return (
    <Sheet title={c.name} onClose={onClose}>
      <div className="char-hero">
        <div className="portrait" onClick={() => { setBark(c.barks[Math.floor(Math.random() * c.barks.length)] ?? c.catchphrase); setBarkKey((k) => k + 1); }}>
          <Avatar look={c.look} emotion={bark ? "happy" : moodEmotion(c)} action={barkKey ? "hop" : "none"} actionKey={barkKey} size={104} asleep={c.asleep && !bark} />
        </div>
        <div className="col grow" style={{ gap: 5 }}>
          <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className="type-badge">{type.name}</span>
            <span className="chip">Lv.{c.level}</span>
            <span className="chip">{rich(moodEmoji(mood))} 心情 {Math.round(mood)}</span>
          </div>
          <div className="muted" style={{ fontSize: 13 }}>{type.blurb} · {c.pronoun}</div>
          <div style={{ fontWeight: 800 }}><Icon name="chat" />「{bark ? barkShown : c.catchphrase}」</div>
          <div style={{ fontSize: 13 }}>{status}</div>
          <div className="bar" title="幸福度"><i style={{ width: `${(c.xp / (c.level * 100)) * 100}%`, background: "var(--pink)" }} /></div>
        </div>
      </div>

      <div className="action-grid" style={{ marginTop: 14 }}>
        <button className="btn" onClick={() => ui({ type: "openChat", id: c.id })}><span className="ico"><Icon name="chat" size={26} /></span>聊天</button>
        <button className="btn" onClick={() => setPicker("food")}><span className="ico"><Icon name="onigiri" size={26} /></span>喂食</button>
        <button className="btn" onClick={() => setPicker("gift")}><span className="ico"><Icon name="gift" size={26} /></span>送礼</button>
        <button className="btn" onClick={() => ui({ type: "openAction", action: "whisper", charId: c.id })}><span className="ico"><Icon name="whisper" size={26} /></span>悄悄话</button>
        <button className="btn" onClick={() => ui({ type: "openAction", action: "matchmake", charId: c.id })}><span className="ico"><Icon name="hearts" size={26} /></span>撮合</button>
        <button className="btn" onClick={() => ui({ type: "openCreator", editId: c.id })}><span className="ico"><Icon name="pencil" size={26} /></span>编辑</button>
      </div>
      {sceneNow && <button className="btn primary block" style={{ marginTop: 10 }} onClick={() => ui({ type: "openScene", id: sceneNow.id })}><Icon name="clapper" /> 去看 TA 的剧情！</button>}

      {c.concern && (
        <div className="concern"><Icon name="thought" size="1.3em" /><span><b>这两天在想：</b>{c.concern.text}</span></div>
      )}
      <div className="section-title">状态</div>
      <div className="col" style={{ gap: 6 }}>
        <div className="need-row"><span><Icon name="onigiri" /> 饱腹</span><Bar v={100 - c.needs.hunger} color="#ffb84d" /></div>
        <div className="need-row"><span><Icon name="balloon" /> 开心</span><Bar v={c.needs.fun} color="#6cc6ee" /></div>
        <div className="need-row"><span><Icon name="friend" /> 社交</span><Bar v={c.needs.social} color="#5fd0a8" /></div>
        <div className="need-row"><span><Icon name="anger" /> 压力</span><Bar v={c.stress} color="#e5576b" /></div>
      </div>

      <div className="section-title">小习惯</div>
      <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
        {c.quirks.map((q, i) => <span key={i} className="chip">{q}</span>)}
        {!c.quirks.length && <span className="muted">暂时很正常（暂时）</span>}
      </div>

      <div className="section-title" onClick={() => setShowStory(!showStory)} style={{ cursor: "pointer" }}>背景故事 {showStory ? "▾" : "▸"}</div>
      {showStory && <div className="card" style={{ padding: 12, fontSize: 14, lineHeight: 1.7 }}>{c.backstory || "（还没写）"}<div className="muted" style={{ marginTop: 6 }}>说话方式：{c.speechStyle}</div></div>}

      <div className="section-title">人际关系</div>
      {others.length === 0 && <div className="muted">岛上只有 TA 一个人……快去添加新居民吧。</div>}
      {others.map(({ o, v, e }) => {
        const tier = opinionTier(v);
        const back = opinionOf(is, o.id, c.id);
        const expanded = open === o.id;
        return (
          <div key={o.id}>
            <div className="rel-row" onClick={() => setOpen(expanded ? null : o.id)}>
              <div className="mini"><Avatar look={o.look} emotion={v >= 45 ? "happy" : v <= -10 ? "angry" : "neutral"} size={40} idle={false} /></div>
              <div className="grow">
                <div style={{ fontWeight: 800 }}>{o.name} {e.bond !== "family" && <span className="chip" style={{ fontSize: 11, padding: "1px 7px" }}>{STAGE_LABEL[e.stage]}</span>}{e.bond && e.bond !== "crush" && !(e.bond === "dating" && e.stage === "dating") && !(e.bond === "married" && e.stage === "married") && !(e.bond === "rival" && e.stage === "rival") && <span className="chip" style={{ fontSize: 11, padding: "1px 7px", background: "#efe9ff", marginLeft: 4 }} title={e.bondText}>{e.bondText?.startsWith(`${o.name}是${c.name}的`) ? e.bondText.slice(o.name.length + c.name.length + 2) : BOND_LABEL[e.bond]}</span>} {e.crush && <span title="暗恋中"><Icon name="heart" size="1.1em" /></span>}</div>
                <div className="muted" style={{ fontSize: 12 }}>{c.name}对TA：{rich(tier.emoji)} {tier.label} · TA对{c.name}：{rich(opinionTier(back).emoji)}</div>
              </div>
              <div style={{ fontWeight: 900, color: v >= 0 ? "var(--good)" : "var(--bad)" }}>{v > 0 ? "+" : ""}{v}</div>
            </div>
            {expanded && (
              <div className="ledger">
                {e.mods.length === 0 && <span className="muted">还没有共同经历</span>}
                {[...e.mods].reverse().map((m, i) => (
                  <div key={i}>
                    <span className={m.value >= 0 ? "pos" : "neg"}>{m.value > 0 ? "+" : ""}{m.value}</span> {m.label}
                    <span className="muted"> · 第{m.day}天{m.expires - is.day <= 3 ? ` · ${Math.max(0, m.expires - is.day)}天后淡忘` : ""}</span>
                  </div>
                ))}
                {e.chatBonus >= 1 && <div><span className="pos">+{Math.round(e.chatBonus)}</span> 日常闲聊</div>}
              </div>
            )}
          </div>
        );
      })}

      <div className="section-title">最近的记忆</div>
      <div className="col" style={{ gap: 5 }}>
        {[...c.memories].reverse().slice(0, 6).map((m, i) => <div key={i} style={{ fontSize: 14 }}><Icon name="pencil" size="1.1em" /> <span className="muted">第{m.day}天</span> {m.text}</div>)}
        {!c.memories.length && <span className="muted">还没有什么值得记住的事</span>}
      </div>

      <div style={{ marginTop: 18, textAlign: "center" }}>
        {confirmLeave ? (
          <div className="row" style={{ justifyContent: "center" }}>
            <span>确定让 {c.name} 搬走？</span>
            <button className="btn small" onClick={() => setConfirmLeave(false)}>算了</button>
            <button className="btn small primary" onClick={async () => { await api(`/api/character/${c.id}`, {}, "DELETE"); onClose(); }}>搬走</button>
          </div>
        ) : (
          <button className="btn ghost small muted" onClick={() => setConfirmLeave(true)}><Icon name="suitcase" /> 搬离小岛</button>
        )}
      </div>
    </Sheet>
  );
}
