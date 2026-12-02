import { useEffect, useState } from "react";
import type { BondKind, LocationId, NewsIssue } from "../../shared/types";
import { BONDS, FOODS, GIFTS, LOCATIONS, STORYTELLERS, bondSentence, fmtTime, personalityType } from "../../shared/content";
import { PRESETS, type PresetChar } from "../../shared/presets";
import { Avatar } from "../art/Avatar";
import { api, charById, ui, useGame, type CState } from "../store";
import { cx, moodEmoji, moodEmotion, moodOf } from "../lib";
import { isMuted, setMuted, sfx } from "../voice";
import { Sheet } from "./Panels";
import { Creator, type Draft } from "./Creator";
import { Icon, iconOf, rich } from "../art/Icons";

/* ---------------- residents ---------------- */
export function Residents({ is }: { is: CState }) {
  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="display" style={{ fontSize: 24 }}><Icon name="residents" /> 居民</div>
        <span className="chip">{is.characters.length} / 16</span>
      </div>
      <div className="res-grid">
        {is.characters.map((c) => {
          const t = personalityType(c.personality);
          return (
            <div key={c.id} className="card res-card" onClick={() => { sfx.tap(); ui({ type: "openChar", id: c.id }); }}>
              <Avatar look={c.look} emotion={moodEmotion(c)} size={92} asleep={c.asleep} />
              <div className="nm">{c.name}</div>
              <span className="type-badge" style={{ fontSize: 11 }}>{t.name}</span>
              <div className="muted" style={{ fontSize: 12 }}>Lv.{c.level} · {rich(moodEmoji(moodOf(c)))}</div>
            </div>
          );
        })}
        {is.characters.length < 16 && (
          <div className="card res-card add" onClick={() => ui({ type: "openCreator" })}>
            <div style={{ fontSize: 40 }}>＋</div>
            添加新居民
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- actions ---------------- */
export function Actions({ is }: { is: CState }) {
  const A = (action: string) => () => { sfx.tap(); ui({ type: "openAction", action }); };
  const card = (icon: string, title: string, desc: string, cost: number | string, onClick: () => void, color = "") => (
    <button className={cx("card", color)} style={{ padding: 14, textAlign: "left", cursor: "pointer", display: "flex", gap: 12, alignItems: "center", width: "100%" }} onClick={onClick}>
      <span style={{ display: "flex" }}>{rich(icon, 44)}</span>
      <span className="grow">
        <b style={{ fontSize: 17 }}>{title}</b>
        <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{desc}</div>
      </span>
      {cost !== "" && <span className="chip">{typeof cost === "number" ? <><Icon name="bolt" />{cost}</> : rich(cost)}</span>}
    </button>
  );
  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 6 }}>
        <div className="display" style={{ fontSize: 24 }}><Icon name="sparkle" /> 岛主行动</div>
        <span className="chip"><Icon name="bolt" /> {is.energy}/{is.energyMax}（每天早上恢复）</span>
      </div>
      <p className="muted" style={{ marginTop: 0, fontSize: 14 }}>你不能直接控制居民，但可以轻轻推一把。</p>
      <div className="col" style={{ gap: 10, maxWidth: 640 }}>
        {card("💞", "撮合", "让两位居民来一次“偶遇”。陌生人会认识，恋人会约会。", 1, A("matchmake"))}
        {card("🤫", "悄悄话", "往某人脑袋里塞一个念头，看 TA 会做出什么事。", 1, A("whisper"))}
        {card("📢", "散播话题", "让全岛开始讨论一件事，会出现在闲聊和剧情里。", 1, A("topic"))}
        {card("🎬", "导演模式", "挑几个演员，写一句情境，看他们现场演一出。", 2, A("direct"))}
        {card("🏪", "叽喳小卖部", "买食物和礼物。", `💰${is.money}`, A("shop"))}
        {card("🌙", "跳到明天早上", "今天的事先告一段落，直接看明天的日报。", "", A("sleep"))}
        {card("⚙️", "设置", "故事节奏、时间速度、声音、重置小岛。", "", A("settings"))}
      </div>
    </div>
  );
}

