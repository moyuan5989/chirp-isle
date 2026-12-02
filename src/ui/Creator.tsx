import { useEffect, useState } from "react";
import type { BondKind, Look, Personality, Emotion, BodyShape, EyeStyle, BrowStyle, HairStyle, Accessory } from "../../shared/types";
import { BODY_COLORS, HAIR_COLORS, FOODS, GIFTS, EMOTIONS, BONDS, personalityType } from "../../shared/content";
import { Avatar } from "../art/Avatar";
import { api, charById, type CState } from "../store";
import { cx, edgeOf } from "../lib";
import { blip, sfx } from "../voice";
import { Sheet } from "./Panels";
import { Icon, rich } from "../art/Icons";

export interface Draft {
  name: string; pronoun: "他" | "她" | "TA"; look: Look; personality: Personality; quirks: string[]; catchphrase: string;
  backstory: string; speechStyle: string; barks: string[]; romance: boolean; voice: { pitch: number; speed: number };
  favoriteFood?: string; worstFood?: string; lovedGift?: string;
}

const SHAPES: [BodyShape, string][] = [["round", "圆团"], ["bean", "豆豆"], ["pear", "梨形"], ["square", "方糕"], ["drop", "水滴"]];
const EYES: [EyeStyle, string][] = [["dot", "豆豆眼"], ["shiny", "闪亮"], ["sleepy", "困困"], ["smile", "眯眯"], ["wide", "大眼"]];
const BROWS: [BrowStyle, string][] = [["none", "无"], ["thin", "细"], ["thick", "粗"], ["worried", "八字"]];
const HAIRS: [HairStyle, string][] = [
  ["none", "光头"], ["tuft", "呆毛"], ["sprout", "小芽"], ["bowl", "锅盖"], ["spiky", "刺刺"], ["bun", "丸子"], ["pigtails", "双马尾"], ["long", "长发"],
  ["side", "偏分"], ["afro", "爆炸头"], ["beanie", "毛线帽"], ["cap", "棒球帽"], ["catears", "猫耳"], ["bow", "蝴蝶结"], ["crown", "王冠"], ["chef", "厨师帽"],
];
const ACCS: [Accessory, string][] = [
  ["none", "无"], ["glasses", "眼镜"], ["sunglasses", "墨镜"], ["monocle", "单片镜"], ["bandaid", "创可贴"], ["scarf", "围巾"],
  ["mustache", "胡子"], ["freckles", "雀斑"], ["headphones", "耳机"], ["flower", "小花"],
];
const EXAMPLES = [
  "我的室友，夜猫子程序员，嘴硬心软，只喝冰美式",
  "我家的橘猫，傲娇，只让我一个人摸",
  "退休的中学数学老师，说话慢，很爱操心",
  "隔壁开花店的姐姐，温柔但很有主见",
  "我妈，热爱广场舞和给所有人介绍对象",
  "大学最好的朋友，爱迟到，但从来不放人鸽子",
];
const SELF_EXAMPLES = [
  "程序员，夜猫子，爱喝咖啡，周末宅家打游戏",
  "刚毕业的学生，有点迷茫，喜欢拍照和散步",
  "在做小生意，话多，热心肠，喜欢张罗聚会",
  "安静的上班族，养了一只猫，爱做饭",
];

function blank(): Draft {
  const r = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  return {
    name: "", pronoun: "TA",
    look: { shape: r(SHAPES)[0], color: r(BODY_COLORS), eyes: r(EYES)[0], brows: "thin", hair: r(HAIRS)[0], hairColor: r(HAIR_COLORS), accessory: "none", blush: true, belly: Math.random() < 0.5 },
    personality: { energy: 4, social: 4, frank: 3, quirk: 4 },
    quirks: ["", "", ""], catchphrase: "", backstory: "", speechStyle: "", barks: [], romance: true, voice: { pitch: 0.5, speed: 0.5 },
  };
}

