// Shared types between server (engine) and client (renderer).

export type BodyShape = "round" | "bean" | "pear" | "square" | "drop";
export type EyeStyle = "dot" | "shiny" | "sleepy" | "smile" | "wide";
export type BrowStyle = "none" | "thin" | "thick" | "worried";
export type HairStyle =
  | "none" | "tuft" | "sprout" | "bowl" | "spiky" | "bun" | "pigtails" | "long"
  | "beanie" | "cap" | "catears" | "bow" | "crown" | "chef" | "afro" | "side";
export type Accessory =
  | "none" | "glasses" | "sunglasses" | "bandaid" | "scarf" | "mustache"
  | "freckles" | "headphones" | "flower" | "monocle";

export interface Look {
  shape: BodyShape;
  color: string; // body color hex
  eyes: EyeStyle;
  brows: BrowStyle;
  hair: HairStyle;
  hairColor: string;
  accessory: Accessory;
  blush: boolean;
  belly: boolean;
}

export type Emotion =
  | "neutral" | "happy" | "laugh" | "sad" | "cry" | "angry" | "surprised" | "love"
  | "shy" | "smug" | "nervous" | "sleepy" | "thinking" | "dizzy" | "determined";

export type StageAction =
  | "none" | "hop" | "shake" | "spin" | "approach" | "back_off" | "faint" | "dance"
  | "heart" | "sweat" | "sparkle" | "tremble" | "nod" | "think" | "anger";

export interface Personality {
  energy: number; // 0 calm .. 7 lively
  social: number; // 0 shy .. 7 outgoing
  frank: number; // 0 gentle .. 7 blunt
  quirk: number; // 0 ordinary .. 7 weird
}

export interface Needs {
  hunger: number; // 0 full .. 100 starving
  fun: number; // 0 bored .. 100 entertained
  social: number; // 0 lonely .. 100 fulfilled
}

export type LocationId =
  | "homes" | "cafe" | "plaza" | "beach" | "pier" | "forest" | "market" | "hill";

export interface Character {
  id: string;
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
  voice: { pitch: number; speed: number }; // pitch 0..1, speed 0..1
  foodPrefs: Record<string, number>; // foodId -> -2..+2 (hidden)
  giftPrefs: Record<string, number>; // giftId -> -2..+2 (hidden)
  favoriteFood: string;
  worstFood: string;
  needs: Needs;
  xp: number;
  level: number;
  stress: number;
  memories: { day: number; text: string }[];
  whisper?: { text: string; day: number } | null;
  formerNames?: string[];
  /** what's on their mind today (from the nightly reflection) — nudges the director */
  concern?: Concern | null;
  /** today's small talk lines, written by the LLM once a day */
  chatter?: { text: string; to?: string; emotion: Emotion; slot?: number }[];
  // runtime
  location: LocationId;
  spot: number; // index of spot at location
  nextMoveAt: number; // absolute game minute
  busyUntil: number; // held by a scene
  asleep: boolean;
  homeIndex: number;
  createdAt: number;
  isPreset?: boolean;
}

export type ConcernKind = "closer" | "makeup" | "confess" | "avoid" | "help" | "self";
export interface Concern { kind: ConcernKind; text: string; with?: string; day: number }
export type BondKind = "family" | "oldfriend" | "colleague" | "dating" | "married" | "crush" | "rival";
export type Stage =
  | "stranger" | "acquaintance" | "friend" | "bestie" | "dating" | "married" | "ex" | "rival";

export interface Modifier {
  label: string;
  value: number;
  expires: number; // game day (exclusive)
  day: number;
  sceneId?: string;
}

export interface Edge {
  base: number; // compatibility seed
  mods: Modifier[];
  stage: Stage;
  crush: boolean;
  chatBonus: number; // capped small chat bonus (decays)
  bond?: BondKind; // a relationship the player set up (family, old friends...)
  bondText?: string; // e.g. “糖糖是轮轮的妹妹”
  lastScene?: number; // day
}

export type RequestKind =
  | "hungry" | "bored" | "befriend" | "crush" | "sad" | "makeup" | "opinion" | "gift" | "levelup";

export interface Request {
  id: string;
  charId: string;
  kind: RequestKind;
  otherId?: string;
  text: string;
  options: { key: string; label: string }[];
  createdAt: number; // abs minute
  expiresAt: number; // abs minute
}

