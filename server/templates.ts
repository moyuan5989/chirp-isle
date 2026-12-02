// Event templates: the engine decides cast, options, outcomes and effects.
// The LLM only performs the scene (writes lines) for the endings we ask for.
import type { Island, LocationId, Scene, SceneScript, EffectNote, Line, Character } from "../shared/types";
import { LOC, ITEMS, GIFTS, FOODS } from "../shared/content";
import { isKin,
  getChar, nameOf, edge, opinion, addMod, setStage, stageOf, partnerOf, crushOf, remember,
  addXp, activeNegative, chron,
} from "./engine";
import { pick, rand, shuffle, clamp } from "./util";

export interface Opt { key: string; label: string }
export interface Outcome { key: string; desc: string; w: number }
export interface Candidate { cast: string[]; w: number; extra?: Record<string, string> }

export interface TemplateDef {
  id: string;
  family: string;
  label: string;
  negative?: boolean;
  romance?: boolean;
  important?: boolean;
  candidates: (is: Island) => Candidate[];
  location: (is: Island, cast: string[], extra: Record<string, string>) => LocationId;
  teaser: (is: Island, cast: string[], extra: Record<string, string>) => string;
  options?: (is: Island, cast: string[], extra: Record<string, string>) => { prompt: string; opts: Opt[] } | null;
  outcomes: (is: Island, cast: string[], extra: Record<string, string>, option?: string) => Outcome[];
  ledgerPairs: (cast: string[]) => [number, number][];
  instruct: (is: Island, cast: string[], extra: Record<string, string>) => string;
  apply: (is: Island, sc: Scene, outcome: string, option?: string) => EffectNote[];
}

// ---------- helpers ----------
const N = (is: Island, id: string) => nameOf(is, id);
const awake = (is: Island) => is.characters.filter((c) => !c.asleep);
const pairs = (is: Island, filter: (a: Character, b: Character) => boolean) => {
  const out: [Character, Character][] = [];
  const cs = awake(is);
  for (const a of cs) for (const b of cs) if (a.id !== b.id && filter(a, b)) out.push([a, b]);
  return out;
};
const upairs = (is: Island, filter: (a: Character, b: Character) => boolean) =>
  pairs(is, (a, b) => a.id < b.id && filter(a, b));

function labelFor(sc: Scene, from: string, to: string, fallback: string) {
  const end = sc.script?.endings.find((e) => e.key === sc.endingKey);
  const l = end?.ledger.find((x) => x.from === from && x.to === to) ?? end?.ledger.find((x) => x.from === to && x.to === from);
  const t = l?.label?.trim();
  return t && t.length <= 24 ? t : fallback;
}
function fx(is: Island, sc: Scene, a: string, b: string, def: string, v: number, days: number, both = true): EffectNote[] {
  const notes: EffectNote[] = [];
  const l1 = labelFor(sc, a, b, def);
  addMod(is, a, b, l1, v, days, sc.id);
  notes.push({ text: `${N(is, a)} → ${N(is, b)}：${l1} ${v > 0 ? "+" : ""}${v}`, tone: v >= 15 ? "big" : v > 0 ? "good" : v < 0 ? "bad" : "neutral" });
  if (both) {
    const l2 = labelFor(sc, b, a, def);
    addMod(is, b, a, l2, v, days, sc.id);
    notes.push({ text: `${N(is, b)} → ${N(is, a)}：${l2} ${v > 0 ? "+" : ""}${v}`, tone: v >= 15 ? "big" : v > 0 ? "good" : v < 0 ? "bad" : "neutral" });
  }
  return notes;
}
function stageNote(is: Island, a: string, b: string, text: string): EffectNote {
  return { text: `${N(is, a)} 和 ${N(is, b)} ${text}`, tone: "big" };
}
const funLoc = (): LocationId => pick(["plaza", "beach", "cafe", "forest", "pier", "hill"] as LocationId[]);
const placeOf = (is: Island, id: string): LocationId => {
  const c = getChar(is, id);
  if (!c || c.location === "homes" || c.asleep) return funLoc();
  return c.location;
};
function fun(is: Island, ids: string[], v: number) {
  for (const id of ids) {
    const c = getChar(is, id);
    if (c) c.needs.fun = clamp(c.needs.fun + v, 0, 100);
  }
}
function mood(is: Island, id: string, stressDelta: number) {
  const c = getChar(is, id);
  if (c) c.stress = clamp(c.stress + stressDelta, 0, 100);
}
function xp(is: Island, ids: string[], n: number) {
  for (const id of ids) addXp(is, id, n);
}

// ---------- seeds ----------
export const ABSURD = [
  "海滩上冲来一个瓶子，里面的纸条写着“不要打开这个瓶子”",
  "喷泉今天喷出来的是温热的豆浆",
  "一只海鸥叼走了{A}的帽子，并且在屋顶上戴着它不肯还",
  "{A}在树林里捡到一本写着自己名字的日记，但字迹不是自己的",
  "{A}宣布要挑战“一口气说出岛上所有人的生日”的世界纪录",
  "岛上突然停电，只有{A}家的灯还亮着，而且一闪一闪像在打摩斯密码",
  "一颗椰子从天而降，正好砸中{A}，{A}声称自己因此获得了预知能力",
  "{A}发现自己的影子比平时晚了半秒才跟上",
  "码头上出现了一封寄给“岛上最帅的人”的信，所有人都觉得是寄给自己的",
  "{A}种的向日葵一夜之间长到了两层楼高，而且总是朝着{B}的方向",
  "小卖部的神秘老板留了张纸条：“今天全场商品都会说话，请勿惊慌”",
  "{A}的锅烧糊了，冒出来的烟形状特别像{B}的脸",
  "一只寄居蟹搬进了{A}的拖鞋，并且拒绝搬走",
  "{A}在望远镜里看到月亮上有人在挥手，于是决定回信",
  "{A}和{B}同时打了一个喷嚏，然后发现彼此的口头禅互换了",
  "一阵风把全岛的晾衣绳吹成了一根，大家的袜子混在一起",
];
export const FIGHT_CAUSES = [
  "最后一块蛋糕到底是谁的",
  "{B}借了{A}的东西一直没还",
  "{B}不小心碰倒了{A}的盆栽",
  "谁先跟谁打的招呼",
  "西瓜到底该不该放盐",
  "{A}觉得{B}说话太冲",
  "{A}觉得{B}昨天故意没理自己",
  "{B}当着大家的面开了{A}的玩笑",
  "{A}借了{B}的拖鞋一直没还",
  "饺子应该蘸醋还是蘸酱油",
  "{A}约{B}出来，{B}迟到了很久",
  "{B}说{A}做的饭太咸",
];
export const TALENTS = [
  "单人乐队（用锅碗瓢盆）", "一边倒立一边背诗", "现场即兴说唱", "表演一个“很厉害”的魔术",
  "模仿岛上每一个人", "用口哨吹出海浪声", "一分钟搭出沙雕城堡", "朗诵自己写的情诗（写给大海）",
];
export const CONTESTS = [
  "吃辣大赛", "沙雕比赛", "谁能先让海鸥听话", "瞪眼不眨比赛", "钓鱼比赛（谁也没钓到）", "跳绳比赛", "谁先在望远镜里找到流星",
];
export const GROUPS = [
  "海边野餐", "广场卡拉OK之夜", "树林里讲鬼故事", "一起给喷泉洗澡", "观星派对", "咖啡馆读书会（只有一个人带了书）", "岛民运动会",
];
export const DREAMS = [
  "全岛的人都变成了会飞的饺子", "自己当上了海鸥王国的国王", "考试考的全是关于{B}的题目",
  "{B}变成了一只巨大的猫，坐在喷泉上", "月亮掉进了咖啡里", "所有人只能用唱歌说话", "自己在追一个会逃跑的蛋糕",
];