function Choice<T extends string>({ items, value, onPick, render }: { items: [T, string][]; value: T; onPick: (v: T) => void; render: (v: T) => Look }) {
  return (
    <div className="part-grid">
      {items.map(([k, label]) => (
        <button key={k} className={cx("part", value === k && "on")} onClick={() => { sfx.tap(); onPick(k); }}>
          <Avatar look={render(k)} size={52} idle={false} />
          {label}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, left, right, v, onChange, max = 7, step = 1 }: { label: string; left: string; right: string; v: number; onChange: (n: number) => void; max?: number; step?: number }) {
  return (
    <div>
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 2 }}>{label}</div>
      <div className="slider-row">
        <span>{left}</span>
        <input type="range" min={0} max={max} step={step} value={v} onChange={(e) => onChange(Number(e.target.value))} />
        <span>{right}</span>
      </div>
    </div>
  );
}

type RelPick = { kind: BondKind | "none"; note: string };

export function Creator({ is, editId, onClose, onCreated, self, draft, onSubmit, heading }: {
  is: CState; editId?: string; onClose: () => void; onCreated?: (id: string) => void; self?: boolean;
  /** draft mode (used before the island opens): start from this sheet and hand the result back instead of saving */
  draft?: Draft; onSubmit?: (d: Draft) => void; heading?: string;
}) {
  const editing = editId ? charById(is, editId) : undefined;
  const others = is.onboarded ? is.characters.filter((o) => o.id !== editId) : [];
  const [rels, setRels] = useState<Record<string, RelPick>>(() => Object.fromEntries(others.map((o) => {
    const e = editing ? edgeOf(is, editing.id, o.id) : undefined;
    const note = e?.bondText && e.bond && ["family", "oldfriend", "colleague"].includes(e.bond) ? (e.bondText.match(new RegExp(`^${o.name}是${editing!.name}的(.+)$`))?.[1] ?? "") : "";
    return [o.id, { kind: (e?.bond ?? "none") as RelPick["kind"], note }];
  })));
  const rels0 = useState(() => JSON.stringify(rels))[0];
  const [d, setD] = useState<Draft>(() => editing ? {
    name: editing.name, pronoun: editing.pronoun, look: { ...editing.look }, personality: { ...editing.personality }, quirks: [...editing.quirks, "", "", ""].slice(0, 3),
    catchphrase: editing.catchphrase, backstory: editing.backstory, speechStyle: editing.speechStyle, barks: editing.barks, romance: editing.romance, voice: { ...editing.voice },
  } : draft ? { ...draft, look: { ...draft.look }, personality: { ...draft.personality }, quirks: [...draft.quirks, "", "", ""].slice(0, 3) } : blank());
  const [tab, setTab] = useState(editing || draft ? "look" : "ai");
  const [desc, setDesc] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [emo, setEmo] = useState<Emotion>("happy");
  const [designed, setDesigned] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setEmo(EMOTIONS[Math.floor(Math.random() * EMOTIONS.length)]), 2200);
    return () => clearInterval(t);
  }, []);

  const L = (patch: Partial<Look>) => setD((x) => ({ ...x, look: { ...x.look, ...patch } }));
  const P = (patch: Partial<Personality>) => setD((x) => ({ ...x, personality: { ...x.personality, ...patch } }));
  const type = personalityType(d.personality);

  const design = async () => {
    setAiBusy(true);
    setErr("");
    try {
      const r = await api<any>("/api/character/design", { description: desc });
      const s = r.sheet;
      setD({
        name: s.name, pronoun: s.pronoun, look: s.look, personality: s.personality, quirks: [...s.quirks, "", "", ""].slice(0, 3), catchphrase: s.catchphrase,
        backstory: s.backstory, speechStyle: s.speechStyle, barks: s.barks, romance: s.romance, voice: s.voice,
        favoriteFood: s.favoriteFood, worstFood: s.worstFood, lovedGift: s.lovedGift,
      });
      setDesigned(true);
      sfx.good();
    } catch (e) {
      setErr((e as Error).message);
    }
    setAiBusy(false);
  };

  const save = async () => {
    setSaving(true);
    setErr("");
    try {
      const body = { ...d, quirks: d.quirks.filter((q) => q.trim()), barks: d.barks.length ? d.barks : [d.catchphrase].filter(Boolean) };
      if (!d.name.trim()) throw new Error("先给 TA 起个名字吧");
      if (onSubmit) {
        onSubmit(body);
        sfx.good();
        onClose();
        setSaving(false);
        return;
      }
      const before: Record<string, RelPick> = JSON.parse(rels0);
      // only send what the player actually touched, so untouched bonds keep their original wording
      const relations = Object.entries(rels)
        .filter(([id, r]) => JSON.stringify(r) !== JSON.stringify(before[id]) && (editing || r.kind !== "none"))
        .map(([to, r]) => ({ to, kind: r.kind, note: r.note }));
      Object.assign(body, { relations });
      if (editing) {
        await api(`/api/character/${editing.id}`, body, "PUT");
        onClose();
      } else {
        const r = await api<any>("/api/character", body);
        sfx.good();
        onCreated?.(r.id);
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setSaving(false);
  };

  const tabs: [string, string][] = [
    ...(editing || draft ? [] : [["ai", "✨ 一句话捏人"]] as [string, string][]),
    ["look", "🎨 外观"], ["mind", "🧠 性格"], ["story", "📜 设定"], ["voice", "🎵 声音"],
    ...(others.length ? [["rel", "🤝 关系"]] as [string, string][] : []),
  ];


  return (
    <Sheet title={heading ?? (editing ? `编辑 ${editing.name}` : self ? "捏一个你自己" : "新居民")} onClose={onClose}>
      <div className="center" style={{ flexDirection: "column", gap: 4, marginBottom: 8 }}>
        <div style={{ background: "radial-gradient(circle at 50% 45%, #fff, #ffe9c7)", border: "2.5px solid var(--ink)", borderRadius: 24, padding: "4px 20px" }}>
          <Avatar look={d.look} emotion={emo} size={130} />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="input name-input" maxLength={8} value={d.name} placeholder="起个名字" onChange={(e) => setD({ ...d, name: e.target.value })} />
          <span className="type-badge">{type.name}</span>
        </div>
        {editing && is.onboarded && d.name.trim() && d.name.trim() !== editing.name && (
          <div className="muted" style={{ fontSize: 12.5, textAlign: "center", marginTop: 4 }}>
            改名会记进回忆录，大家会记得 TA 以前叫{editing.name}。
          </div>
        )}
      </div>
      <div className="tabs">
        {tabs.map(([k, l]) => <button key={k} className={cx("btn small", tab === k && "on")} onClick={() => setTab(k)}>{rich(l)}</button>)}
      </div>

      {tab === "ai" && (
        <div>
          <div className="field">
            <label>{self ? "说说你自己：做什么的、什么性格、平时喜欢干嘛" : "用一句话描述 TA（朋友、家人、宠物、幻想角色都行）"}</label>
            <textarea className="textarea" value={desc} maxLength={300} onChange={(e) => setDesc(e.target.value)} placeholder={self ? "例如：在上海做设计，周末爱爬山，有点社恐但熟了话很多" : "例如：我的大学室友，永远在减肥，永远在吃宵夜"} />
          </div>
          <div className="example-chips" style={{ marginBottom: 12 }}>
            {(self ? SELF_EXAMPLES : EXAMPLES).map((x) => <button key={x} onClick={() => setDesc(x)}>{x}</button>)}
          </div>
          <button className="btn primary big block" disabled={aiBusy || !desc.trim()} onClick={design}>
            {aiBusy ? <span className="loading-dots">AI 正在捏人</span> : designed ? rich("🎲 重新生成") : rich("✨ AI 帮我捏")}
          </button>
          {designed && (
            <div className="card" style={{ padding: 12, marginTop: 12, fontSize: 14, lineHeight: 1.7 }}>
              <div><b>口头禅：</b>「{d.catchphrase}」</div>
              <div><b>小习惯：</b>{d.quirks.filter(Boolean).join(" / ")}</div>
              <div><b>背景：</b>{d.backstory}</div>
              <div className="muted" style={{ marginTop: 6 }}>满意的话直接点下面“入住小岛”；也可以去其他标签页微调。</div>
            </div>
          )}
        </div>
      )}

      {tab === "look" && (
        <div>
          <div className="section-title">身形</div>
          <Choice items={SHAPES} value={d.look.shape} onPick={(v) => L({ shape: v })} render={(v) => ({ ...d.look, shape: v })} />
          <div className="section-title">颜色</div>
          <div className="swatches">{BODY_COLORS.map((c) => <button key={c} className={cx("swatch", d.look.color === c && "on")} style={{ background: c }} onClick={() => L({ color: c })} />)}</div>
          <div className="section-title">眼睛</div>
          <Choice items={EYES} value={d.look.eyes} onPick={(v) => L({ eyes: v })} render={(v) => ({ ...d.look, eyes: v })} />
          <div className="section-title">眉毛</div>
          <Choice items={BROWS} value={d.look.brows} onPick={(v) => L({ brows: v })} render={(v) => ({ ...d.look, brows: v })} />
          <div className="section-title">发型 / 帽子</div>
          <Choice items={HAIRS} value={d.look.hair} onPick={(v) => L({ hair: v })} render={(v) => ({ ...d.look, hair: v })} />
          <div className="section-title">发色</div>
          <div className="swatches">{HAIR_COLORS.map((c) => <button key={c} className={cx("swatch", d.look.hairColor === c && "on")} style={{ background: c }} onClick={() => L({ hairColor: c })} />)}</div>
          <div className="section-title">配饰</div>
          <Choice items={ACCS} value={d.look.accessory} onPick={(v) => L({ accessory: v })} render={(v) => ({ ...d.look, accessory: v })} />
          <div className="row" style={{ marginTop: 12, gap: 16 }}>
            <label className="row"><input type="checkbox" checked={d.look.blush} onChange={(e) => L({ blush: e.target.checked })} /> 腮红</label>
            <label className="row"><input type="checkbox" checked={d.look.belly} onChange={(e) => L({ belly: e.target.checked })} /> 小肚皮</label>
          </div>
        </div>
      )}

      {tab === "mind" && (
        <div>
          <Slider label="活力" left="慢悠悠" right="停不下来" v={d.personality.energy} onChange={(v) => P({ energy: v })} />
          <Slider label="社交" left="害羞" right="自来熟" v={d.personality.social} onChange={(v) => P({ social: v })} />
          <Slider label="说话" left="温柔" right="直球" v={d.personality.frank} onChange={(v) => P({ frank: v })} />
          <Slider label="怪度" left="普通人" right="外星人" v={d.personality.quirk} onChange={(v) => P({ quirk: v })} />
          <div className="card" style={{ padding: 12, textAlign: "center" }}>
            <div className="type-badge" style={{ fontSize: 16 }}>{type.name}</div>
            <div className="muted" style={{ marginTop: 4 }}>{type.blurb}</div>
          </div>
          <label className="row" style={{ marginTop: 12 }}><input type="checkbox" checked={d.romance} onChange={(e) => setD({ ...d, romance: e.target.checked })} /> 参与恋爱剧情</label>
        </div>
      )}

      {tab === "story" && (
        <div>
          <div className="row" style={{ gap: 8 }}>
            <div className="field" style={{ width: 110 }}>
              <label>称呼</label>
              <select className="input" value={d.pronoun} onChange={(e) => setD({ ...d, pronoun: e.target.value as Draft["pronoun"] })}>
                <option>他</option><option>她</option><option>TA</option>
              </select>
            </div>
          </div>
          <div className="field"><label>口头禅</label><input className="input" maxLength={24} value={d.catchphrase} onChange={(e) => setD({ ...d, catchphrase: e.target.value })} placeholder="例如：问题不大！" /></div>
          <div className="field">
            <label>三个小习惯</label>
            {d.quirks.map((q, i) => (
              <input key={i} className="input" style={{ marginBottom: 6 }} maxLength={24} value={q} placeholder={["例如：紧张时会数鸽子", "例如：坚信猫能听懂方言", "例如：把所有东西都叫“小宝贝”"][i]}
                onChange={(e) => setD({ ...d, quirks: d.quirks.map((x, j) => (j === i ? e.target.value : x)) })} />
            ))}
          </div>
          <div className="field"><label>背景故事</label><textarea className="textarea" maxLength={300} value={d.backstory} onChange={(e) => setD({ ...d, backstory: e.target.value })} /></div>
          <div className="field"><label>说话方式</label><input className="input" maxLength={120} value={d.speechStyle} onChange={(e) => setD({ ...d, speechStyle: e.target.value })} placeholder="例如：句尾爱加“捏”，说话很慢" /></div>
          {!editing && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <div className="field grow"><label>最爱的食物（秘密）</label>
                <select className="input" value={d.favoriteFood ?? ""} onChange={(e) => setD({ ...d, favoriteFood: e.target.value || undefined })}>
                  <option value="">随机</option>{FOODS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div className="field grow"><label>最讨厌的食物（秘密）</label>
                <select className="input" value={d.worstFood ?? ""} onChange={(e) => setD({ ...d, worstFood: e.target.value || undefined })}>
                  <option value="">随机</option>{FOODS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div className="field grow"><label>最想要的礼物（秘密）</label>
                <select className="input" value={d.lovedGift ?? ""} onChange={(e) => setD({ ...d, lovedGift: e.target.value || undefined })}>
                  <option value="">随机</option>{GIFTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "rel" && (
        <div>
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>{d.name || "TA"} 和岛上的人本来就认识吗？设定好的关系会直接影响他们相处，编剧也会知道。</div>
          {others.map((o) => {
            const r = rels[o.id] ?? { kind: "none", note: "" };
            const withNote = ["family", "oldfriend", "colleague"].includes(r.kind);
            const set = (patch: Partial<RelPick>) => setRels((x) => ({ ...x, [o.id]: { ...r, ...patch } }));
            return (
              <div key={o.id} className="card rel-pick">
                <Avatar look={o.look} emotion="happy" size={44} idle={false} />
                <b style={{ minWidth: 48 }}>{o.name}</b>
                <select className="input" value={r.kind} onChange={(e) => set({ kind: e.target.value as RelPick["kind"] })}>
                  <option value="none">没有特别的关系</option>
                  {BONDS.map((b) => <option key={b.id} value={b.id}>{b.id === "crush" ? `${d.name || "TA"} 暗恋 ${o.name}` : b.label}</option>)}
                </select>
                {withNote && (
                  <input className="input" maxLength={10} value={r.note} onChange={(e) => set({ note: e.target.value })}
                    placeholder={`${o.name}是${d.name || "TA"}的…（${BONDS.find((b) => b.id === r.kind)!.hint.replace("比如：", "如 ")}）`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "voice" && (
        <div>
          <Slider label="音调" left="低沉" right="尖细" v={d.voice.pitch} max={1} step={0.05} onChange={(v) => setD({ ...d, voice: { ...d.voice, pitch: v } })} />
          <Slider label="语速" left="慢吞吞" right="机关枪" v={d.voice.speed} max={1} step={0.05} onChange={(v) => setD({ ...d, voice: { ...d.voice, speed: v } })} />
          <button className="btn sun" onClick={() => {
            const text = d.catchphrase || "你好呀，我是新来的！";
            [...text].forEach((ch, i) => setTimeout(() => blip(ch, d.voice.pitch), i * (26 + (1 - d.voice.speed) * 30) * 2));
          }}><Icon name="speaker" /> 试听</button>
        </div>
      )}

      {err && <div className="effect bad" style={{ marginTop: 12 }}>{err}</div>}
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn ghost" onClick={onClose}>取消</button>
        <button className="btn primary big grow" disabled={saving || !d.name.trim()} onClick={save}>{editing || draft ? "保存" : rich("🏠 入住小岛")}</button>
      </div>
      {!d.name.trim() && tab !== "ai" && <div className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 6 }}>别忘了在“设定”里起个名字</div>}
    </Sheet>
  );
}
