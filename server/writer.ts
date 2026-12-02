import { z } from "zod";
import type { Island, Scene, SceneScript, Line, Character, NewsIssue, Emotion, Look, Concern } from "../shared/types";
import {
  LOC, STAGE_LABEL, STORYTELLERS, personalityType, opinionTier, fmtTime, timeOfDay, FOODS, GIFTS, ITEMS,
  BODY_COLORS, HAIR_COLORS, EMOTIONS,
} from "../shared/content";
import { getChar, nameOf, edge, opinion } from "./engine";
import { TPL, endingSpecs, fallbackScript } from "./templates";
import { structured, recordDistill } from "./llm";
import { localJson, mindBackend } from "./local";

const ACTIONS = ["none", "hop", "shake", "spin", "approach", "back_off", "faint", "dance", "heart", "sweat", "sparkle", "tremble", "nod", "think", "anger"] as const;

const STYLE_GUIDE = `你是生活模拟游戏《叽喳岛》的编剧。叽喳岛是一座小岛，住着玩家亲手创造的居民（有的以玩家身边的真人为灵感）。玩家是“岛主”，看着他们过日子，偶尔插手。

【基调】
- 像在看一群邻居过日子，不像在看小品。台词首先要像真人会说的话：打招呼、客套、问问题、抱怨、没话找话、说一半不说了。
- 好笑来自情境本身和性格的自然碰撞，而不是台词在抖机灵。一场戏有一两个让人会心一笑的地方就够了，其余台词平实自然。允许平淡、尴尬、冷场。
- 角色是普通人，会客气、会不好意思、会不知道说什么。不要每个人都反应夸张、一句比一句妙。
- 角色卡里的怪癖和口头禅只是背景。一场戏里每个人的怪癖最多体现一次，口头禅最多出现一次，也可以完全不出现。不要让角色句句围绕自己的设定打转。
- “说话方式”点到为止：结巴的人整场结巴一两次就够；爱用感叹号的人也不是每句都要感叹号。
- 台词口语、短，每句一般不超过 25 个字。

【不要写】
- 文字游戏、谐音梗、双关、比喻堆砌，以及“XX学派成立”“这就是XX的魔术”这类把事情升华成概念的包袱。
- 突然的超现实情节（除非这场戏本来就是梦或怪事）。
- 说教、人生道理、心理咨询腔（“我理解你的感受”“这让我意识到”“成长”“治愈”“陪伴的意义”）、总结陈词、煽情。
- 网络流行语、烂梗。
- 刻意的文艺断句（“很久。”“然后，风停了。”）和大量省略号。
- 全年龄：不涉及性、暴力细节、歧视、真实政治。

【旁白】speaker 写 "narrator"。只交代必要的动作和场面，平实、简短，像漫画里的说明框。不要点评，不要吐槽，不要抒情。

【格式】
- speaker 只能用我给的角色 id 或 "narrator"。不要发明新的有台词的角色。
- 每句都要选一个 emotion 和一个 action：action 是角色的小动作（hop 跳一下、shake 摇晃/发抖、spin 转圈、approach 靠近、back_off 后退、faint 晕倒、dance 跳舞、heart 冒爱心、sweat 冒汗、sparkle 闪闪发光、tremble 颤抖、nod 点头、think 思考、anger 冒怒气）。大部分台词用 none 或 nod 这类轻微动作即可，夸张动作留给真正激动的时刻。旁白的 emotion 写 neutral，action 写 none。
- 每个结局 3~6 句，自然收住就好。收尾可以是一句平常话或一个小动作，不需要非得是笑点。
- blurb：一句简讯（不超过 40 字），会收进第二天的社区小报。平实地说清楚发生了什么，不用感叹号。
- ledger：给我指定的每一对关系写一个“关系账本标签”，不超过 12 个汉字，写一件具体发生过的事（好例子：“一起等过布丁补货”“借了我的伞”“在码头聊了一下午”；坏例子：“关系变好了”“增进了友谊”）。
- memories：给每个有台词的主要角色写一条第一人称的记忆（不超过 30 字，写具体发生了什么，不要感悟）。`;

