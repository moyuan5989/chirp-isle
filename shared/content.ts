import type { BondKind, LocationId, Personality, Stage, Storyteller, Emotion } from "./types";

export const MAP_W = 1200;
export const MAP_H = 820;

export interface LocationDef {
  id: LocationId;
  name: string;
  emoji: string;
  x: number;
  y: number;
  spots: [number, number][];
  vibe: string; // for LLM context
  fun: number; // fun gain per hour
  food: boolean;
}

type S = [number, number][];
const SP: Record<string, S> = {
  homes: [[-95, 78], [-25, 92], [45, 82], [115, 96], [-60, 138], [10, 142], [80, 136], [150, 64]],
  cafe: [[-110, 80], [-5, 76], [100, 80], [-60, 132], [50, 132], [150, 112], [-160, 118], [0, 175]],
  plaza: [[-125, 40], [-62, 98], [10, 115], [82, 98], [138, 40], [-76, -50], [80, -50], [-150, 112]],
  beach: [[-80, 5], [-5, 36], [72, 42], [-95, 66], [-25, 98], [45, 106], [100, -28], [118, 128]],
  pier: [[-85, 20], [-20, 16], [45, 20], [110, 16], [-55, 62], [10, 62], [75, 62], [130, 62]],
  forest: [[-55, 50], [25, 46], [92, 62], [-78, 98], [-8, 96], [55, 106], [-30, 145], [40, 152]],
  market: [[-90, 46], [-20, 52], [50, 46], [120, 40], [-60, 98], [10, 102], [80, 98], [-130, 86]],
  hill: [[-48, 36], [28, 42], [100, 46], [-110, 62], [-50, 92], [20, 98], [90, 96], [-120, 112]],
};

export const LOCATIONS: LocationDef[] = [
  { id: "homes", name: "小屋区", emoji: "🏡", x: 255, y: 200, spots: SP.homes, vibe: "大家的小房子挨在一起，晾衣绳上挂着奇怪的袜子", fun: 1, food: false },
  { id: "cafe", name: "泡泡咖啡", emoji: "☕", x: 605, y: 170, spots: SP.cafe, vibe: "岛上唯一的咖啡馆，招牌拿铁拉花总像一只生气的猫", fun: 4, food: true },
  { id: "plaza", name: "喷泉广场", emoji: "⛲", x: 600, y: 425, spots: SP.plaza, vibe: "岛中心的小广场，喷泉偶尔会喷出不该出现的东西", fun: 5, food: false },
  { id: "beach", name: "椰子海滩", emoji: "🏖️", x: 885, y: 612, spots: SP.beach, vibe: "白沙滩，一群嚣张的海鸥专抢薯条", fun: 7, food: false },
  { id: "pier", name: "旧码头", emoji: "⚓", x: 1075, y: 392, spots: SP.pier, vibe: "木头码头，停着一艘从没开过的小船，适合发呆和钓鱼", fun: 3, food: false },
  { id: "forest", name: "蘑菇树林", emoji: "🌳", x: 238, y: 470, spots: SP.forest, vibe: "安静的小树林，有一张长椅和一棵据说会实现愿望的老树", fun: 3, food: false },
  { id: "market", name: "叽喳小卖部", emoji: "🏪", x: 420, y: 640, spots: SP.market, vibe: "什么都卖一点的小卖部，老板是一只从不露面的神秘存在", fun: 2, food: true },
  { id: "hill", name: "观星山丘", emoji: "🔭", x: 935, y: 185, spots: SP.hill, vibe: "岛上最高处，有一台望远镜，晚上能看到很多星星", fun: 4, food: false },
];

export const LOC: Record<LocationId, LocationDef> = Object.fromEntries(
  LOCATIONS.map((l) => [l.id, l]),
) as Record<LocationId, LocationDef>;

export interface FoodDef { id: string; name: string; emoji: string; price: number; kind: "food" | "gift" }