const ROMANCE_OK = (a: Character, b: Character) => a.romance && b.romance;

// ---------- endings writer helpers ----------
function base(
  t: Partial<TemplateDef> & Pick<TemplateDef, "id" | "family" | "label" | "candidates" | "teaser" | "outcomes" | "instruct" | "apply">,
): TemplateDef {
  return {
    location: (is, cast) => placeOf(is, cast[0]),
    ledgerPairs: (cast) => (cast.length >= 2 ? [[0, 1], [1, 0]] : []),
    ...t,
  } as TemplateDef;
}

export const TEMPLATES: TemplateDef[] = [
  base({
    id: "meet", family: "meet", label: "初次见面",
    candidates: (is) => upairs(is, (a, b) => stageOf(is, a.id, b.id) === "stranger").map(([a, b]) => ({ cast: [a.id, b.id], w: 3 })),
    teaser: (is, c) => `${N(is, c[0])} 和 ${N(is, c[1])} 好像要第一次说上话了……`,
    options: (is, c) => ({
      prompt: `${N(is, c[0])} 和 ${N(is, c[1])} 面面相觑，空气有点安静。要帮一把吗？`,
      opts: [{ key: "icebreak", label: "悄悄递给他们一个话题" }, { key: "watch", label: "让他们自己来" }],
    }),
    outcomes: (is, c, _x, opt) => {
      const o = (opinion(is, c[0], c[1]) + opinion(is, c[1], c[0])) / 2;
      return [
        { key: "click", desc: opt === "icebreak" ? `岛主递来的话题让两人打开了话匣子，发现一个共同点` : `两人意外地聊得来，发现一个共同点`, w: Math.max(0.3, 1.2 + o / 20) * (opt === "icebreak" ? 1.7 : 1) },
        { key: "awkward", desc: opt === "icebreak" ? `岛主递来的话题没接上，两人更尴尬了` : `有点尴尬的初次见面：冷场、接不上话，最后客客气气地道别`, w: Math.max(0.3, 1 - o / 40) },
      ];
    },
    instruct: (is, c) => `${N(is, c[0])}（${c[0]}）和${N(is, c[1])}（${c[1]}）以前从没好好说过话，今天第一次正式见面。让他们的个性碰撞出火花。setup 写到两人打完招呼、第一次冷场为止；如果岛主递了话题，话题要具体、和其中一人的怪癖有关（用旁白交代）。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      setStage(is, a, b, "acquaintance");
      xp(is, sc.cast, 10);
      if (out === "click") return [...fx(is, sc, a, b, "第一次见面就很投缘", 14, 12), stageNote(is, a, b, "认识了")];
      return [...fx(is, sc, a, b, "第一次见面有点尴尬", 2, 6), stageNote(is, a, b, "认识了（虽然很尴尬）")];
    },
  }),
  base({
    id: "hangout", family: "chat", label: "一起玩",
    candidates: (is) => upairs(is, (a, b) => ["acquaintance", "friend", "bestie"].includes(stageOf(is, a.id, b.id)) && !activeNegative(is, a.id, b.id))
      .map(([a, b]) => ({ cast: [a.id, b.id], w: 1.6, extra: { topic: is.topics.length && rand() < 0.6 ? pick(is.topics) : "" } })),
    teaser: (is, c) => `${N(is, c[0])} 拉着 ${N(is, c[1])} 去${LOC[placeOf(is, c[0])].name}玩了`,
    location: () => funLoc(),
    outcomes: () => [
      { key: "fun", desc: "玩得很开心，中间有个小插曲", w: 2 },
      { key: "mishap", desc: "出了点小状况，但两人都没在意，反而笑了", w: 1 },
    ],
    instruct: (is, c, x) => `${N(is, c[0])}和${N(is, c[1])}一起消磨时间、闲聊。${x.topic ? `聊天里要自然地提到岛上最近流行的话题：“${x.topic}”，并让他们对此有各自奇怪的看法。` : "聊一个很具体、很日常但被他们聊得很怪的话题。"}`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      fun(is, sc.cast, 25);
      xp(is, sc.cast, 12);
      const notes = fx(is, sc, a, b, out === "fun" ? "一起度过了快乐的下午" : "一起出了个大糗", out === "fun" ? 9 : 7, 10);
      if (stageOf(is, a, b) === "acquaintance" && opinion(is, a, b) >= 22 && opinion(is, b, a) >= 22) {
        setStage(is, a, b, "friend");
        notes.push(stageNote(is, a, b, "成为了朋友！"));
        chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 成为了朋友`, [a, b], "good");
      } else if (stageOf(is, a, b) === "friend" && opinion(is, a, b) >= 55 && opinion(is, b, a) >= 55) {
        setStage(is, a, b, "bestie");
        notes.push(stageNote(is, a, b, "成为了挚友！"));
        chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 成为了挚友`, [a, b], "big");
      }
      return notes;
    },
  }),
  base({
    id: "gift", family: "gift", label: "送礼物",
    candidates: (is) => pairs(is, (a, b) => opinion(is, a.id, b.id) >= 22 && stageOf(is, a.id, b.id) !== "stranger")
      .map(([a, b]) => ({ cast: [a.id, b.id], w: 1, extra: { item: pick(GIFTS).id } })),
    teaser: (is, c) => `${N(is, c[0])} 好像准备了一份礼物要送给 ${N(is, c[1])}`,
    outcomes: (is, c, x) => {
      const p = getChar(is, c[1])?.giftPrefs[x.item] ?? 0;
      const key = p >= 2 ? "love" : p <= -2 ? "hate" : p >= 0 ? "ok" : "meh";
      const desc: Record<string, string> = { love: "收礼的人特别喜欢，开心得藏不住", ok: "收礼的人挺开心", meh: "收礼的人客气地说喜欢，但看得出来一般", hate: "收礼的人不太喜欢这个礼物，场面有点尴尬" };
      return [{ key, desc: desc[key], w: 1 }];
    },
    instruct: (is, c, x) => `${N(is, c[0])}要送给${N(is, c[1])}一份礼物：${ITEMS[x.item]?.emoji}${ITEMS[x.item]?.name}。写出送礼人的小心思（为什么选这个）和收礼人的真实反应。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      xp(is, sc.cast, 10);
      const v = { love: 16, ok: 8, meh: 2, hate: -4 }[out] ?? 5;
      const notes = fx(is, sc, b, a, out === "hate" ? "收到了一个莫名其妙的礼物" : `收到了${ITEMS[sc.extra?.item ?? ""]?.name ?? "礼物"}`, v, 14, false);
      notes.push(...fx(is, sc, a, b, "送出了礼物", 4, 8, false));
      return notes;
    },
  }),
  base({
    id: "crush", family: "crush", label: "心动", romance: true, important: true,
    candidates: (is) => pairs(is, (a, b) =>
      ROMANCE_OK(a, b) && !isKin(is, a.id, b.id) && !partnerOf(is, a.id) && !crushOf(is, a.id) &&
      ["friend", "bestie"].includes(stageOf(is, a.id, b.id)) && opinion(is, a.id, b.id) >= 38,
    ).map(([a, b]) => ({ cast: [a.id, b.id], w: 2.5 })),
    teaser: (is, c) => `${N(is, c[0])} 今天看 ${N(is, c[1])} 的眼神有点不一样……`,
    options: (is, c) => ({
      prompt: `${N(is, c[0])} 偷偷问你：我是不是……喜欢上${N(is, c[1])}了？我该怎么办？`,
      opts: [{ key: "encourage", label: "喜欢就去说！" }, { key: "wait", label: "先别急，再观察观察" }],
    }),
    outcomes: () => [{ key: "ok", desc: "", w: 1 }],
    ledgerPairs: () => [[0, 1]],
    instruct: (is, c) => `${N(is, c[0])}发现自己对${N(is, c[1])}心动了。先写一段${N(is, c[0])}和${N(is, c[1])}的日常互动，${N(is, c[1])}完全没察觉，${N(is, c[0])}却手足无措（可以有旁白吐槽）。然后${N(is, c[0])}偷偷来找岛主（玩家）商量。endings 里写的是听了岛主建议后，${N(is, c[0])}的反应（${N(is, c[1])}不在场）。`,
    apply: (is, sc, _out, opt) => {
      const [a, b] = sc.cast;
      edge(is, a, b).crush = true;
      remember(is, a, `我发现自己喜欢上了${N(is, b)}`);
      chron(is, "event", `${N(is, a)} 对 ${N(is, b)} 心动了`, [a, b], "big", sc.id);
      const notes: EffectNote[] = [{ text: `💗 ${N(is, a)} 暗恋 ${N(is, b)}（只有你知道）`, tone: "big" }];
      notes.push(...fx(is, sc, a, b, "心动了", 10, 20, false));
      if (opt === "encourage") {
        sc.extra = { ...(sc.extra ?? {}), encouraged: "1" };
        notes.push({ text: `${N(is, a)} 决定找机会告白！`, tone: "big" });
      } else {
        mood(is, a, 6);
        notes.push({ text: `${N(is, a)} 决定再等等……`, tone: "neutral" });
      }
      return notes;
    },
  }),
  base({
    id: "confession", family: "confession", label: "告白", romance: true, important: true,
    candidates: (is) => {
      const out: Candidate[] = [];
      for (const a of awake(is)) {
        const b = crushOf(is, a.id);
        if (!b || partnerOf(is, a.id) || partnerOf(is, b)) continue;
        const crushScene = [...is.scenes].reverse().find((s) => s.template === "crush" && s.cast[0] === a.id && s.status === "done");
        const encouraged = crushScene?.chosen === "encourage";
        const daysSince = crushScene ? is.day - crushScene.day : 3;
        if (!encouraged && daysSince < 2) continue;
        const rival = is.characters.find((c) => c.id !== a.id && c.id !== b && edge(is, c.id, b).crush);
        out.push({ cast: rival ? [a.id, b, rival.id] : [a.id, b], w: encouraged ? 8 : 3 });
      }
      return out;
    },
    teaser: (is, c) => `📣 ${N(is, c[0])} 约了 ${N(is, c[1])} 单独见面……大事要发生了！`,
    location: () => pick(["hill", "beach", "forest", "pier"] as LocationId[]),
    outcomes: (is, c) => {
      const o = opinion(is, c[1], c[0]);
      const p = clamp(0.25 + (o - 30) / 80, 0.08, 0.9);
      const out: Outcome[] = [
        { key: "yes", desc: `${N(is, c[1])}答应了！`, w: p },
        { key: "no", desc: `${N(is, c[1])}拒绝了（温柔但有点心酸）`, w: 1 - p },
      ];
      if (c[2]) out.push({ key: "interrupt", desc: `情敌${N(is, c[2])}突然冲出来也要告白，场面失控，最后谁也没在一起`, w: 0.35 });
      return out;
    },
    ledgerPairs: (c) => (c.length > 2 ? [[0, 1], [1, 0], [0, 2], [2, 0]] : [[0, 1], [1, 0]]),
    instruct: (is, c) => `${N(is, c[0])}要向${N(is, c[1])}告白。告白方式要符合${N(is, c[0])}的性格（比如笨拙、紧张、直接或绕弯子），真诚最重要。${c[2] ? `${N(is, c[2])}也暗恋着${N(is, c[1])}，此刻躲在附近偷看。` : ""}setup 写到告白的话说出口为止，悬念停在${N(is, c[1])}开口回答之前。`,
    apply: (is, sc, out) => {
      const [a, b, r] = sc.cast;
      edge(is, a, b).crush = false;
      xp(is, [a, b], 25);
      if (out === "yes") {
        setStage(is, a, b, "dating");
        edge(is, b, a).crush = false;
        remember(is, a, `${N(is, b)}答应了我的告白！`);
        remember(is, b, `${N(is, a)}向我告白了，我答应了`);
        chron(is, "event", `💕 ${N(is, a)} 和 ${N(is, b)} 在一起了！`, [a, b], "big", sc.id);
        return [...fx(is, sc, a, b, "告白成功", 22, 30), stageNote(is, a, b, "成为了恋人！💕")];
      }
      if (out === "interrupt" && r) {
        edge(is, r, b).crush = false;
        mood(is, a, 15);
        chron(is, "event", `${N(is, a)} 的告白被 ${N(is, r)} 搅局了`, [a, b, r], "bad", sc.id);
        const notes = fx(is, sc, a, r, "告白被搅局", -18, 20);
        setStage(is, a, r, "rival");
        notes.push(stageNote(is, a, r, "成了冤家"));
        return notes;
      }
      mood(is, a, 25);
      remember(is, a, `我向${N(is, b)}告白，被拒绝了`);
      chron(is, "event", `💔 ${N(is, a)} 向 ${N(is, b)} 告白被拒`, [a, b], "bad", sc.id);
      return [...fx(is, sc, a, b, "告白被拒", -12, 21, false), ...fx(is, sc, b, a, "拒绝了TA，有点愧疚", 3, 10, false)];
    },
  }),
  base({
    id: "date", family: "date", label: "约会", romance: true,
    candidates: (is) => upairs(is, (a, b) => ["dating", "married"].includes(stageOf(is, a.id, b.id))).map(([a, b]) => ({ cast: [a.id, b.id], w: 1.8 })),
    teaser: (is, c) => `${N(is, c[0])} 和 ${N(is, c[1])} 在约会！`,
    location: () => pick(["cafe", "beach", "hill", "forest", "pier"] as LocationId[]),
    outcomes: () => [
      { key: "sweet", desc: "甜甜的约会，有一个让人记住的小细节", w: 2 },
      { key: "mess", desc: "约会一路出状况，但最后反而更喜欢对方", w: 1 },
    ],
    instruct: (is, c) => `${N(is, c[0])}和${N(is, c[1])}是一对恋人，正在约会。写得甜，但要用他们各自的怪癖制造笑点，不要肉麻。`,
    apply: (is, sc, out) => {
      fun(is, sc.cast, 30);
      xp(is, sc.cast, 12);
      return fx(is, sc, sc.cast[0], sc.cast[1], out === "sweet" ? "甜甜的约会" : "一路出状况的约会", out === "sweet" ? 10 : 7, 14);
    },
  }),
  base({
    id: "fight", family: "fight", label: "吵架", negative: true,
    candidates: (is) => upairs(is, (a, b) => !["stranger", "dating", "married"].includes(stageOf(is, a.id, b.id)) && !activeNegative(is, a.id, b.id))
      .map(([a, b]) => ({ cast: rand() < 0.5 ? [a.id, b.id] : [b.id, a.id], w: 1 + (a.personality.frank + b.personality.frank) / 10, extra: { cause: pick(FIGHT_CAUSES) } })),
    teaser: (is, c) => `💢 ${N(is, c[0])} 和 ${N(is, c[1])} 好像吵起来了！`,
    options: (is, c) => ({
      prompt: `${N(is, c[0])} 和 ${N(is, c[1])} 越吵越凶，你要？`,
      opts: [{ key: "mediate", label: "冲上去劝架" }, { key: "popcorn", label: "搬个小板凳看热闹" }],
    }),
    outcomes: (_is, _c, _x, opt) => [
      { key: "grudge", desc: opt === "mediate" ? "岛主劝架反而火上浇油，两人都气鼓鼓地走了" : "没人拦着，越吵越凶，两人都气鼓鼓地走了", w: opt === "mediate" ? 0.5 : 1.3 },
      { key: "huff", desc: opt === "mediate" ? "被岛主劝住了，嘴上不服，心里有点后悔" : "吵到一半发现理由太蠢，但谁都不肯先低头", w: opt === "mediate" ? 1.6 : 0.8 },
    ],
    instruct: (is, c, x) => `${N(is, c[0])}和${N(is, c[1])}为了一件鸡毛蒜皮的小事吵起来了：${fill(is, x.cause, c)}。事情很小，但两个人都很认真，各自觉得自己有理，像现实里朋友之间的拌嘴。不要人身攻击，不要真的伤人。setup 写到吵得最凶的那一刻为止。岛主劝架时不说台词，用旁白描写岛主怎么劝。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      mood(is, a, 12);
      mood(is, b, 12);
      chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 吵架了`, [a, b], "bad", sc.id);
      return fx(is, sc, a, b, "吵了一架", out === "grudge" ? -20 : -12, out === "grudge" ? 8 : 5);
    },
  }),
  base({
    id: "makeup", family: "makeup", label: "和好",
    candidates: (is) => upairs(is, (a, b) => activeNegative(is, a.id, b.id) || activeNegative(is, b.id, a.id))
      .map(([a, b]) => ({ cast: [a.id, b.id], w: 3 })),
    teaser: (is, c) => `${N(is, c[0])} 和 ${N(is, c[1])} 在${"同一个地方"}碰见了，空气很安静……`,
    options: (is, c) => ({
      prompt: `${N(is, c[0])} 和 ${N(is, c[1])} 谁都不说话。你要怎么帮忙？`,
      opts: [{ key: "apologize", label: `劝${N(is, c[0])}先道歉` }, { key: "snack", label: "塞给他们一份零食" }],
    }),
    outcomes: (is, c, _x, opt) => [
      { key: "reconcile", desc: "和好了，而且比以前更好", w: opt === "apologize" ? 2.2 : 1.6 },
      { key: "stubborn", desc: "差一点就和好了，但因为一个新的小误会又僵住了", w: 1 },
    ],
    instruct: (is, c) => `${N(is, c[0])}和${N(is, c[1])}之前吵过架（见关系记录），现在两人碰见了，很尴尬。setup 写到两人别别扭扭、谁都不肯先开口为止。endings 是岛主插手之后的结果。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      if (out === "reconcile") {
        for (const [x, y] of [[a, b], [b, a]]) edge(is, x, y).mods = edge(is, x, y).mods.filter((m) => m.value > -10);
        mood(is, a, -10); mood(is, b, -10);
        xp(is, sc.cast, 20);
        chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 和好了`, [a, b], "good", sc.id);
        return [{ text: "之前吵架的不愉快一笔勾销了", tone: "good" }, ...fx(is, sc, a, b, "和好了", 12, 14)];
      }
      return fx(is, sc, a, b, "差一点就和好了", 3, 5);
    },
  }),
  base({
    id: "rumor", family: "rumor", label: "八卦",
    candidates: (is) => {
      const recent = is.chronicle.filter((h) => h.day >= is.day - 2 && h.kind !== "system" && h.cast.length).slice(-12);
      if (!recent.length) return [];
      const out: Candidate[] = [];
      for (const h of recent) {
        const subject = pick(h.cast);
        const gossips = awake(is).filter((c) => c.id !== subject);
        for (const a of gossips) for (const b of gossips) {
          if (a.id >= b.id) continue;
          out.push({ cast: [a.id, b.id, subject], w: 0.25 + a.personality.social / 20, extra: { news: h.text } });
        }
      }
      return out;
    },
    teaser: (is, c) => `${N(is, c[0])} 和 ${N(is, c[1])} 在交头接耳，好像在说 ${N(is, c[2])} 的事`,
    options: () => ({
      prompt: `八卦越传越离谱了……`,
      opts: [{ key: "stop", label: "出面辟谣" }, { key: "join", label: "凑过去一起听" }],
    }),
    outcomes: (_is, _c, _x, opt) => opt === "stop"
      ? [{ key: "stopped", desc: "岛主突然出现辟谣，两人当场心虚，拼命找借口", w: 1 }]
      : [{ key: "spread", desc: opt === "join" ? "岛主一凑过来，两人讲得更起劲了，八卦被添油加醋到离谱" : "八卦越传越离谱", w: 1 }],
    ledgerPairs: () => [[0, 1], [1, 2]],
    instruct: (is, c, x) => `${N(is, c[0])}在跟${N(is, c[1])}讲关于${N(is, c[2])}的八卦，起因是最近岛上真的发生过的一件事：“${x.news}”。两人越聊越起劲，说法也慢慢走样了一点。${N(is, c[2])}本人可以在最后意外出现，也可以不出现（如果不出现，就不要给TA台词）。`,
    apply: (is, sc) => {
      const [a, b, s] = sc.cast;
      xp(is, [a, b], 8);
      if (sc.outcome === "stopped") return [...fx(is, sc, a, b, "一起被抓包", 5, 7), { text: `${N(is, s)} 的名誉保住了`, tone: "good" }];
      return [...fx(is, sc, a, b, "一起八卦", 6, 7), ...fx(is, sc, b, s, "听说了TA的八卦", pick([-6, -3, 3]), 5, false)];
    },
  }),
  base({
    id: "group", family: "group", label: "聚会",
    candidates: (is) => {
      const cs = awake(is);
      if (cs.length < 3) return [];
      const n = Math.min(cs.length, 3 + Math.floor(rand() * 2));
      return [0, 1, 2].map(() => ({ cast: shuffle(cs).slice(0, n).map((c) => c.id), w: 1.2, extra: { activity: pick(GROUPS) } }));
    },
    teaser: (is, c, x) => `🎉 ${c.map((id) => N(is, id)).join("、")} 在搞${x.activity}！`,
    location: (_is, _c, x) => (x.activity.includes("海") ? "beach" : x.activity.includes("星") ? "hill" : x.activity.includes("树林") ? "forest" : x.activity.includes("咖啡") ? "cafe" : "plaza"),
    outcomes: () => [{ key: "party", desc: "热热闹闹的，每个人都玩得挺开心", w: 1 }],
    ledgerPairs: (c) => c.slice(1).map((_, i) => [0, i + 1] as [number, number]),
    instruct: (is, c, x) => `${c.map((id) => N(is, id)).join("、")}一起${x.activity}。让每个人都至少有一句很有个性的台词，制造一个全场笑点。`,
    apply: (is, sc) => {
      fun(is, sc.cast, 30);
      xp(is, sc.cast, 10);
      const notes: EffectNote[] = [];
      for (let i = 0; i < sc.cast.length; i++) for (let j = i + 1; j < sc.cast.length; j++) {
        addMod(is, sc.cast[i], sc.cast[j], `一起${sc.extra?.activity ?? "聚会"}`, 5, 10, sc.id);
        addMod(is, sc.cast[j], sc.cast[i], `一起${sc.extra?.activity ?? "聚会"}`, 5, 10, sc.id);
      }
      notes.push({ text: `参加的每个人互相好感 +5（一起${sc.extra?.activity}）`, tone: "good" });
      return notes;
    },
  }),
  base({
    id: "absurd", family: "absurd", label: "怪事",
    candidates: (is) => {
      const cs = awake(is);
      if (!cs.length) return [];
      return [0, 1, 2].map(() => {
        const a = pick(cs);
        const b = pick(cs.filter((c) => c.id !== a.id)) ?? a;
        const seed = pick(ABSURD);
        return { cast: seed.includes("{B}") && b.id !== a.id ? [a.id, b.id] : [a.id, ...(b.id !== a.id && rand() < 0.6 ? [b.id] : [])], w: 1.6, extra: { seed } };
      });
    },
    teaser: (is, c) => `❓ ${N(is, c[0])} 那边发生了一件怪事……`,
    outcomes: () => [{ key: "weird", desc: "怪事最后有了一个说得通的解释（或者大家决定不管了）", w: 1 }],
    ledgerPairs: (c) => (c.length > 1 ? [[0, 1]] : []),
    instruct: (is, c, x) => `今天的怪事：${fill(is, x.seed, c)}。角色们对这件怪事各有各的反应和猜测。保持生活感，不要越写越玄。`,
    apply: (is, sc) => {
      fun(is, sc.cast, 20);
      xp(is, sc.cast, 12);
      return sc.cast.length > 1 ? fx(is, sc, sc.cast[0], sc.cast[1], "一起经历了怪事", 7, 10) : [{ text: `${N(is, sc.cast[0])} 经历了一件怪事`, tone: "neutral" }];
    },
  }),
  base({
    id: "talent", family: "talent", label: "才艺表演",
    candidates: (is) => {
      const cs = awake(is);
      if (cs.length < 2) return [];
      return cs.map((a) => ({ cast: [a.id, ...shuffle(cs.filter((c) => c.id !== a.id)).slice(0, Math.min(2, cs.length - 1)).map((c) => c.id)], w: 0.5 + a.personality.energy / 10, extra: { act: pick(TALENTS) } }));
    },
    teaser: (is, c, x) => `🎤 ${N(is, c[0])} 要在广场表演「${x.act}」！`,
    location: () => "plaza",
    outcomes: (is, c) => [
      { key: "hit", desc: "表演很成功，大家都在鼓掌", w: 1 + (getChar(is, c[0])?.personality.energy ?? 3) / 7 },
      { key: "flop", desc: "表演中途出了错，但大家还是给了掌声", w: 1 },
    ],
    ledgerPairs: (c) => c.slice(1).map((_, i) => [i + 1, 0] as [number, number]),
    instruct: (is, c, x) => `${N(is, c[0])}在广场给大家表演：${x.act}。观众是${c.slice(1).map((id) => N(is, id)).join("和")}，他们的反应要各不相同。`,
    apply: (is, sc, out) => {
      xp(is, [sc.cast[0]], 20);
      fun(is, sc.cast, 20);
      const notes: EffectNote[] = [];
      for (const v of sc.cast.slice(1)) notes.push(...fx(is, sc, v, sc.cast[0], out === "hit" ? "看了一场精彩表演" : "目睹了表演翻车", out === "hit" ? 8 : 4, 10, false));
      return notes;
    },
  }),
  base({
    id: "cooking", family: "gift", label: "下厨",
    candidates: (is) => pairs(is, (a, b) => opinion(is, a.id, b.id) >= 12 && stageOf(is, a.id, b.id) !== "stranger")
      .map(([a, b]) => ({ cast: [a.id, b.id], w: 0.9, extra: { dish: rand() < 0.5 ? a.favoriteFood : pick(FOODS).id } })),
    teaser: (is, c) => `🍳 ${N(is, c[0])} 要亲自下厨给 ${N(is, c[1])} 做饭`,
    location: () => "homes",
    outcomes: (is, c, x) => {
      const p = getChar(is, c[1])?.foodPrefs[x.dish] ?? 0;
      const key = p >= 1 ? "yum" : p <= -1 ? "yuck" : "ok";
      return [{ key, desc: { yum: "对方吃得超开心", ok: "味道一般，但心意满分", yuck: "对方不太喜欢这个味道，但还是努力吃了几口" }[key]!, w: 1 }];
    },
    instruct: (is, c, x) => `${N(is, c[0])}亲自下厨给${N(is, c[1])}做${ITEMS[x.dish]?.name}。做饭过程要符合${N(is, c[0])}的个性（可能会加奇怪的东西），${N(is, c[1])}的反应要真实。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      const c = getChar(is, b);
      if (c) c.needs.hunger = clamp(c.needs.hunger - 40, 0, 100);
      xp(is, sc.cast, 10);
      return [...fx(is, sc, b, a, out === "yuck" ? "吃了TA做的黑暗料理" : "吃了TA亲手做的饭", out === "yum" ? 12 : out === "ok" ? 6 : -2, 12, false), ...fx(is, sc, a, b, "给TA做了饭", 4, 8, false)];
    },
  }),
  base({
    id: "advice", family: "chat", label: "谈心",
    candidates: (is) => pairs(is, (a, b) => ["friend", "bestie", "dating", "married"].includes(stageOf(is, a.id, b.id))).map(([a, b]) => ({ cast: [a.id, b.id], w: 1 })),
    teaser: (is, c) => `${N(is, c[0])} 好像有心事，正在找 ${N(is, c[1])} 聊聊`,
    location: () => pick(["pier", "hill", "forest", "cafe"] as LocationId[]),
    outcomes: () => [{ key: "talk", desc: "聊着聊着跑题了，但心里舒服多了", w: 1 }],
    instruct: (is, c) => `${N(is, c[0])}有一个和自己背景故事有关的小烦恼，找${N(is, c[1])}谈心。${N(is, c[1])}给的建议要非常符合TA的个性（可能很不靠谱）。不要讲大道理，不要变成心理咨询。`,
    apply: (is, sc) => {
      mood(is, sc.cast[0], -12);
      xp(is, sc.cast, 12);
      return fx(is, sc, sc.cast[0], sc.cast[1], "深夜谈心", 10, 14);
    },
  }),
  base({
    id: "compete", family: "compete", label: "比赛",
    candidates: (is) => upairs(is, (a, b) => stageOf(is, a.id, b.id) !== "stranger")
      .map(([a, b]) => ({ cast: [a.id, b.id], w: stageOf(is, a.id, b.id) === "rival" ? 3 : 0.7, extra: { contest: pick(CONTESTS) } })),
    teaser: (is, c, x) => `⚔️ ${N(is, c[0])} 向 ${N(is, c[1])} 发起了${x.contest}！`,
    options: (is, c) => ({
      prompt: `比赛进入白热化！你站哪边？`,
      opts: [{ key: "cheerA", label: `给${N(is, c[0])}加油！` }, { key: "cheerB", label: `给${N(is, c[1])}加油！` }],
    }),
    location: (_is, _c, x) => (x.contest.includes("沙") || x.contest.includes("海鸥") ? "beach" : x.contest.includes("钓") ? "pier" : x.contest.includes("流星") ? "hill" : "plaza"),
    outcomes: (_is, _c, _x, opt) => [
      { key: "a_wins", desc: "发起挑战的一方赢了，赢得很险", w: opt === "cheerA" ? 1.7 : opt === "cheerB" ? 0.6 : 1 },
      { key: "b_wins", desc: "被挑战的一方赢了", w: opt === "cheerB" ? 1.7 : opt === "cheerA" ? 0.6 : 1 },
    ],
    instruct: (is, c, x) => `${N(is, c[0])}向${N(is, c[1])}发起了${x.contest}。两人都非常认真，用尽各自奇怪的策略。setup 写到胜负未分的关键时刻；结局里要体现岛主在给谁加油（旁白描述），被加油的一方要有反应。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      const w = out === "a_wins" ? a : b;
      xp(is, [w], 20);
      fun(is, sc.cast, 20);
      const rival = stageOf(is, a, b) === "rival";
      const notes = fx(is, sc, a, b, rival ? "又较劲了一次" : "一起比赛", rival ? 4 : 6, 10);
      notes.push({ text: `🏆 ${N(is, w)} 赢了${sc.extra?.contest}`, tone: "good" });
      const cheered = sc.chosen === "cheerA" ? a : sc.chosen === "cheerB" ? b : null;
      if (cheered) { xp(is, [cheered], 10); notes.push({ text: `📣 ${N(is, cheered)} 听到了你的加油声`, tone: "good" }); }
      return notes;
    },
  }),
  base({
    id: "breakup", family: "breakup", label: "分手危机", negative: true, romance: true, important: true,
    candidates: (is) => upairs(is, (a, b) => stageOf(is, a.id, b.id) === "dating" && (opinion(is, a.id, b.id) < 15 || opinion(is, b.id, a.id) < 15))
      .map(([a, b]) => ({ cast: opinion(is, a.id, b.id) < opinion(is, b.id, a.id) ? [a.id, b.id] : [b.id, a.id], w: 5 })),
    teaser: (is, c) => `💔 ${N(is, c[0])} 和 ${N(is, c[1])} 之间好像出了问题……`,
    options: (is, c) => ({
      prompt: `${N(is, c[0])} 想跟 ${N(is, c[1])} 分手。你怎么看？`,
      opts: [{ key: "save", label: "再给彼此一次机会" }, { key: "free", label: "不开心就分开吧" }],
    }),
    outcomes: (_is, _c, _x, opt) => [
      { key: "together", desc: "最后还是没分开", w: opt === "save" ? 2.2 : 0.6 },
      { key: "split", desc: "和平分手了，有点难过，但都放下了", w: opt === "free" ? 2.5 : 1 },
    ],
    instruct: (is, c) => `${N(is, c[0])}和${N(is, c[1])}是恋人，但最近关系很糟（见关系记录）。${N(is, c[0])}准备摊牌。setup 写到摊牌的那句话说出口，然后来找岛主。`,
    apply: (is, sc, out) => {
      const [a, b] = sc.cast;
      if (out === "split") {
        setStage(is, a, b, "ex");
        mood(is, a, 15); mood(is, b, 20);
        chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 分手了`, [a, b], "bad", sc.id);
        return [stageNote(is, a, b, "分手了……"), ...fx(is, sc, a, b, "分手了", -6, 20)];
      }
      chron(is, "event", `${N(is, a)} 和 ${N(is, b)} 度过了分手危机`, [a, b], "good", sc.id);
      return fx(is, sc, a, b, "度过了分手危机", 14, 14);
    },
  }),
  base({
    id: "dream", family: "dream", label: "梦境",
    candidates: (is) => is.characters.filter((c) => c.asleep).map((a) => ({
      cast: [a.id, ...shuffle(is.characters.filter((c) => c.id !== a.id)).slice(0, 2).map((c) => c.id)], w: 1, extra: { dream: pick(DREAMS) },
    })),
    teaser: (is, c) => `💤 ${N(is, c[0])} 正在做梦……要偷看一下吗？`,
    location: () => "homes",
    outcomes: () => [{ key: "wake", desc: "梦到一半醒了过来", w: 1 }],
    ledgerPairs: (c) => c.slice(1).map((_, i) => [0, i + 1] as [number, number]),
    instruct: (is, c, x) => `这是${N(is, c[0])}的梦。梦的主题：${fill(is, x.dream, c)}。梦里出现了${c.slice(1).map((id) => N(is, id)).join("和")}，他们在梦里的样子和现实有点不一样。用旁白营造梦的跳跃感。梦里的台词可以由梦里的角色说（speaker 用他们的 id）。`,
    apply: (is, sc) => {
      const [a, ...others] = sc.cast;
      remember(is, a, `做了一个奇怪的梦，梦见了${others.map((o) => N(is, o)).join("和")}`);
      const notes: EffectNote[] = [];
      for (const o of others) notes.push(...fx(is, sc, a, o, "在梦里见到了TA", 3, 5, false));
      return notes;
    },
  }),
  // ----- player / request driven (not picked by director) -----
  base({
    id: "custom", family: "custom", label: "导演模式",
    candidates: () => [],
    teaser: (is, c) => `🎬 你导演的剧情开拍了：${c.map((id) => N(is, id)).join("、")}`,
    location: (is, c, x) => (x.loc as LocationId) || placeOf(is, c[0]),
    outcomes: () => [{ key: "end", desc: "按照这些角色的性格，自然地发展出一个有落点的结局", w: 1 }],
    ledgerPairs: (c) => c.length >= 2 ? c.flatMap((_, i) => c.map((__, j) => [i, j] as [number, number])).filter(([i, j]) => i !== j).slice(0, 6) : [],
    instruct: (is, c, x) => `岛主（玩家）设定了这样一个情境：“${x.prompt}”。请让${c.map((id) => N(is, id)).join("、")}在这个情境里按照各自的性格行动。注意：情境只是开头，角色不会完全照着岛主的期待走。ledger 的 delta 字段要标出这场戏让关系变好（up）、变差（down）还是不变（same）。`,
    apply: (is, sc) => {
      const end = sc.script?.endings.find((e) => e.key === sc.endingKey);
      const notes: EffectNote[] = [];
      for (const l of end?.ledger ?? []) {
        if (!sc.cast.includes(l.from) || !sc.cast.includes(l.to) || l.from === l.to) continue;
        const v = l.delta === "up" ? 8 : l.delta === "down" ? -8 : 2;
        addMod(is, l.from, l.to, l.label.slice(0, 16), v, 10, sc.id);
        notes.push({ text: `${N(is, l.from)} → ${N(is, l.to)}：${l.label} ${v > 0 ? "+" : ""}${v}`, tone: v > 0 ? "good" : v < 0 ? "bad" : "neutral" });
      }
      xp(is, sc.cast, 12);
      fun(is, sc.cast, 15);
      return notes.slice(0, 6);
    },
  }),
  base({
    id: "whisper", family: "whisper", label: "悄悄话",
    candidates: () => [],
    teaser: (is, c) => `🤫 ${N(is, c[0])} 好像被什么念头附身了……`,
    outcomes: () => [{ key: "end", desc: "TA按照自己的理解（不一定是你想的那样）把这个念头付诸行动了", w: 1 }],
    ledgerPairs: (c) => (c.length > 1 ? [[0, 1], [1, 0]] : []),
    instruct: (is, c, x) => `岛主（玩家）趁${N(is, c[0])}不注意，在TA心里悄悄种下了一个念头：“${x.prompt}”。${N(is, c[0])}并不知道这是别人种下的，以为是自己突然想到的，于是用自己的方式（很可能理解歪了）付诸行动。${c[1] ? `${N(is, c[1])}被卷了进来。` : ""}如果这个念头违背${N(is, c[0])}的性格，TA会很别扭、很挣扎。ledger 的 delta 字段要标出关系变化方向。`,
    apply: (is, sc) => {
      const [a, b] = sc.cast;
      const c = getChar(is, a);
      if (c) c.whisper = null;
      remember(is, a, `我突然想到：${sc.extra?.prompt ?? ""}`);
      xp(is, [a], 15);
      const notes: EffectNote[] = [];
      const end = sc.script?.endings.find((e) => e.key === sc.endingKey);
      if (b) {
        const l = end?.ledger.find((x) => x.from === a && x.to === b) ?? end?.ledger[0];
        const v = l?.delta === "down" ? -6 : l?.delta === "same" ? 2 : 8;
        notes.push(...fx(is, sc, a, b, l?.label ?? "被卷进了奇怪的事", v, 10));
      } else notes.push({ text: `${N(is, a)} 把这个念头付诸了行动`, tone: "neutral" });
      return notes;
    },
  }),
  base({
    id: "newcomer", family: "group", label: "欢迎新居民",
    candidates: () => [],
    teaser: (is, c) => `🎊 大家在广场给新居民 ${N(is, c[0])} 开欢迎会！`,
    location: () => "plaza",
    outcomes: () => [{ key: "welcome", desc: "欢迎会顺利结束，新居民和大家都认识了", w: 1 }],
    ledgerPairs: (c) => c.slice(1).map((_, i) => [i + 1, 0] as [number, number]),
    instruct: (is, c) => `${N(is, c[0])}刚刚搬到岛上。${c.slice(1).map((id) => N(is, id)).join("、")}在广场给TA开了一个小小的欢迎会。新居民要做一段非常有个性的自我介绍，老居民们的反应各不相同。`,
    apply: (is, sc) => {
      const [n, ...others] = sc.cast;
      const notes: EffectNote[] = [];
      for (const o of others) {
        setStage(is, n, o, "acquaintance");
        notes.push(...fx(is, sc, o, n, "在欢迎会上认识", 8, 12));
      }
      xp(is, sc.cast, 10);
      return notes.slice(0, 6);
    },
  }),
];

export const TPL: Record<string, TemplateDef> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

export function fill(is: Island, s: string, cast: string[]) {
  return s.replaceAll("{A}", nameOf(is, cast[0] ?? "")).replaceAll("{B}", nameOf(is, cast[1] ?? cast[0] ?? ""));
}

// Endings to request from the writer for a scene
export function endingSpecs(is: Island, sc: Scene) {
  const t = TPL[sc.template];
  const x = sc.extra ?? {};
  const choice = t.options?.(is, sc.cast, x) ?? null;
  const specs: { key: string; desc: string; option?: Opt }[] = [];
  if (choice) {
    for (const o of choice.opts) {
      for (const out of t.outcomes(is, sc.cast, x, o.key).filter((q) => q.w > 0)) {
        specs.push({ key: `${o.key}:${out.key}`, desc: `岛主选择了「${o.label}」→ ${out.desc || "（按照角色反应自然发展）"}`, option: o });
      }
    }
  } else {
    for (const out of t.outcomes(is, sc.cast, x).filter((q) => q.w > 0)) specs.push({ key: out.key, desc: out.desc });
  }
  return { choice, specs };
}

// ---------- canned fallback scripts (used when LLM unavailable/fails) ----------
function L(speaker: string, text: string, emotion: Line["emotion"] = "neutral", action: Line["action"] = "none"): Line {
  return { speaker, text, emotion, action };
}
export function fallbackScript(is: Island, sc: Scene): SceneScript {
  const t = TPL[sc.template];
  const [a, b, c] = sc.cast;
  const A = getChar(is, a)!;
  const B = b ? getChar(is, b) : undefined;
  const bark = (ch?: Character) => (ch ? pick(ch.barks.length ? ch.barks : [ch.catchphrase]) : "……");
  const loc = LOC[sc.location].name;
  const setup: Line[] = [L("narrator", `${loc}。${t.teaser(is, sc.cast, sc.extra ?? {}).replace(/^[^一-龥A-Za-z]+/, "")}`)];
  setup.push(L(a, bark(A), "happy", "hop"));
  if (B) setup.push(L(b!, `${A.name}？${bark(B)}`, "surprised", "none"));
  if (sc.extra?.seed) setup.push(L("narrator", fill(is, sc.extra.seed, sc.cast) + "。"));
  if (sc.extra?.cause) setup.push(L(a, `我们必须讲清楚：${fill(is, sc.extra.cause, sc.cast)}！`, "angry", "shake"));
  if (sc.extra?.prompt) setup.push(L("narrator", `（${sc.extra.prompt}）`));
  if (B) setup.push(L(a, A.catchphrase, "determined", "nod"));
  const { choice, specs } = endingSpecs(is, sc);
  const endings = specs.map((sp) => {
    const good = !/拒绝|吵|翻车|尴尬|僵|分手|搅局|扭曲/.test(sp.desc);
    const lines: Line[] = [L("narrator", sp.desc.replace(/^岛主选择了「.*?」→ /, "") + "。")];
    if (B) lines.push(L(b!, good ? `……好吧，${A.name}，你赢了。` : `${A.name}，我需要冷静一下。`, good ? "happy" : "sad", good ? "heart" : "back_off"));
    lines.push(L(a, good ? bark(A) : "……" + A.catchphrase, good ? "laugh" : "sad", good ? "dance" : "sweat"));
    if (c && getChar(is, c)) lines.push(L(c, bark(getChar(is, c)), "surprised", "hop"));
    return { key: sp.key, lines, blurb: `${A.name}${B ? "和" + B.name : ""}在${loc}${t.label}。`, ledger: [], memories: [] };
  });
  return { title: `${t.label}：${A.name}${B ? " × " + B.name : ""}`, setup, choice: choice ? { prompt: choice.prompt, options: choice.opts } : null, endings };
}