const LineZ = z.object({
  speaker: z.string(),
  text: z.string(),
  emotion: z.enum(EMOTIONS as [Emotion, ...Emotion[]]),
  action: z.enum(ACTIONS),
});
const SceneZ = z.object({
  title: z.string().describe("这场戏的标题，不超过 12 个字，像漫画标题"),
  choicePrompt: z.string().describe("如果有岛主选择点：角色转向岛主说的一句话（不超过 40 字）；没有选择点则为空字符串"),
  setup: z.array(LineZ),
  endings: z.array(z.object({
    key: z.string(),
    lines: z.array(LineZ),
    blurb: z.string(),
    ledger: z.array(z.object({ from: z.string(), to: z.string(), label: z.string(), delta: z.enum(["up", "down", "same"]) })),
    memories: z.array(z.object({ char: z.string(), text: z.string() })),
  })),
});

function charCard(is: Island, c: Character) {
  const pt = personalityType(c.personality);
  const p = c.personality;
  const mem = c.memories.slice(-5).map((m) => `第${m.day}天：${m.text}`).join("；");
  return `- id: ${c.id}｜${c.name}（${c.pronoun}）｜性格类型：${pt.name}（活力${p.energy}/7，社交${p.social}/7，直率${p.frank}/7，古怪${p.quirk}/7）
  怪癖：${c.quirks.join("；") || "无"}
  口头禅：“${c.catchphrase}”
  说话方式：${c.speechStyle}
  背景：${c.backstory}
  最爱的食物：${ITEMS[c.favoriteFood]?.name}；最讨厌：${ITEMS[c.worstFood]?.name}
  ${c.formerNames?.length ? `以前叫：${c.formerNames.join("、")}（后来改名了）\n  ` : ""}${c.concern ? `这两天在想：${c.concern.text}\n  ` : ""}${c.whisper ? `心里有个突然冒出来的念头：${c.whisper.text}\n  ` : ""}最近的记忆：${mem || "（还没有）"}`;
}

function relLines(is: Island, cast: string[]) {
  const out: string[] = [];
  for (const a of cast) for (const b of cast) {
    if (a === b) continue;
    const e = edge(is, a, b);
    const op = opinion(is, a, b);
    const mods = e.mods.slice(-4).map((m) => `${m.label}(${m.value > 0 ? "+" : ""}${m.value})`).join("、");
    out.push(`- ${nameOf(is, a)} → ${nameOf(is, b)}：${STAGE_LABEL[e.stage]}${e.bondText ? `（设定：${e.bondText}）` : ""}，看法“${opinionTier(op).label}”(${op})${e.crush ? "，【暗恋中，对方不知道】" : ""}${mods ? `，最近：${mods}` : ""}`);
  }
  return out.join("\n");
}

export async function writeScene(is: Island, sc: Scene): Promise<SceneScript> {
  const t = TPL[sc.template];
  const x = sc.extra ?? {};
  const cast = sc.cast.map((id) => getChar(is, id)).filter(Boolean) as Character[];
  const { choice, specs } = endingSpecs(is, sc);
  const loc = LOC[sc.location];
  const tod = { dawn: "清晨", day: "白天", dusk: "傍晚", night: "夜里" }[timeOfDay(sc.time)];
  const pairs = t.ledgerPairs(sc.cast).filter(([i, j]) => sc.cast[i] && sc.cast[j]).map(([i, j]) => `${sc.cast[i]}→${sc.cast[j]}（${nameOf(is, sc.cast[i])}对${nameOf(is, sc.cast[j])}）`);
  const user = `【岛的情况】岛名：${is.name}；第 ${sc.day} 天 ${fmtTime(sc.time)}（${tod}）；叙事风格：${STORYTELLERS[is.storyteller].name}——${STORYTELLERS[is.storyteller].desc}
${is.topics.length ? `岛上最近流行的话题（可以自然地提到，不是必须）：${is.topics.join("；")}` : ""}
【地点】${loc.name}：${loc.vibe}

【出场角色】
${cast.map((c) => charCard(is, c)).join("\n")}

【他们之间的关系】
${relLines(is, sc.cast) || "（无）"}

【这场戏】类型：${t.label}
${t.instruct(is, sc.cast, x)}

${choice ? `【岛主选择点】setup 结束时，剧情停在一个需要岛主（玩家）做选择的时刻。choicePrompt 写角色转向岛主说的话（可以参考：${choice.prompt}）。选项（不要改）：${choice.opts.map((o) => `「${o.label}」`).join(" / ")}` : "【没有岛主选择点】choicePrompt 写空字符串。setup 写到结局分岔之前。"}

【setup】6~10 句。

【endings】必须且只写下面这些 key，每个都要写：
${specs.map((s) => `- key "${s.key}"：${s.desc}`).join("\n")}

【ledger 需要的关系对】（每个结局都写这些对，delta 表示这个结局让关系变好 up / 变差 down / 不变 same）
${pairs.length ? pairs.join("\n") : "（不需要，ledger 写空数组）"}`;

  const raw = await structured(SceneZ, STYLE_GUIDE, user, { island: is, maxTokens: 8000, tag: `scene:${sc.template}` });
  return sanitize(is, sc, raw, choice, specs.map((s) => s.key));
}