export const FOODS: FoodDef[] = [
  { id: "luosifen", name: "螺蛳粉", emoji: "🍜", price: 40, kind: "food" },
  { id: "jianbing", name: "煎饼果子", emoji: "🌯", price: 25, kind: "food" },
  { id: "cake", name: "草莓蛋糕", emoji: "🍰", price: 60, kind: "food" },
  { id: "sushi", name: "寿司", emoji: "🍣", price: 70, kind: "food" },
  { id: "chicken", name: "炸鸡", emoji: "🍗", price: 45, kind: "food" },
  { id: "watermelon", name: "西瓜", emoji: "🍉", price: 30, kind: "food" },
  { id: "tofu", name: "臭豆腐", emoji: "🧆", price: 20, kind: "food" },
  { id: "xiaolongbao", name: "小笼包", emoji: "🥟", price: 35, kind: "food" },
  { id: "icecream", name: "冰淇淋", emoji: "🍦", price: 25, kind: "food" },
  { id: "durian", name: "榴莲", emoji: "🌰", price: 80, kind: "food" },
  { id: "hotpot", name: "麻辣火锅", emoji: "🍲", price: 90, kind: "food" },
  { id: "bittermelon", name: "苦瓜", emoji: "🥒", price: 15, kind: "food" },
  { id: "pudding", name: "布丁", emoji: "🍮", price: 30, kind: "food" },
  { id: "sweetpotato", name: "烤红薯", emoji: "🍠", price: 20, kind: "food" },
  { id: "bubbletea", name: "珍珠奶茶", emoji: "🧋", price: 35, kind: "food" },
  { id: "cilantro", name: "香菜沙拉", emoji: "🥗", price: 25, kind: "food" },
  { id: "onigiri", name: "饭团", emoji: "🍙", price: 20, kind: "food" },
  { id: "pizza", name: "披萨", emoji: "🍕", price: 55, kind: "food" },
  { id: "egg", name: "皮蛋", emoji: "🥚", price: 15, kind: "food" },
  { id: "fries", name: "薯条", emoji: "🍟", price: 20, kind: "food" },
];

export const GIFTS: FoodDef[] = [
  { id: "shark", name: "毛绒鲨鱼", emoji: "🦈", price: 120, kind: "gift" },
  { id: "shades", name: "酷炫墨镜", emoji: "🕶️", price: 90, kind: "gift" },
  { id: "flowers", name: "一束花", emoji: "💐", price: 80, kind: "gift" },
  { id: "rock", name: "神秘石头", emoji: "🪨", price: 10, kind: "gift" },
  { id: "record", name: "旧唱片", emoji: "💿", price: 100, kind: "gift" },
  { id: "plant", name: "小盆栽", emoji: "🪴", price: 70, kind: "gift" },
  { id: "book", name: "冷门小说", emoji: "📕", price: 60, kind: "gift" },
  { id: "slippers", name: "鸭子拖鞋", emoji: "🩴", price: 50, kind: "gift" },
  { id: "telescope", name: "迷你望远镜", emoji: "🔭", price: 150, kind: "gift" },
  { id: "game", name: "掌上游戏机", emoji: "🎮", price: 200, kind: "gift" },
];

export const ITEMS: Record<string, FoodDef> = Object.fromEntries(
  [...FOODS, ...GIFTS].map((f) => [f.id, f]),
);

export const BODY_COLORS = [
  "#ffb3a7", "#ffd27f", "#fff1a8", "#b8e986", "#8fd9c4", "#9fd3ff",
  "#b9b1ff", "#f5b5e8", "#f2f2f2", "#c9a27e", "#ff8f8f", "#8fb8a8",
];
export const HAIR_COLORS = [
  "#3b2f2f", "#6b4226", "#c0793b", "#f4c95d", "#e8e8e8", "#ff7a6b",
  "#7a5cff", "#2fb1a8", "#ff9ad5", "#1f3b73",
];

export const PERSONALITY_TYPES: Record<string, { name: string; blurb: string }> = {
  "LG-HS": { name: "派对小太阳", blurb: "走到哪热闹到哪" },
  "LG-HQ": { name: "快乐怪咖", blurb: "开心得莫名其妙" },
  "LG-LS": { name: "元气跟班", blurb: "精力充沛但不爱当主角" },
  "LG-LQ": { name: "梦游冒险家", blurb: "说走就走，走着走着就迷路" },
  "LB-HS": { name: "热血队长", blurb: "什么事都想带头冲" },
  "LB-HQ": { name: "混乱发明家", blurb: "点子很多，爆炸也很多" },
  "LB-LS": { name: "独行侠", blurb: "行动派，不需要观众" },
  "LB-LQ": { name: "暴走艺术家", blurb: "灵感来了谁也拦不住" },
  "CG-HS": { name: "温柔老好人", blurb: "谁的忙都帮" },
  "CG-HQ": { name: "天然呆", blurb: "慢半拍，但总在关键时刻冒金句" },
  "CG-LS": { name: "害羞书虫", blurb: "心里话很多，说出口的很少" },
  "CG-LQ": { name: "月亮诗人", blurb: "活在自己的小宇宙" },
  "CB-HS": { name: "冷静参谋", blurb: "冷静分析，偶尔扎心" },
  "CB-HQ": { name: "毒舌哲学家", blurb: "嘴毒但说得好像有道理" },
  "CB-LS": { name: "酷酷宅", blurb: "宅，且酷" },
  "CB-LQ": { name: "神秘怪人", blurb: "没人知道TA在想什么" },
};

