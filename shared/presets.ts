import type { Look, Personality } from "./types";

export interface PresetChar {
  key: string;
  name: string;
  pronoun: "他" | "她" | "TA";
  look: Look;
  personality: Personality;
  quirks: string[];
  catchphrase: string;
  backstory: string;
  speechStyle: string;
  barks: string[];
  romance: boolean;
  voice: { pitch: number; speed: number };
  favoriteFood: string;
  worstFood: string;
}

export const PRESETS: PresetChar[] = [
  {
    key: "atu",
    name: "阿土",
    pronoun: "他",
    look: { shape: "square", color: "#c9a27e", eyes: "dot", brows: "thick", hair: "beanie", hairColor: "#1f3b73", accessory: "none", blush: false, belly: true },
    personality: { energy: 2, social: 2, frank: 6, quirk: 5 },
    quirks: ["每天早上去码头钓鱼，很少钓到", "记得每只海鸥长什么样", "冬天也穿短袖"],
    catchphrase: "嗯，还行。",
    backstory: "以前在渔船上帮工，因为晕船干不下去，就搬到岛上来了。每天一早去码头钓鱼，钓到的不多，大部分时间在看海。话不多，但谁家有事他都会去搭把手。",
    speechStyle: "话少，句子短，不太会接话；别人说的事他都记得，偶尔冒一句很实在的话。",
    barks: ["今天风有点大。", "又没钓到。", "嗯。", "早。", "鱼饵好像不太对。", "回去煮个面吧。", "这片云要下雨。", "码头那块木板又松了。"],
    romance: true,
    voice: { pitch: 0.2, speed: 0.3 },
    favoriteFood: "sushi",
    worstFood: "cake",
  },
  {
    key: "tangtang",
    name: "糖糖",
    pronoun: "她",
    look: { shape: "round", color: "#f5b5e8", eyes: "shiny", brows: "thin", hair: "pigtails", hairColor: "#ff7a6b", accessory: "flower", blush: true, belly: false },
    personality: { energy: 7, social: 7, frank: 1, quirk: 3 },
    quirks: ["喜欢给大家做甜点，成功率一半一半", "一兴奋说话就特别快", "梦想开一家自己的甜品店"],
    catchphrase: "要不要尝尝？",
    backstory: "学过一阵甜点，没学完就跑来岛上了。每天在家试新配方，做好了就挨家挨户送，好吃的和不好吃的差不多一样多。是岛上最先跟新居民打招呼的人。",
    speechStyle: "热情、话多、语速快，爱用“好～”“呀”这类语气词；高兴就藏不住。",
    barks: ["我今天烤了饼干，要不要尝尝？", "哎呀，奶油又打发过头了。", "今天天气好好呀！", "甜品店叫什么名字好呢……", "有人看到我的围裙了吗？", "下午茶时间到啦～", "这个颜色好可爱！", "晚上吃什么呢？"],
    romance: true,
    voice: { pitch: 0.85, speed: 0.85 },
    favoriteFood: "cake",
    worstFood: "bittermelon",
  },
  {
    key: "oldk",
    name: "老K",
    pronoun: "他",
    look: { shape: "pear", color: "#b9b1ff", eyes: "sleepy", brows: "thick", hair: "none", hairColor: "#e8e8e8", accessory: "mustache", blush: false, belly: true },
    personality: { energy: 3, social: 6, frank: 4, quirk: 7 },
    quirks: ["随身带一副扑克，逮到人就要变个小魔术", "爱讲年轻时候的事", "养了一只总飞走的鸽子"],
    catchphrase: "我年轻的时候啊……",
    backstory: "年轻时跑过很多地方演魔术，现在退休了，搬到岛上养老。手没以前灵活，魔术十次能成六七次，失手了就假装是故意的。",
    speechStyle: "慢悠悠的，爱卖关子，喜欢叫别人“年轻人”；失手时嘴上不认。",
    barks: ["来，抽一张牌。", "我年轻的时候啊……算了。", "鸽子又不知道飞哪去了。", "今天手有点生。", "这茶不错。", "看好了。……哎？", "你们年轻人走得真快。", "腰不太舒服。"],
    romance: false,
    voice: { pitch: 0.15, speed: 0.2 },
    favoriteFood: "hotpot",
    worstFood: "cilantro",
  },
  {
    key: "mili",
    name: "米粒",
    pronoun: "她",
    look: { shape: "bean", color: "#fff1a8", eyes: "wide", brows: "worried", hair: "bowl", hairColor: "#3b2f2f", accessory: "glasses", blush: true, belly: false },
    personality: { energy: 1, social: 1, frank: 2, quirk: 4 },
    quirks: ["很害羞，不太敢主动说话", "什么都看在眼里，岛上的事她都知道", "随身带一个小本子"],
    catchphrase: "那个……",
    backstory: "岛上图书馆的管理员（图书馆只有两个书架）。很害羞，点单都要犹豫半天，但观察力很强，谁和谁最近走得近她都知道，只是很少说出口。",
    speechStyle: "声音小，说话前爱加“那个”，紧张时会结巴；但聊到别人的事会突然起劲。",
    barks: ["那个……早上好。", "（翻了一页书）", "我、我没在偷听。", "今天图书馆没人来。", "那本书还没还……", "听说昨天……啊，没什么。", "今天适合在家看书。", "嗯……"],
    romance: true,
    voice: { pitch: 0.7, speed: 0.4 },
    favoriteFood: "pudding",
    worstFood: "luosifen",
  },
  {
    key: "doudou",
    name: "豆豆",
    pronoun: "TA",
    look: { shape: "drop", color: "#b8e986", eyes: "shiny", brows: "none", hair: "sprout", hairColor: "#2fb1a8", accessory: "headphones", blush: true, belly: true },
    personality: { energy: 7, social: 5, frank: 5, quirk: 7 },
    quirks: ["相信宇宙里有外星人", "问题特别多", "喜欢捡好看的石头"],
    catchphrase: "为什么呀？",
    backstory: "岛上年纪最小的居民，精力用不完。口袋里总装着捡来的石头，晚上喜欢趴在窗边看星星，说长大了要去太空。",
    speechStyle: "像小孩一样，问题一个接一个，想到什么说什么，句子短，常用“呀”“嘛”。",
    barks: ["为什么天是蓝的呀？", "我捡到一块好看的石头！", "陪我玩嘛～", "我肚子饿了。", "你猜我口袋里有什么？", "我长大要去太空。", "这个能吃吗？", "昨天我看到流星了！"],
    romance: false,
    voice: { pitch: 1, speed: 1 },
    favoriteFood: "watermelon",
    worstFood: "durian",
  },
  {
    key: "lillian",
    name: "莉莉安",
    pronoun: "她",
    look: { shape: "bean", color: "#ffd27f", eyes: "smile", brows: "thin", hair: "long", hairColor: "#7a5cff", accessory: "sunglasses", blush: false, belly: false },
    personality: { energy: 6, social: 6, frank: 7, quirk: 2 },
    quirks: ["出门一定要化好妆", "拍过一支广告，提起来就停不下", "嘴硬心软"],
    catchphrase: "这有什么难的。",
    backstory: "以前当过演员，演得最多的是广告里的路人。来岛上说是“休假”，但每天还是打扮得整整齐齐。嘴上嫌这嫌那，谁有事她跑得比谁都快。",
    speechStyle: "说话有点端着，爱面子，嘴上嫌弃，其实很在意别人怎么看她。",
    barks: ["今天的妆还行吧？", "我拍广告那会儿……", "这条裙子是不是太隆重了？", "哼，也就一般般。", "谁帮我拍张照？", "这里光线不错。", "我才没有在等谁。", "太阳也太晒了。"],
    romance: true,
    voice: { pitch: 0.6, speed: 0.6 },
    favoriteFood: "sushi",
    worstFood: "tofu",
  },
  {
    key: "xiaozhou",
    name: "小周",
    pronoun: "他",
    look: { shape: "round", color: "#9fd3ff", eyes: "dot", brows: "worried", hair: "side", hairColor: "#3b2f2f", accessory: "bandaid", blush: false, belly: false },
    personality: { energy: 4, social: 4, frank: 3, quirk: 2 },
    quirks: ["辞职来岛上休息，但还是习惯性看手机", "做什么都想先列个计划", "说话偶尔带出职场用语"],
    catchphrase: "收到。",
    backstory: "以前在城里的大公司上班，连着加了三年班，终于辞职来岛上歇一歇。刚来时每天还是七点醒，现在慢慢能睡到九点了。",
    speechStyle: "礼貌、有点拘谨，习惯说“收到”“好的”，偶尔冒出一两个职场词；放松下来会说很真诚的话。",
    barks: ["收到。", "今天的计划是……什么都不干。", "手机又没信号了。", "这里的日落真好看。", "我是不是该找点事做？", "刚刚差点又想打开邮箱。", "好久没睡这么好了。", "要不我们定个时间？"],
    romance: true,
    voice: { pitch: 0.45, speed: 0.7 },
    favoriteFood: "jianbing",
    worstFood: "egg",
  },
];