function sanitize(
  is: Island, sc: Scene, raw: z.infer<typeof SceneZ>,
  choice: { prompt: string; opts: { key: string; label: string }[] } | null, keys: string[],
): SceneScript {
  const byName = new Map<string, string>();
  for (const id of sc.cast) byName.set(nameOf(is, id), id);
  const fixLine = (l: z.infer<typeof LineZ>): Line | null => {
    let sp = l.speaker.trim();
    if (sp !== "narrator" && !sc.cast.includes(sp)) sp = byName.get(sp) ?? "narrator";
    const text = l.text.trim().slice(0, 80);
    if (!text) return null;
    return { speaker: sp, text, emotion: sp === "narrator" ? "neutral" : l.emotion, action: sp === "narrator" ? "none" : l.action };
  };
  const fb = fallbackScript(is, sc);
  const endings = keys.map((k) => {
    const e = raw.endings.find((x) => x.key === k) ?? raw.endings.find((x) => x.key.endsWith(k) || k.endsWith(x.key));
    if (!e) return fb.endings.find((x) => x.key === k)!;
    const fixId = (s: string) => (sc.cast.includes(s) ? s : byName.get(s) ?? s);
    return {
      key: k,
      lines: e.lines.map(fixLine).filter(Boolean) as Line[],
      blurb: e.blurb.slice(0, 60),
      ledger: e.ledger.map((l) => ({ from: fixId(l.from), to: fixId(l.to), label: l.label.slice(0, 16), delta: l.delta })),
      memories: e.memories.map((m) => ({ char: fixId(m.char), text: m.text.slice(0, 40) })),
    };
  });
  const setup = raw.setup.map(fixLine).filter(Boolean) as Line[];
  return {
    title: raw.title.slice(0, 16) || fb.title,
    setup: setup.length ? setup : fb.setup,
    choice: choice ? { prompt: raw.choicePrompt?.trim() || choice.prompt, options: choice.opts } : null,
    endings,
  };
}

// ---------------- News ----------------
const NewsZ = z.object({
  headline: z.string().describe("头版标题，不超过 18 字，说清楚最大的那件事"),
  subhead: z.string().describe("副标题，不超过 30 字"),
  stories: z.array(z.object({ title: z.string(), body: z.string(), cast: z.array(z.string()) })),
  weather: z.string().describe("明天的天气预报，不超过 25 字，普通天气加一点岛上的生活提示"),
  fortune: z.string().describe("今日运势：点名一位居民，给一句简单的运势和幸运物，不超过 30 字"),
  classified: z.string().describe("一条以某位居民名义刊登的社区小广告（失物招领、找人一起做某事、换东西之类），不超过 40 字"),
});