export interface Line {
  speaker: string; // char id or "narrator"
  text: string;
  emotion: Emotion;
  action: StageAction;
  target?: string | null;
}

export interface SceneScript {
  title: string;
  setup: Line[];
  choice: { prompt: string; options: { key: string; label: string }[] } | null;
  endings: {
    key: string; // e.g. "success" or "encourage:success" or "default"
    lines: Line[];
    blurb: string;
    ledger: { from: string; to: string; label: string; delta?: "up" | "down" | "same" }[];
    memories: { char: string; text: string }[];
  }[];
}

export type SceneStatus = "queued" | "generating" | "ready" | "live" | "done";

export interface Scene {
  id: string;
  template: string;
  family: string;
  cast: string[]; // char ids (roles in order defined by template)
  location: LocationId;
  day: number;
  time: number; // minute of day when goes live
  status: SceneStatus;
  script?: SceneScript;
  fallback?: boolean;
  chosen?: string; // option key
  outcome?: string; // outcome key
  endingKey?: string;
  watched: boolean;
  resolvedAt?: number; // abs minute
  effects?: EffectNote[];
  prompt?: string; // director mode / whisper text
  extra?: Record<string, string>;
  teaser?: string;
  source: "director" | "player" | "request";
  important: boolean;
  createdAt: number;
  error?: string;
}

export interface EffectNote {
  text: string; // "阿土 → 糖糖：一起被海鸥抢了薯条 +12"
  tone: "good" | "bad" | "neutral" | "big";
}

/** a small unscripted moment: two or three residents run into each other and exchange a few lines on the map */
export interface Moment {
  id: string;
  at: number; // abs minute it may start
  cast: string[];
  location: LocationId;
  summary: string;
  lines: { speaker: string; text: string; emotion: Emotion }[];
  status: "pending" | "playing" | "done";
  idx: number;
  nextAt: number;
}

export interface Ambient {
  id: string;
  charId: string;
  text: string;
  at: number; // abs minute
  emotion: Emotion;
}

export interface NewsStory {
  title: string;
  body: string;
  cast: string[];
}

export interface NewsIssue {
  day: number; // the day it reports on
  headline: string;
  subhead: string;
  stories: NewsStory[];
  weather: string;
  fortune: string;
  classified: string;
  status: "generating" | "ready" | "failed";
  read: boolean;
}

export interface ChronicleEntry {
  id: string;
  day: number;
  minute: number;
  kind: "scene" | "event" | "player" | "system";
  text: string;
  cast: string[];
  sceneId?: string;
  tone: "good" | "bad" | "neutral" | "big";
}

export interface Toast {
  id: string;
  text: string;
  at: number; // abs minute
  kind: "info" | "scene" | "news" | "levelup" | "warn";
  sceneId?: string;
  charId?: string;
  loc?: LocationId; // clicking pans the map there
}

export type Storyteller = "cozy" | "daily" | "drama";

export interface Island {
  id: string;
  name: string;
  createdAt: number; // real ms
  onboarded: boolean;
  day: number;
  minute: number; // 0..1439
  storyteller: Storyteller;
  money: number;
  energy: number;
  energyMax: number;
  characters: Character[];
  rels: Record<string, Edge>; // key `${a}>${b}` directed
  scenes: Scene[];
  requests: Request[];
  ambient: Ambient[];
  news: NewsIssue[];
  chronicle: ChronicleEntry[];
  toasts: Toast[];
  topics: string[];
  mindDue?: boolean;
  moments?: Moment[]; // the nightly reflection still has to be written for today
  inventory: Record<string, number>; // foods & gifts
  plannedBeats: { time: number; done: boolean }[];
  lastRealTick: number;
  paused: boolean;
  speed: number; // multiplier
  llm: { calls: number; day: string; inTok: number; outTok: number };
  pendingLevelUps: string[]; // char ids
  chats: Record<string, { role: "user" | "assistant"; text: string; emotion?: Emotion }[]>;
  chatBudget: Record<string, number>; // remaining turns per char
  firsts: string[];
  seq: number;
}

// Client-facing snapshot (trimmed)
export interface ClientState {
  island: Omit<Island, "scenes" | "chats"> & {
    scenes: Omit<Scene, "script">[];
  };
  serverTime: number;
  llmReady: boolean;
}