function CharPick({ is, selected, onToggle, max }: { is: CState; selected: string[]; onToggle: (id: string) => void; max: number }) {
  const busy = new Set(is.scenes.filter((s) => s.status === "live" || (s.status !== "done" && s.source !== "director")).flatMap((s) => s.cast));
  return (
    <div className="res-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 8 }}>
      {is.characters.map((c) => {
        const on = selected.includes(c.id);
        const idx = selected.indexOf(c.id);
        const b = busy.has(c.id) && !on;
        return (
          <div key={c.id} className={cx("card res-card", on && "sel")} style={{ padding: 6, opacity: b ? 0.35 : !on && selected.length >= max ? 0.5 : 1, cursor: b ? "not-allowed" : "pointer" }} onClick={() => !b && onToggle(c.id)}>
            <Avatar look={c.look} emotion={on ? "happy" : "neutral"} size={56} idle={false} asleep={c.asleep} />
            <div style={{ fontWeight: 800, fontSize: 13 }}>{c.name}{on && max > 1 ? ` ${"①②③④"[idx]}` : ""}</div>
            {b && <div className="muted" style={{ fontSize: 11 }}><Icon name="clapper" /> 有戏要拍</div>}
          </div>
        );
      })}
    </div>
  );
}

export function ActionModal({ is, action, charId, onClose, onScene }: { is: CState; action: string; charId?: string; onClose: () => void; onScene: (id: string) => void }) {
  const busyIds = new Set(is.scenes.filter((s) => s.status === "live" || (s.status !== "done" && s.source !== "director")).flatMap((s) => s.cast));
  const [sel, setSel] = useState<string[]>(charId && !busyIds.has(charId) ? [charId] : []);
  const [text, setText] = useState("");
  const [loc, setLoc] = useState<string>("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const toggle = (max: number) => (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= max ? (max === 1 ? [id] : s) : [...s, id]));
  const run = async (path: string, body: object, msg: string) => {
    setBusy(true);
    setErr("");
    try {
      const r = await api<any>(path, body);
      sfx.good();
      setDone(msg);
      if (r.sceneId) setTimeout(() => onScene(r.sceneId), 0);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const footer = (label: string, ok: boolean, go: () => void) => (
    <>
      {err && <div className="effect bad" style={{ marginTop: 10 }}>{err}</div>}
      <button className="btn primary big block" style={{ marginTop: 14 }} disabled={!ok || busy} onClick={go}>{busy ? "…" : label}</button>
    </>
  );
  if (done) {
    return (
      <Sheet title="好嘞！" onClose={onClose} centered>
        <div style={{ textAlign: "center", fontSize: 17, fontWeight: 700, padding: "10px 0 16px" }}>{rich(done)}</div>
        <button className="btn primary block" onClick={onClose}>回到小岛等着看</button>
      </Sheet>
    );
  }
  switch (action) {
    case "matchmake":
      return (
        <Sheet title="💞 撮合" onClose={onClose}>
          <p className="muted" style={{ marginTop: 0 }}>选两位居民。剧本会根据他们现在的关系来写（花费 <Icon name="bolt" size="1em" />1）。</p>
          <CharPick is={is} selected={sel} onToggle={toggle(2)} max={2} />
          {footer("安排偶遇", sel.length === 2, () => run("/api/action/matchmake", { a: sel[0], b: sel[1] }, `${charById(is, sel[0])?.name} 和 ${charById(is, sel[1])?.name} 马上就要“偶遇”了。编剧正在赶稿，稍后地图上会出现❗`))}
        </Sheet>
      );
    case "whisper":
      return (
        <Sheet title="🤫 悄悄话" onClose={onClose}>
          <p className="muted" style={{ marginTop: 0 }}>选一位居民，往 TA 心里塞一个念头（花费 <Icon name="bolt" size="1em" />1）。提到别人的名字，TA 可能会去找那个人。</p>
          <CharPick is={is} selected={sel} onToggle={toggle(1)} max={1} />
          <div className="field" style={{ marginTop: 12 }}>
            <input className="input" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} placeholder="例如：其实你很会唱歌 / 去向小周借钱 / 海鸥在密谋什么" />
          </div>
          <div className="example-chips">
            {["你其实是个隐藏的天才厨师", "今天一定要说出心里话", "岛上有宝藏", "你的影子好像有自己的想法"].map((x) => <button key={x} onClick={() => setText(x)}>{x}</button>)}
          </div>
          {footer("悄悄说出口", sel.length === 1 && !!text.trim(), () => run("/api/action/whisper", { charId: sel[0], text }, `${charById(is, sel[0])?.name} 若有所思……好像要做点什么了。`))}
        </Sheet>
      );
    case "topic":
      return (
        <Sheet title="📢 散播话题" onClose={onClose}>
          <p className="muted" style={{ marginTop: 0 }}>居民会在闲聊和剧情里讨论它（花费 <Icon name="bolt" size="1em" />1，最多同时 6 个）。</p>
          <input className="input" maxLength={30} value={text} onChange={(e) => setText(e.target.value)} placeholder="例如：岛上要举办选美大赛 / 有人看到了UFO" />
          <div className="example-chips" style={{ marginTop: 8 }}>
            {["听说下周有台风", "小卖部老板其实是一只猫", "岛上要选岛花", "有人在半夜唱歌"].map((x) => <button key={x} onClick={() => setText(x)}>{x}</button>)}
          </div>
          {is.topics.length > 0 && <div className="muted" style={{ marginTop: 10, fontSize: 13 }}>当前话题：{is.topics.join(" · ")}</div>}
          {footer("散播出去", !!text.trim(), () => run("/api/action/topic", { text }, `“${text}”像风一样传遍了整座岛。`))}
        </Sheet>
      );
    case "direct":
      return (
        <Sheet title="🎬 导演模式" onClose={onClose}>
          <p className="muted" style={{ marginTop: 0 }}>选 1~4 位演员，写一句情境，编剧马上开写（花费 <Icon name="bolt" size="1em" />2）。</p>
          <CharPick is={is} selected={sel} onToggle={toggle(4)} max={4} />
          <div className="field" style={{ marginTop: 12 }}>
            <textarea className="textarea" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder="例如：两人同时发现了一张写着“明天中午，老地方”的纸条" />
          </div>
          <div className="example-chips" style={{ marginBottom: 10 }}>
            {["一起被困在了电梯里（岛上并没有电梯）", "联手给岛主准备惊喜派对", "参加真人秀《谁是岛上最懒的人》", "捡到一只会说话的螃蟹"].map((x) => <button key={x} onClick={() => setText(x)}>{x}</button>)}
          </div>
          <div className="field">
            <label>地点</label>
            <select className="input" value={loc} onChange={(e) => setLoc(e.target.value)}>
              <option value="">让编剧决定</option>
              {LOCATIONS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          {footer("开拍！", sel.length >= 1 && !!text.trim(), () => run("/api/action/direct", { cast: sel, prompt: text, location: loc as LocationId }, "编剧已经开始写了，大约半分钟后地图上会出现 ❗"))}
        </Sheet>
      );
    case "shop":
      return <Shop is={is} onClose={onClose} />;
    case "sleep":
      return (
        <Sheet title="🌙 跳到明天早上" onClose={onClose} centered>
          <p>今天还没发生的事会在“幕后”自动结算，你会错过它们的现场直播（但日报会报道）。</p>
          {footer("晚安，小岛", true, async () => {
            setBusy(true);
            try { await api("/api/sleep"); sfx.news(); onClose(); ui({ type: "tab", tab: "news" }); } catch (e) { setErr((e as Error).message); }
            setBusy(false);
          })}
        </Sheet>
      );
    case "settings":
      return <Settings is={is} onClose={onClose} />;
  }
  return null;
}

function Shop({ is, onClose }: { is: CState; onClose: () => void }) {
  const [tab, setTab] = useState<"food" | "gift">("food");
  const [err, setErr] = useState("");
  const [flash, setFlash] = useState<string | null>(null);
  const buy = async (id: string) => {
    setErr("");
    try {
      await api("/api/shop/buy", { itemId: id, qty: 1 });
      sfx.pop();
      setFlash(id);
      setTimeout(() => setFlash(null), 500);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const list = tab === "food" ? FOODS : GIFTS;
  return (
    <Sheet title="🏪 叽喳小卖部" onClose={onClose}>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className={cx("btn small", tab === "food" && "sun")} onClick={() => setTab("food")}><Icon name="onigiri" /> 食物</button>
        <button className={cx("btn small", tab === "gift" && "sun")} onClick={() => setTab("gift")}><Icon name="gift" /> 礼物</button>
        <span className="chip" style={{ marginLeft: "auto" }}><Icon name="coin" /> {is.money}</span>
      </div>
      {err && <div className="effect bad" style={{ marginBottom: 8 }}>{err}</div>}
      <div className="item-grid">
        {list.map((f) => (
          <button key={f.id} className={cx("item", is.money < f.price && "disabled")} style={flash === f.id ? { transform: "scale(1.08)", borderColor: "var(--mint)" } : undefined} onClick={() => buy(f.id)}>
            {(is.inventory[f.id] ?? 0) > 0 && <span className="ct">×{is.inventory[f.id]}</span>}
            <span className="em"><Icon name={iconOf(f.emoji) ?? "gift"} size={40} /></span>
            {f.name}
            <div className="muted" style={{ fontSize: 12 }}><Icon name="coin" size="1.1em" />{f.price}</div>
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>每天早上，居民们会凑一笔“岛民基金”给你。帮他们解决烦恼也会收到谢礼。</p>
    </Sheet>
  );
}

function Settings({ is, onClose }: { is: CState; onClose: () => void }) {
  const [muted, setM] = useState(isMuted());
  const [name, setName] = useState(is.name);
  const [confirm, setConfirm] = useState(false);
  const set = (body: object) => api("/api/settings", body);
  return (
    <Sheet title="⚙️ 设置" onClose={onClose}>
      <div className="field">
        <label>小岛名字</label>
        <div className="row"><input className="input grow" maxLength={10} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn" onClick={() => set({ name })}>改名</button></div>
      </div>
      <div className="section-title">故事节奏</div>
      <div className="st-cards">
        {(Object.keys(STORYTELLERS) as (keyof typeof STORYTELLERS)[]).map((k) => (
          <div key={k} className={cx("card st-card", is.storyteller === k && "on")} onClick={() => set({ storyteller: k })}>
            <div className="em"><Icon name={k === "cozy" ? "tea" : k === "daily" ? "suncloud" : "chili"} size={40} /></div>
            <b>{STORYTELLERS[k].name}</b>
            <div className="muted" style={{ fontSize: 12 }}>{STORYTELLERS[k].desc}</div>
          </div>
        ))}
      </div>
      <div className="section-title">时间流速</div>
      <div className="row">
        {[1, 2, 4].map((s) => <button key={s} className={cx("btn small", is.speed === s && "sun")} onClick={() => set({ speed: s })}>{s}× {s === 1 ? "（一天约 40 分钟）" : ""}</button>)}
      </div>
      <div className="section-title">其他</div>
      <div className="col">
        <button className="btn" onClick={() => { setMuted(!muted); setM(!muted); }}>{muted ? <><Icon name="mute" /> 声音已关闭</> : <><Icon name="speaker" /> 声音已开启</>}</button>
        <button className="btn" onClick={() => set({ hold: !is.paused })}>{is.paused ? <><Icon name="play" /> 恢复时间流动</> : <><Icon name="pause" /> 暂停小岛时间</>}</button>
        {confirm ? (
          <div className="row">
            <span className="grow">确定重置？所有居民和回忆都会消失。</span>
            <button className="btn small" onClick={() => setConfirm(false)}>算了</button>
            <button className="btn small primary" onClick={async () => { await api("/api/reset"); location.reload(); }}>重置</button>
          </div>
        ) : (
          <button className="btn ghost" onClick={() => setConfirm(true)}><Icon name="boom" /> 重置小岛</button>
        )}
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>每个浏览器都是一座独立的小岛。剧情都是现写的，每次都不一样，偶尔会很离谱。</p>
    </Sheet>
  );
}

/* ---------------- news ---------------- */
export function News({ is }: { is: CState }) {
  const issues = [...is.news].sort((a, b) => b.day - a.day);
  const [day, setDay] = useState<number | null>(null);
  const cur: NewsIssue | undefined = issues.find((n) => n.day === day) ?? issues.find((n) => n.status !== "failed") ?? issues[0];
  useEffect(() => {
    if (cur && cur.status === "ready" && !cur.read) api("/api/news/read", { day: cur.day }).catch(() => {});
  }, [cur?.day, cur?.status]);
  if (!cur) {
    return (
      <div className="page paper-bg">
        <div className="paper" style={{ textAlign: "center" }}>
          <div className="masthead"><h1>叽喳日报</h1></div>
          <p style={{ padding: 30 }}>第一期日报还在印刷中……<br />每天早上 6 点，小记者会把昨天发生的事写成头条。</p>
        </div>
      </div>
    );
  }
  return (
    <div className="page paper-bg">
      {issues.length > 1 && (
        <div className="row" style={{ maxWidth: 720, margin: "0 auto 10px", overflowX: "auto", paddingBottom: 4 }}>
          {issues.map((n) => (
            <button key={n.day} className={cx("btn small", n.day === cur.day && "sun")} onClick={() => setDay(n.day)}>{n.day === 0 ? "创刊号" : `第${n.day}天`}{!n.read && n.status === "ready" ? " •" : ""}</button>
          ))}
        </div>
      )}
      <div className="paper">
        <div className="masthead">
          <h1>叽喳日报</h1>
          <div className="dateline"><span>{is.name} · {cur.day === 0 ? "创刊号" : `第 ${cur.day} 天`}</span><span>售价：一颗贝壳</span><span><Icon name="sun" size="1.1em" /> {cur.weather || "晴"}</span></div>
        </div>
        {cur.status === "generating" ? (
          <p style={{ textAlign: "center", padding: 40 }} className="loading-dots">小记者正在奋笔疾书</p>
        ) : (
          <>
            <div className="headline">{rich(cur.headline)}</div>
            <div className="subhead">{cur.subhead}</div>
            <div className="stories">
              {cur.stories.map((s, i) => (
                <div key={i} className="story">
                  <h3>
                    {s.cast.slice(0, 2).map((id) => { const c = charById(is, id); return c ? <Avatar key={id} look={c.look} emotion="happy" size={30} idle={false} /> : null; })}
                    {s.title}
                  </h3>
                  <p>{s.body}</p>
                </div>
              ))}
            </div>
            <div className="news-boxes">
              <div className="news-box"><b><Icon name="suncloud" /> 天气</b>{cur.weather}</div>
              <div className="news-box"><b><Icon name="crystal" /> 今日运势</b>{cur.fortune}</div>
              <div className="news-box"><b><Icon name="mailbox" /> 分类广告</b>{cur.classified}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- chronicle ---------------- */
export function Chronicle({ is }: { is: CState }) {
  const byDay = new Map<number, typeof is.chronicle>();
  for (const e of [...is.chronicle].reverse()) {
    if (!byDay.has(e.day)) byDay.set(e.day, []);
    byDay.get(e.day)!.push(e);
  }
  const sceneOk = new Set(is.scenes.filter((s) => s.status === "done" && !s.extra?.offscreen).map((s) => s.id));
  return (
    <div className="page">
      <div className="display" style={{ fontSize: 24, marginBottom: 4 }}><Icon name="book" /> 小岛回忆录</div>
      <p className="muted" style={{ marginTop: 0, fontSize: 14 }}>带 <Icon name="clapper" /> 的条目可以点开重看。</p>
      {[...byDay.entries()].map(([day, list]) => (
        <div key={day} className="day-block">
          <div className="day-label">{day === 0 ? "开岛之前" : `第 ${day} 天`}</div>
          {list.map((e) => {
            const playable = e.sceneId && sceneOk.has(e.sceneId);
            return (
              <div key={e.id} className={cx("chron-item", playable && "scene", e.tone === "big" && "big", e.tone === "bad" && "bad")} onClick={() => playable && ui({ type: "openScene", id: e.sceneId! })}>
                <span className="t">{fmtTime(e.minute)}</span>
                <span className="row" style={{ gap: 2 }}>
                  {e.cast.slice(0, 3).map((id) => { const c = charById(is, id); return c ? <Avatar key={id} look={c.look} size={28} idle={false} /> : null; })}
                </span>
                <span className="grow" style={{ fontSize: 14.5, lineHeight: 1.5 }}>{playable && <><Icon name="clapper" /> </>}{rich(e.text)}</span>
              </div>
            );
          })}
        </div>
      ))}
      {byDay.size === 0 && <div className="muted">还什么都没发生。</div>}
    </div>
  );
}

/* ---------------- onboarding ---------------- */
type OnbRel = { a: string; b: string; kind: BondKind; note: string };
const presetDraft = (p: PresetChar): Draft => ({
  name: p.name, pronoun: p.pronoun, look: { ...p.look }, personality: { ...p.personality }, quirks: [...p.quirks], catchphrase: p.catchphrase,
  backstory: p.backstory, speechStyle: p.speechStyle, barks: [...p.barks], romance: p.romance, voice: { ...p.voice }, favoriteFood: p.favoriteFood, worstFood: p.worstFood,
});

export function Onboarding() {
  const st = useGame();
  const is = st?.island;
  const [step, setStep] = useState(1);
  const [name, setName] = useState("叽喳岛");
  const [tone, setTone] = useState<"cozy" | "daily" | "drama">("daily");
  const [picked, setPicked] = useState<string[]>(["atu", "tangtang", "oldk", "mili", "doudou"]);
  const [overrides, setOverrides] = useState<Record<string, Draft>>({});
  const [rels, setRels] = useState<OnbRel[]>([]);
  const [relForm, setRelForm] = useState<OnbRel | null>(null);
  const [creating, setCreating] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const mine = (is?.characters ?? []).filter((c) => !c.isPreset);
  const total = mine.length + picked.length;
  const presetView = (p: PresetChar) => ({ ...p, ...(overrides[p.key] ?? {}) });
  const people = [
    ...mine.map((c) => ({ id: c.id, name: c.name, look: c.look })),
    ...PRESETS.filter((p) => picked.includes(p.key)).map((p) => { const v = presetView(p); return { id: `preset:${p.key}`, name: v.name, look: v.look }; }),
  ];
  const nameOfP = (id: string) => people.find((x) => x.id === id)?.name ?? "?";
  const liveRels = rels.filter((r) => people.some((x) => x.id === r.a) && people.some((x) => x.id === r.b));
  const go = async () => {
    setBusy(true);
    try {
      sfx.open();
      await api("/api/onboard", { name, storyteller: tone, presets: picked, overrides, relations: liveRels });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const remove = async (id: string) => { sfx.tap(); try { await api(`/api/character/${id}`, {}, "DELETE"); } catch (e) { setErr((e as Error).message); } };
  const next = (n: number) => { sfx.tap(); setStep(n); window.scrollTo({ top: 0 }); };
  const addRel = () => {
    if (!relForm || relForm.a === relForm.b) return;
    sfx.good();
    setRels((x) => [...x.filter((r) => !((r.a === relForm.a && r.b === relForm.b) || (r.a === relForm.b && r.b === relForm.a))), relForm]);
    setRelForm(null);
  };
  const dots = (
    <div className="steps">
      {["小岛", "你自己", "邻居"].map((l, i) => <span key={l} className={cx("step", step === i + 1 && "on", step > i + 1 && "done")}>{i + 1} {l}</span>)}
    </div>
  );
  const editingPreset = editKey ? PRESETS.find((p) => p.key === editKey) : undefined;
  return (
    <div className="onboard">
      <div className="onboard-inner">
        <div className="logo">叽喳岛</div>
        <div className="tagline">小团子们会自己交朋友、闹别扭、谈恋爱。<br />你是岛主，负责看热闹，偶尔插一手。</div>
        {dots}

        {step === 1 && (
          <>
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <div className="field">
                <label>给小岛起个名字</label>
                <input className="input" maxLength={10} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <label style={{ fontWeight: 800, fontSize: 14 }}>岛上的日子想怎么过？</label>
              <div className="st-cards" style={{ marginTop: 6 }}>
                {(Object.keys(STORYTELLERS) as ("cozy" | "daily" | "drama")[]).map((k) => (
                  <div key={k} className={cx("card st-card", tone === k && "on")} onClick={() => { sfx.tap(); setTone(k); }}>
                    <div className="em"><Icon name={k === "cozy" ? "tea" : k === "daily" ? "suncloud" : "chili"} size={40} /></div>
                    <b>{STORYTELLERS[k].name}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{STORYTELLERS[k].desc}</div>
                  </div>
                ))}
              </div>
            </div>
            <button className="btn primary big block" disabled={!name.trim()} onClick={() => next(2)}>下一步</button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <b style={{ fontSize: 17 }}>先把你自己捏上岛吧</b>
              <div className="muted" style={{ fontSize: 13.5, margin: "4px 0 12px", lineHeight: 1.6 }}>
                你会作为一位居民住在岛上，和大家一起交朋友、被八卦。也可以捏你的朋友、家人或者家里的猫。
              </div>
              {mine.length > 0 && (
                <div className="res-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10, marginBottom: 12 }}>
                  {mine.map((c) => (
                    <div key={c.id} className="card res-card sel" style={{ position: "relative" }}>
                      <button className="btn small" style={{ position: "absolute", top: 6, right: 6, padding: "0 8px" }} onClick={() => { remove(c.id); setRels((x) => x.filter((r) => r.a !== c.id && r.b !== c.id)); }} title="不要了">✕</button>
                      <Avatar look={c.look} emotion="happy" size={76} />
                      <div className="nm">{c.name}</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>「{c.catchphrase}」</div>
                    </div>
                  ))}
                </div>
              )}
              <button className={cx("btn big block", mine.length ? "" : "sun")} onClick={() => { sfx.open(); setCreating(true); }}>
                {mine.length ? "＋ 再捏一位" : rich("✨ 开始捏人")}
              </button>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 8, textAlign: "center" }}>可以一句话描述让 AI 来捏，也可以自己调外观、性格和声音。</div>
            </div>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn" onClick={() => next(1)}>上一步</button>
              <button className="btn primary big grow" onClick={() => next(3)}>{mine.length ? "下一步" : "先跳过"}</button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <div className="row" style={{ marginBottom: 2 }}>
                <b className="grow">再请几位邻居？</b>
                <span className="chip">岛上共 {total} 位</span>
              </div>
              <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>点卡片选中或取消。觉得哪位不合适，点「改一改」换外观、性格和设定。</div>
              <div className="res-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
                {PRESETS.map((p0) => {
                  const p = presetView(p0);
                  const on = picked.includes(p0.key);
                  return (
                    <div key={p0.key} className={cx("card res-card", on && "sel")} style={{ opacity: on ? 1 : 0.55 }} onClick={() => {
                      sfx.tap();
                      if (on) { setPicked(picked.filter((x) => x !== p0.key)); setRels((x) => x.filter((r) => r.a !== `preset:${p0.key}` && r.b !== `preset:${p0.key}`)); }
                      else setPicked([...picked, p0.key]);
                    }}>
                      <Avatar look={p.look} emotion={on ? "happy" : "sleepy"} size={84} />
                      <div className="nm">{p.name}{overrides[p0.key] && <span className="muted" style={{ fontSize: 11 }}> · 已修改</span>}</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>「{p.catchphrase}」</div>
                      <div className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>{p.quirks[0]}</div>
                      <button className="btn small" style={{ marginTop: 6 }} onClick={(e) => { e.stopPropagation(); sfx.open(); setEditKey(p0.key); }}><Icon name="pencil" size="1.1em" /> 改一改</button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <b>有谁本来就认识吗？</b>
              <div className="muted" style={{ fontSize: 13, margin: "2px 0 10px" }}>可以不填。比如“糖糖是你的妹妹”“阿土和老K是老朋友”，开岛第一天他们就会按这层关系相处。</div>
              {liveRels.map((r, i) => (
                <div key={i} className="bond-row">
                  <Icon name={r.kind === "family" ? "house" : r.kind === "crush" ? "heart" : r.kind === "dating" || r.kind === "married" ? "hearts" : r.kind === "rival" ? "anger" : "friend"} />
                  <span className="grow">{bondSentence(nameOfP(r.a), nameOfP(r.b), r.kind, r.note)}</span>
                  <button className="btn small" onClick={() => setRels((x) => x.filter((y) => y !== r))}>✕</button>
                </div>
              ))}
              {relForm ? (
                <div className="rel-form">
                  <select className="input" value={relForm.a} onChange={(e) => setRelForm({ ...relForm, a: e.target.value })}>
                    {people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <select className="input" value={relForm.kind} onChange={(e) => setRelForm({ ...relForm, kind: e.target.value as BondKind })}>
                    {BONDS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                  </select>
                  <select className="input" value={relForm.b} onChange={(e) => setRelForm({ ...relForm, b: e.target.value })}>
                    {people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  {["family", "oldfriend", "colleague"].includes(relForm.kind) && (
                    <input className="input" maxLength={10} value={relForm.note} onChange={(e) => setRelForm({ ...relForm, note: e.target.value })}
                      placeholder={`${nameOfP(relForm.b)}是${nameOfP(relForm.a)}的…（可不填，${BONDS.find((b) => b.id === relForm.kind)!.hint}）`} />
                  )}
                  <div className="muted" style={{ fontSize: 13, width: "100%" }}>{relForm.a === relForm.b ? "要选两个不同的人" : bondSentence(nameOfP(relForm.a), nameOfP(relForm.b), relForm.kind, relForm.note)}</div>
                  <div className="row" style={{ gap: 8, width: "100%" }}>
                    <button className="btn" onClick={() => setRelForm(null)}>取消</button>
                    <button className="btn mint grow" disabled={relForm.a === relForm.b} onClick={addRel}>添加</button>
                  </div>
                </div>
              ) : (
                <button className="btn block" disabled={people.length < 2} onClick={() => { sfx.tap(); setRelForm({ a: people[0]?.id ?? "", b: people[1]?.id ?? "", kind: "family", note: "" }); }}>＋ 添加一条关系</button>
              )}
            </div>

            {err && <div className="effect bad" style={{ marginBottom: 10 }}>{err}</div>}
            <div className="row" style={{ gap: 10 }}>
              <button className="btn" onClick={() => next(2)}>上一步</button>
              <button className="btn primary big grow" disabled={busy || total < 2} onClick={go}>{busy ? "正在开岛…" : total < 2 ? "岛上至少要有 2 位居民" : rich("🏝️ 开岛！")}</button>
            </div>
            <p className="muted" style={{ textAlign: "center", fontSize: 13, marginTop: 14, color: "#2b4a5a" }}>
              地图上冒出 <Icon name="alert" size="1.1em" />，就是有事发生了，点进去看，关键时刻由你拿主意。<br />
              谁头上冒气泡，就是有事想找你。每天早上还会送来一份《叽喳日报》。
            </p>
          </>
        )}
      </div>
      {creating && is && (
        <Creator is={is} self={mine.length === 0} onClose={() => setCreating(false)} onCreated={() => setCreating(false)} />
      )}
      {editingPreset && is && (
        <Creator is={is} heading={`改一改 ${presetView(editingPreset).name}`} draft={overrides[editingPreset.key] ?? presetDraft(editingPreset)}
          onClose={() => setEditKey(null)}
          onSubmit={(d) => { setOverrides((o) => ({ ...o, [editingPreset.key]: d })); if (!picked.includes(editingPreset.key)) setPicked((x) => [...x, editingPreset.key]); }} />
      )}
    </div>
  );
}