export async function writeNews(is: Island, issue: NewsIssue) {
  const day = issue.day;
  const events = is.chronicle.filter((h) => h.day === day && h.kind !== "system");
  const cast = is.characters;
  const founding = day === 0;
  const user = founding ? `请为《叽喳岛日报》写【创刊号】。岛名：${is.name}，今天正式开岛。
【首批居民】
${cast.map((c) => `- ${c.id}=${c.name}（${c.pronoun}，${personalityType(c.personality).name}）：${c.backstory}；怪癖：${c.quirks.join("、")}；口头禅“${c.catchphrase}”`).join("\n")}
${is.topics.length ? `【岛上流行话题】${is.topics.join("；")}` : ""}
${(() => { const bs = [...new Set(Object.values(is.rels).map((e) => e.bondText).filter(Boolean))]; return bs.length ? `【居民之间本来的关系】${bs.join("；")}` : ""; })()}
要求：头条宣布开岛；stories 写 3~4 条，每条介绍一位（或两位）新居民：TA 是谁、为什么搬来、平时在做什么，像社区报介绍新邻居；只用角色卡里有的信息，不要编夸张传闻；title 不超过 14 字，body 不超过 70 字；cast 填居民 id。` : `请为《叽喳岛日报》写第 ${day} 天的报道（明早出刊）。岛名：${is.name}。
【居民】${cast.map((c) => `${c.id}=${c.name}（${personalityType(c.personality).name}，口头禅“${c.catchphrase}”）`).join("；")}
【当天真实发生的事（按时间）】
${events.length ? events.map((h) => `- ${fmtTime(h.minute)} ${h.text}`).join("\n") : "- 平静的一天，几乎什么都没发生（那就把鸡毛蒜皮的小事写成大新闻）"}
${is.topics.length ? `【岛上流行话题】${is.topics.join("；")}` : ""}

要求：
- 只报道上面列出的真实事件，不要编造细节和结果，不要引用居民的口头禅来凑内容。
- stories 写 2~4 条（事情少就少写），title 不超过 14 字，body 不超过 70 字；cast 填涉及的居民 id。
- 头条选当天最大的事（恋爱、吵架、告白、新朋友优先）。
- 保持全年龄，不要人身攻击。`;
  const sys = `你是《叽喳岛日报》的编辑。这是一份小岛社区报，读者就是岛上的居民和岛主，感觉像小镇的社区报或者学校的班级报。
文风：亲切、简洁、带一点好奇心和八卦心，但写的是事实。标题可以俏皮一点，正文平实，像在跟邻居讲昨天发生了什么。
不要：标题党、满篇感叹号（整份报纸最多两个）、“血案”“世纪”“惊现”这类夸张词、“据不愿透露姓名的XX”“本报记者表示”这类套话、谐音梗和比喻堆砌、编造没发生的事。`;
  const out = await structured(NewsZ, sys, user, { island: is, maxTokens: 4000, tag: "news" });
  issue.headline = out.headline.slice(0, 30);
  issue.subhead = out.subhead.slice(0, 50);
  issue.stories = out.stories.slice(0, 4).map((s) => ({ title: s.title.slice(0, 20), body: s.body.slice(0, 120), cast: s.cast.filter((id) => getChar(is, id)) }));
  issue.weather = out.weather.slice(0, 40);
  issue.fortune = out.fortune.slice(0, 50);
  issue.classified = out.classified.slice(0, 60);
  issue.status = "ready";
}

export function fallbackNews(is: Island, issue: NewsIssue) {
  const events = is.chronicle.filter((h) => h.day === issue.day && h.kind !== "system");
  issue.headline = events.length ? events[events.length - 1].text.replace(/【.*?】/, "").slice(0, 18) : "叽喳岛平静的一天";
  issue.subhead = `本报记者昨日共记录 ${events.length} 件大小事`;
  issue.stories = events.slice(-4).map((h) => ({ title: h.text.replace(/【|】.*/g, "").slice(0, 14) || "岛上小事", body: h.text.slice(0, 100), cast: h.cast }));
  issue.weather = "晴，偶有海鸥";
  issue.fortune = is.characters.length ? `${is.characters[0].name}：幸运物是拖鞋` : "";
  issue.classified = "招聘：会说海鸥语的翻译一名";
  issue.status = "ready";
}

// ---------------- Character creation ----------------
const LookZ = z.object({
  shape: z.enum(["round", "bean", "pear", "square", "drop"]),
  color: z.enum(BODY_COLORS as [string, ...string[]]),
  eyes: z.enum(["dot", "shiny", "sleepy", "smile", "wide"]),
  brows: z.enum(["none", "thin", "thick", "worried"]),
  hair: z.enum(["none", "tuft", "sprout", "bowl", "spiky", "bun", "pigtails", "long", "beanie", "cap", "catears", "bow", "crown", "chef", "afro", "side"]),
  hairColor: z.enum(HAIR_COLORS as [string, ...string[]]),
  accessory: z.enum(["none", "glasses", "sunglasses", "bandaid", "scarf", "mustache", "freckles", "headphones", "flower", "monocle"]),
  blush: z.boolean(),
  belly: z.boolean(),
});
const CreateZ = z.object({
  name: z.string().describe("名字，2~4 个字，可爱的昵称风格"),
  pronoun: z.enum(["他", "她", "TA"]),
  personality: z.object({ energy: z.number().int(), social: z.number().int(), frank: z.number().int(), quirk: z.number().int() }).describe("每项 0~7 的整数"),
  quirks: z.array(z.string()).describe("3 个具体的小习惯或小特点（像现实中的人会有的那种），每个不超过 16 字"),
  catchphrase: z.string().describe("口头禅，不超过 14 字"),
  backstory: z.string().describe("背景故事，60~120 字：TA 是谁、为什么来岛上、平时做什么，有一两个具体细节"),
  speechStyle: z.string().describe("说话方式，不超过 50 字，具体到语气、句式、习惯用词"),
  barks: z.array(z.string()).describe("8 句日常碎碎念，每句不超过 16 字。是平时随口说的话（打招呼、感叹天气、念叨自己的事），带一点 TA 的语气，但不要句句是梗"),
  romance: z.boolean().describe("是否参与恋爱剧情（小孩或明显不适合的角色为 false）"),
  voice: z.object({ pitch: z.number(), speed: z.number() }).describe("0~1 的小数：音调高低、语速快慢"),
  favoriteFood: z.enum(FOODS.map((f) => f.id) as [string, ...string[]]),
  worstFood: z.enum(FOODS.map((f) => f.id) as [string, ...string[]]),
  lovedGift: z.enum(GIFTS.map((g) => g.id) as [string, ...string[]]),
  look: LookZ,
});
export type CreatedChar = z.infer<typeof CreateZ>;