export function personalityKey(p: Personality): string {
  const a = p.energy >= 4 ? "L" : "C";
  const b = p.frank >= 4 ? "B" : "G";
  const c = p.social >= 4 ? "H" : "L";
  const d = p.quirk >= 4 ? "Q" : "S";
  return `${a}${b}-${c}${d}`;
}
export function personalityType(p: Personality) {
  return PERSONALITY_TYPES[personalityKey(p)];
}

export const BONDS: { id: BondKind; label: string; hint: string }[] = [
  { id: "family", label: "家人", hint: "比如：妹妹、妈妈、表哥" },
  { id: "oldfriend", label: "老朋友", hint: "比如：发小、大学室友" },
  { id: "colleague", label: "同学/同事", hint: "比如：高中同桌、前同事" },
  { id: "dating", label: "恋人", hint: "正在谈恋爱" },
  { id: "married", label: "夫妻", hint: "已经结婚了" },
  { id: "crush", label: "暗恋", hint: "单向的，对方不知道" },
  { id: "rival", label: "冤家", hint: "互相看不顺眼" },
];
export const BOND_LABEL = Object.fromEntries(BONDS.map((b) => [b.id, b.label])) as Record<BondKind, string>;
/** one natural sentence describing the bond; note describes B from A's side (“妹妹”) */
export function bondSentence(a: string, b: string, kind: BondKind, note?: string) {
  const n = (note ?? "").trim();
  switch (kind) {
    case "family": case "oldfriend": case "colleague":
      return n ? `${b}是${a}的${n}` : `${a}和${b}是${BOND_LABEL[kind]}`;
    case "dating": return `${a}和${b}在谈恋爱`;
    case "married": return `${a}和${b}是夫妻`;
    case "crush": return `${a}暗恋${b}（${b}不知道）`;
    case "rival": return `${a}和${b}是冤家`;
  }
}

export const STAGE_LABEL: Record<Stage, string> = {
  stranger: "陌生人",
  acquaintance: "点头之交",
  friend: "朋友",
  bestie: "挚友",
  dating: "恋人",
  married: "夫妻",
  ex: "前任",
  rival: "冤家",
};

export const OPINION_TIERS: { min: number; label: string; emoji: string }[] = [
  { min: 70, label: "超级喜欢", emoji: "💖" },
  { min: 45, label: "很喜欢", emoji: "😍" },
  { min: 20, label: "喜欢", emoji: "😊" },
  { min: 5, label: "还行", emoji: "🙂" },
  { min: -10, label: "一般", emoji: "😐" },
  { min: -35, label: "不太爽", emoji: "😒" },
  { min: -999, label: "讨厌", emoji: "😠" },
];
export function opinionTier(v: number) {
  return OPINION_TIERS.find((t) => v >= t.min)!;
}

export const STORYTELLERS: Record<Storyteller, { name: string; desc: string; beats: number; drama: number }> = {
  cozy: { name: "治愈", desc: "岁月静好，很少吵架", beats: 3, drama: 0.4 },
  daily: { name: "日常", desc: "有甜有酸，偶尔小打小闹", beats: 4, drama: 1 },
  drama: { name: "狗血", desc: "三角恋、绝交、和好，天天有大戏", beats: 5, drama: 1.7 },
};

export const EMOTIONS: Emotion[] = [
  "neutral", "happy", "laugh", "sad", "cry", "angry", "surprised", "love",
  "shy", "smug", "nervous", "sleepy", "thinking", "dizzy", "determined",
];

export function fmtTime(minute: number) {
  const h = Math.floor(minute / 60) % 24;
  const m = Math.floor(minute % 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export function timeOfDay(minute: number): "dawn" | "day" | "dusk" | "night" {
  const h = minute / 60;
  if (h >= 5 && h < 7) return "dawn";
  if (h >= 7 && h < 17.5) return "day";
  if (h >= 17.5 && h < 20) return "dusk";
  return "night";
}