export async function designCharacter(is: Island, description: string): Promise<CreatedChar> {
  const sys = `你是《叽喳岛》的角色设计师。玩家用一句话描述一个想放进小岛的居民（可能是玩家的朋友、家人、宠物、想象中的人物），你把它变成一张完整、可爱、像真人一样立体的角色卡。
角色形象是“团子”风格的小圆胖子：一个有颜色的软软身体 + 简单的五官 + 一个发型或帽子 + 一个配饰。根据描述挑最能体现TA特点的外观。
要求：从描述里的具体细节提炼性格、习惯和口头禅，但不要把一个特点夸张成全部人设；角色要像一个真实的、有点可爱的普通人；口头禅是 TA 真会常说的一句普通话；保持善意，不要刻薄；如果描述涉及真实名人，只取“灵感”，不要写成本人；全年龄。
食物 id 可选：${FOODS.map((f) => `${f.id}=${f.name}`).join("，")}。
礼物 id 可选：${GIFTS.map((g) => `${g.id}=${g.name}`).join("，")}。
外观颜色只能从给定的色板中选。`;
  const others = is.characters.map((c) => `${c.name}（${personalityType(c.personality).name}）`).join("、");
  const user = `玩家的描述：“${description.slice(0, 300)}”\n岛上已有居民：${others || "暂无"}（名字不要重复）`;
  const out = await structured(CreateZ, sys, user, { island: is, maxTokens: 4000, tag: "create" });
  const c7 = (n: number) => Math.max(0, Math.min(7, Math.round(n)));
  out.personality = { energy: c7(out.personality.energy), social: c7(out.personality.social), frank: c7(out.personality.frank), quirk: c7(out.personality.quirk) };
  out.voice = { pitch: Math.max(0, Math.min(1, out.voice.pitch)), speed: Math.max(0, Math.min(1, out.voice.speed)) };
  out.look = out.look as Look;
  return out;
}

// ---------------- Chat ----------------
const ChatZ = z.object({
  reply: z.string().describe("角色的回复，口语，1~3 句，总共不超过 60 字"),
  emotion: z.enum(EMOTIONS as [Emotion, ...Emotion[]]),
});

export async function chatReply(is: Island, c: Character, history: { role: "user" | "assistant"; text: string }[], judged?: { intent: string; feeling: string }) {
  const rels = is.characters.filter((o) => o.id !== c.id).map((o) => {
    const e = edge(is, c.id, o.id);
    return `${o.name}：${STAGE_LABEL[e.stage]}${e.bondText ? `（${e.bondText}）` : ""}，${opinionTier(opinion(is, c.id, o.id)).label}${e.crush ? "（暗恋中！）" : ""}`;
  }).join("；");
  const sys = `${STYLE_GUIDE.split("【格式】")[0]}
现在你扮演叽喳岛的居民${c.name}，岛主（玩家）来你家串门聊天。完全以${c.name}的身份说话，不要提到自己是 AI 或者游戏角色。

${charCard(is, c)}
你对其他居民的看法：${rels || "（岛上就你一个）"}
现在是第 ${is.day} 天 ${fmtTime(is.minute)}，你在${LOC[c.location].name}。

规则：回复要短，像真人发消息；保持你的说话方式，但不用每句都带口头禅或怪癖；可以提到岛上的人和最近的事；不知道的事就说不知道，或者随口猜一下；不要抖机灵，不要变成助手，不要给建议清单。`;
  const transcript = history.slice(-10).map((h) => `${h.role === "user" ? "岛主" : c.name}：${h.text}`).join("\n");
  const feel = judged ? `\n\n（已经定好的：岛主这句话的意思是「${judged.intent}」，${c.name}听了「${judged.feeling}」。回复的语气和 emotion 要符合这个感受，但不要直接说出这几个字。）` : "";
  const user = `聊天记录：\n${transcript}${feel}\n\n请写${c.name}的下一句回复。`;
  return structured(ChatZ, sys, user, { island: is, maxTokens: 1500, tag: "chat" });
}

export { fallbackScript };


// ---------- nightly reflection + tomorrow's small talk (one call per island per day) ----------
const CONCERN_KINDS = ["closer", "makeup", "confess", "avoid", "help", "self", "none"] as const;
const MindZ = z.object({
  residents: z.array(z.object({
    id: z.string(),
    reflection: z.string().describe("睡前回想昨天时冒出的一个新念头或补充细节，第一人称，不超过 30 字。不要复述角色卡“最近的记忆”里已经记下的事；没有新东西就写空字符串"),
    concern: z.object({
      kind: z.enum(CONCERN_KINDS).describe("closer=想和某人走近一点 makeup=想和某人和好 confess=想向某人表白 avoid=想躲着某人 help=想帮某人一个忙 self=自己的一件小事 none=没什么特别在想的"),
      with: z.string().describe("涉及的另一位居民 id；self/none 写空字符串"),
      text: z.string().describe("TA 这两天心里在想的事，第三人称短句，不超过 20 字，例如“想把借小糖的伞还回去”"),
    }),
    lines: z.array(z.object({
      text: z.string().describe("今天随口说的一句话，不超过 14 个字"),
      to: z.string().describe("说给哪位居民听的（id）；自言自语或对谁都行就写空字符串"),
      emotion: z.enum(EMOTIONS as [Emotion, ...Emotion[]]),
    })).describe("8 句，按今天从早到晚的顺序排列（早上的招呼在前，傍晚的话在后）"),
  })),
  moments: z.array(z.object({
    cast: z.array(z.string()).describe("2~3 位居民的 id"),
    place: z.enum(["cafe", "plaza", "beach", "pier", "forest", "market", "hill"]),
    when: z.enum(["morning", "noon", "afternoon", "evening"]),
    summary: z.string().describe("第三人称一句话，不超过 20 字，例如“阿土和老K在码头聊起了那条鱼”"),
    lines: z.array(z.object({ speaker: z.string().describe("说话人 id，必须在 cast 里"), text: z.string().describe("不超过 14 个字"), emotion: z.enum(EMOTIONS as [Emotion, ...Emotion[]]) })).describe("2~4 句，你一句我一句"),
  })).describe("3~4 段今天可能发生的小插曲：两三个人碰上了，随口说几句。要从关系、心事和昨天的事里长出来；只是日常碰面，不要写表白、吵架、分手这类大事，不要改变关系走向"),
});

// ---- per-resident version of the same task: small enough for a small local model, and the unit we distill ----
export const MIND_ONE_SYS = `你在为生活模拟游戏《叽喳岛》做“夜间整理”：替一位居民回想一下昨天，想想 TA 这两天心里惦记什么，再写几句 TA 今天在岛上随口会说的话。
要求：
- 一切从给出的事实出发：发生过的事、关系、记忆。不要编造没发生过的事件，不要提到不在居民名单里的人。
- 随口的话像真人路过时说的：打招呼、问一句、抱怨一句、提一下昨天的事、自言自语。平实，不抖机灵，不要谐音梗和说教。至少一两句和昨天的具体事情或某个具体的人有关。
- 暗恋是秘密：不会当面说破，只说些有点在意、有点别扭的话。家人之间不会产生恋爱想法。
- 说话方式贴合角色卡。
只输出一个 JSON 对象，格式：
{"reflection":"睡前回想昨天冒出的新念头，第一人称，≤30字；不要复述已有记忆，没有就写空字符串","concern":{"kind":"closer|makeup|confess|avoid|help|self|none","with":"涉及的另一位居民名字，self/none 写空字符串","text":"TA 这两天在想的事，第三人称，≤20字"},"lines":[{"text":"随口一句，≤14字","to":"说给谁听（居民名字），没有特定对象写空字符串","emotion":"${EMOTIONS.join("|")}"}]}
lines 写 8 句，按今天从早到晚的顺序排列。kind 含义：closer=想和某人走近 makeup=想和某人和好 confess=想表白 avoid=想躲着某人 help=想帮某人 self=自己的小事 none=没什么在想的。`;

export function mindOnePrompt(is: Island, c: Character) {
  const yday = is.day - 1;
  const events = is.chronicle.filter((h) => h.day >= yday && h.kind !== "system").slice(-30);
  const others = is.characters.filter((o) => o.id !== c.id);
  const rels: string[] = [];
  for (const o of others) {
    const e = edge(is, c.id, o.id);
    const op = opinion(is, c.id, o.id);
    const back = edge(is, o.id, c.id);
    if (e.stage === "stranger" && !e.bond && !e.crush && Math.abs(op) < 15 && !back.mods.length) continue;
    rels.push(`- 对${o.name}：${STAGE_LABEL[e.stage]}${e.bondText ? `（${e.bondText.replace(/（[^）]*不知道）/, "")}）` : ""}，${opinionTier(op).label}${e.crush ? "，暗恋中（对方不知道）" : ""}${e.mods.length ? `，最近：${e.mods.slice(-3).map((m) => m.label).join("、")}` : ""}`);
  }
  const card = charCard(is, c).replace(/^- id: \S+｜/, "");
  const user = `岛名：${is.name}，今天是第 ${is.day} 天。
【要写的居民】
${card}
【岛上其他居民】
${others.map((o) => `- ${o.name}（${o.pronoun}，${personalityType(o.personality).name}）：${o.backstory.slice(0, 36)}`).join("\n") || "（没有）"}
【${c.name}和别人的关系】
${rels.join("\n") || "（和大家还不太熟）"}
【昨天和最近发生的事】
${events.length ? events.map((h) => `- 第${h.day}天 ${fmtTime(h.minute)} ${h.text}`).join("\n") : "- 刚开岛，还没发生什么"}
${is.topics.length ? `【岛上流行话题】${is.topics.join("；")}\n` : ""}请写${c.name}的 JSON。`;
  return { system: MIND_ONE_SYS, user };
}

export type MindOne = { reflection: string; concern: { kind: string; with: string; text: string }; lines: { text: string; to: string; emotion: string }[] };

/** apply one resident's reflection; `with`/`to` may be ids or names */
export function applyMindOne(is: Island, c: Character, r: MindOne) {
  const yday = is.day - 1;
  const resolve = (x: string) => (x ? (getChar(is, x) ?? is.characters.find((o) => o.name === x))?.id : undefined);
  const refl = (r.reflection ?? "").trim();
  if (refl && is.day > 1 && !c.memories.slice(-4).some((m) => similar(m.text, refl))) c.memories.push({ day: yday, text: refl.slice(0, 40) });
  if (c.memories.length > 14) c.memories.splice(0, c.memories.length - 14);
  const k = r.concern?.kind as Concern["kind"] | "none";
  const withId = resolve(r.concern?.with ?? "");
  const needsOther = k !== "self" && k !== "none";
  const ok = (CONCERN_KINDS as readonly string[]).includes(k) && k !== "none" && (!needsOther || (withId && withId !== c.id));
  c.concern = ok ? { kind: k as Concern["kind"], text: (r.concern.text ?? "").slice(0, 24), with: needsOther ? withId : undefined, day: is.day } : null;
  c.chatter = (r.lines ?? []).filter((l) => l?.text).slice(0, 9).map((l, i) => {
    const to = resolve(l.to ?? "");
    return { text: l.text.slice(0, 16), emotion: (EMOTIONS.includes(l.emotion as Emotion) ? l.emotion : "neutral") as Emotion, to: to && to !== c.id ? to : undefined, slot: i };
  });
}

export async function writeMind(is: Island) {
  const cast = is.characters;
  const onePrompts = Object.fromEntries(cast.map((c) => [c.id, mindOnePrompt(is, c)])); // snapshot before anything changes
  if (mindBackend === "local") {
    // small local model, one resident at a time; if most of it fails, fall through to Opus
    const outs: [Character, MindOne][] = [];
    let i = 0;
    await Promise.all(Array.from({ length: 3 }, async () => {
      while (i < cast.length) {
        const c = cast[i++];
        try {
          const r = await localJson<MindOne>(onePrompts[c.id].system, onePrompts[c.id].user);
          if (r?.concern && Array.isArray(r.lines)) outs.push([c, r]);
        } catch (e) { console.error("local mind", c.name, (e as Error).message); }
      }
    }));
    if (outs.length >= Math.ceil(cast.length / 2)) {
      for (const [c, r] of outs) applyMindOne(is, c, r);
      return;
    }
  }
  const yday = is.day - 1;
  const events = is.chronicle.filter((h) => h.day >= yday && h.kind !== "system").slice(-30);
  const rels: string[] = [];
  for (const a of cast) for (const b of cast) {
    if (a.id === b.id) continue;
    const e = edge(is, a.id, b.id);
    const op = opinion(is, a.id, b.id);
    if (e.stage === "stranger" && !e.bond && !e.crush && Math.abs(op) < 15) continue;
    rels.push(`- ${a.name} → ${b.name}：${STAGE_LABEL[e.stage]}${e.bondText ? `（${e.bondText}）` : ""}，${opinionTier(op).label}${e.crush ? "，暗恋中（对方不知道）" : ""}${e.mods.length ? `，最近：${e.mods.slice(-3).map((m) => m.label).join("、")}` : ""}`);
  }
  const sys = `你在为生活模拟游戏《叽喳岛》做“夜间整理”：替每位居民回想一下昨天，想想这两天心里惦记什么，再写几句 TA 明天在岛上随口会说的话。
要求：
- 一切都要从给出的事实出发：昨天发生的事、关系、记忆。不要编造没发生过的事件。
- 随口的话要像真人路过时说的：打招呼、问一句、抱怨一句、提一下昨天的事、自言自语。平实，不抖机灵，不要谐音梗和说教。每人至少一两句和昨天的具体事情或某个具体的人有关。
- 暗恋是秘密：暗恋的人不会当面说破，只会说些有点在意、有点别扭的话。
- 家人之间不会产生恋爱想法。
- 每个人的说话方式要贴合角色卡。`;
  const user = `岛名：${is.name}，今天是第 ${is.day} 天。
【居民】
${cast.map((c) => charCard(is, c)).join("\n")}
【关系】
${rels.join("\n") || "（大家还不太熟）"}
【昨天和最近发生的事】
${events.length ? events.map((h) => `- 第${h.day}天 ${fmtTime(h.minute)} ${h.text}`).join("\n") : "- 刚开岛，还没发生什么"}
${is.topics.length ? `【岛上流行话题】${is.topics.join("；")}` : ""}
请为每位居民（用 id）输出 reflection、concern、lines，再写今天的 moments。`;
  const out = await structured(MindZ, sys, user, { island: is, maxTokens: 9000, tag: "mind" });
  for (const r of out.residents) {
    const c = getChar(is, r.id);
    if (!c || !onePrompts[c.id]) continue;
    // distillation sample: the per-resident prompt with Opus's answer (ids turned into names)
    const nm = (x: string) => (x ? getChar(is, x)?.name ?? "" : "");
    const target: MindOne = {
      reflection: r.reflection.trim(),
      concern: { kind: r.concern.kind, with: nm(r.concern.with), text: r.concern.text },
      lines: r.lines.map((l) => ({ text: l.text, to: nm(l.to), emotion: l.emotion })),
    };
    recordDistill("mind", onePrompts[c.id], target, is.id);
    applyMindOne(is, c, target);
  }
  scheduleMoments(is, out.moments);
}

const WHEN_AT: Record<string, number> = { morning: 9 * 60, noon: 12 * 60, afternoon: 15 * 60, evening: 18 * 60 + 30 };
function scheduleMoments(is: Island, list: z.infer<typeof MindZ>["moments"]) {
  const day0 = is.minute >= 6 * 60 ? is.day : is.day - 1;
  is.moments = (is.moments ?? []).filter((m) => m.status !== "done" && m.at > (day0 - 1) * 1440);
  for (const m of list.slice(0, 4)) {
    const cast = [...new Set(m.cast)].filter((id) => getChar(is, id));
    const lines = m.lines.filter((l) => cast.includes(l.speaker) && l.text.trim()).slice(0, 4);
    if (cast.length < 2 || lines.length < 2) continue;
    const at = day0 * 1440 + (WHEN_AT[m.when] ?? 12 * 60) + Math.floor(Math.random() * 60);
    if (at <= day0 * 1440 + is.minute && is.day === day0) continue; // that part of the day is already over
    is.moments.push({
      id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at, cast, location: m.place,
      summary: m.summary.slice(0, 30), lines: lines.map((l) => ({ ...l, text: l.text.slice(0, 16) })), status: "pending", idx: 0, nextAt: 0,
    });
  }
}

/** rough overlap check so the reflection doesn't just repeat a memory the scene already wrote */
function similar(a: string, b: string) {
  const grams = (t: string) => new Set([...t.replace(/[，。！？、…\s]/g, "")].map((_, i, arr) => arr.slice(i, i + 2).join("")).filter((g) => g.length === 2));
  const A = grams(a), B = grams(b);
  if (!A.size || !B.size) return false;
  let n = 0;
  for (const g of B) if (A.has(g)) n++;
  return n / Math.min(A.size, B.size) > 0.45;
}
