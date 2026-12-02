import { useEffect, useRef, useState } from "react";
import type { Toast } from "../shared/types";
import { fmtTime, timeOfDay } from "../shared/content";
import { onUi, ui, startPolling, useError, useGame, refresh } from "./store";
import { absOf, cx } from "./lib";
import { isMuted, onMute, setMuted, sfx } from "./voice";
import { IslandMap } from "./ui/IslandMap";
import { Theater } from "./ui/Theater";
import { CharacterPanel, ChatSheet, LevelUpModal, ReactionView, RequestModal, type Reaction } from "./ui/Panels";
import { Creator } from "./ui/Creator";
import { Actions, ActionModal, Chronicle, News, Onboarding, Residents } from "./ui/Pages";
import { Icon, rich } from "./art/Icons";

type Modal =
  | { kind: "char"; id: string }
  | { kind: "chat"; id: string }
  | { kind: "request"; id: string }
  | { kind: "levelup"; id: string }
  | { kind: "reaction"; r: Reaction }
  | { kind: "creator"; editId?: string }
  | { kind: "action"; action: string; charId?: string }
  | null;

const TABS: [string, string, string][] = [
  ["map", "island", "小岛"], ["residents", "residents", "居民"], ["actions", "sparkle", "行动"], ["news", "news", "日报"], ["chronicle", "book", "回忆"],
];
const TOD_ICON = { dawn: "dawn", day: "sun", dusk: "dusk", night: "moon" };

function useMuted() {
  const [m, setM] = useState(isMuted());
  useEffect(() => onMute(() => setM(isMuted())), []);
  return m;
}

export function App() {
  const st = useGame();
  const err = useError();
  const [tab, setTab] = useState("map");
  const [modal, setModal] = useState<Modal>(null);
  const [scene, setScene] = useState<string | null>(null);
  const [toasts, setToasts] = useState<(Toast & { until: number })[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const muted = useMuted();

  useEffect(() => { startPolling(); }, []);
  useEffect(() => {
    return onUi((e) => {
      switch (e.type) {
        case "openChar": setModal({ kind: "char", id: e.id }); break;
        case "openChat": setModal({ kind: "chat", id: e.id }); break;
        case "openRequest": setModal({ kind: "request", id: e.id }); break;
        case "openLevelUp": setModal({ kind: "levelup", id: e.id }); break;
        case "openCreator": setModal({ kind: "creator", editId: e.editId }); break;
        case "openAction": setModal({ kind: "action", action: e.action, charId: e.charId }); break;
        case "openScene": setModal(null); setScene(e.id); break;
        case "tab": setModal(null); setTab(e.tab); break;
        case "flash": setFlash(e.text); setTimeout(() => setFlash(null), 3000); break;
      }
    });
  }, []);

  // toasts
  const is = st?.island;
  useEffect(() => {
    if (!is) return;
    const now = absOf(is);
    if (!seen.current) {
      seen.current = new Set(is.toasts.filter((t) => now - t.at > 3).map((t) => t.id));
    }
    const fresh = is.toasts.filter((t) => !seen.current!.has(t.id));
    if (!fresh.length) return;
    fresh.forEach((t) => seen.current!.add(t.id));
    const until = Date.now() + 6000;
    setToasts((old) => [...old.filter((t) => t.until > Date.now()), ...fresh.map((t) => ({ ...t, until }))].slice(-3));
    const k = fresh[fresh.length - 1].kind;
    if (k === "scene") sfx.alert();
    else if (k === "news") sfx.news();
    else if (k === "levelup") sfx.levelup();
    else sfx.pop();
  }, [is?.toasts]);
  useEffect(() => {
    const t = setInterval(() => setToasts((old) => (old.some((x) => x.until <= Date.now()) ? old.filter((x) => x.until > Date.now()) : old)), 500);
    return () => clearInterval(t);
  }, []);

  if (!st) {
    return (
      <div className="onboard center" style={{ flexDirection: "column", gap: 12 }}>
        <div className="logo">叽喳岛</div>
        <div style={{ fontWeight: 800 }}>{err ? <><Icon name="dizzy" /> {err}</> : <span className="loading-dots">正在划船上岛</span>}</div>
        {err && <button className="btn" onClick={() => refresh()}>重试</button>}
      </div>
    );
  }
  if (!st.island.onboarded) return <Onboarding />;
  const I = st.island;
  const tod = timeOfDay(I.minute);
  const unreadNews = I.news.filter((n) => n.status === "ready" && !n.read).length;
  const live = I.scenes.filter((s) => s.status === "live");
  const close = () => setModal(null);
  const onReaction = (r: Reaction) => setModal({ kind: "reaction", r });

  const clickToast = (t: Toast) => {
    setToasts((old) => old.filter((x) => x.id !== t.id));
    if (t.loc) { setTab("map"); setTimeout(() => ui({ type: "focusLoc", loc: t.loc! }), 50); }
    if (t.sceneId && I.scenes.some((s) => s.id === t.sceneId && (s.status === "live" || s.status === "done"))) setScene(t.sceneId);
    else if (t.kind === "news") setTab("news");
    else if (t.kind === "levelup" && t.charId && I.pendingLevelUps.includes(t.charId)) setModal({ kind: "levelup", id: t.charId });
    else if (t.charId) setModal({ kind: "char", id: t.charId });
  };

  return (
    <div className="app">
      <div className="topbar">
        <div className="title grow">{I.name}</div>
        <span className="stat clock"><Icon name={TOD_ICON[tod]} /> 第{I.day}天 {fmtTime(I.minute)}{I.paused && <Icon name="pause" size="1em" />}</span>
        <span className="stat" title="体力：用于岛主行动"><Icon name="bolt" />{I.energy}</span>
        <span className="stat" title="金币"><Icon name="coin" />{I.money}</span>
        <button className="btn icon-btn" onClick={() => setMuted(!muted)} title="声音"><Icon name={muted ? "mute" : "speaker"} size={22} /></button>
      </div>
      <div className="main">
        {tab === "map" && <IslandMap is={I} />}
        {tab === "residents" && <Residents is={I} />}
        {tab === "actions" && <Actions is={I} />}
        {tab === "news" && <News is={I} />}
        {tab === "chronicle" && <Chronicle is={I} />}
        <div className="toasts">
          {tab === "map" && live.filter((s) => !s.watched).slice(0, 2).map((s) => (
            <div key={s.id} className="toast scene" onClick={() => { sfx.open(); setScene(s.id); }}>
              <Icon name="alert" size={26} />
              <span className="grow">{s.teaser || "岛上发生了点什么……"}</span>
              <span className="btn small primary">去看看</span>
            </div>
          ))}
          {tab === "map" && I.scenes.filter((s) => s.source !== "director" && (s.status === "queued" || s.status === "generating")).slice(0, 1).map((s) => (
            <div key={s.id} className="toast" style={{ background: "#efe9ff" }}>
              <Icon name="pencil" size={22} /><span className="grow loading-dots">编剧正在赶稿：{s.teaser}</span>
            </div>
          ))}
          {toasts.filter((t) => !(t.kind === "scene" && live.some((s) => s.id === t.sceneId && !s.watched && tab === "map"))).map((t) => (
            <div key={t.id} className={cx("toast", t.kind)} onClick={() => clickToast(t)}>{rich(t.text, "1.35em")}</div>
          ))}
          {flash && <div className="toast" style={{ background: "#fde6e9" }}>{rich(flash)}</div>}
        </div>
      </div>
      <div className="nav">
        {TABS.map(([k, ico, label]) => (
          <button key={k} className={cx(tab === k && "on")} onClick={() => { sfx.tap(); setTab(k); }}>
            <span className="ico"><Icon name={ico} size={26} /></span>
            {label}
            {k === "news" && unreadNews > 0 && <span className="badge">{unreadNews}</span>}
            {k === "map" && live.filter((s) => !s.watched).length > 0 && <span className="badge">!</span>}
          </button>
        ))}
      </div>

      {modal?.kind === "char" && <CharacterPanel is={I} charId={modal.id} onClose={close} onReaction={onReaction} />}
      {modal?.kind === "chat" && <ChatSheet is={I} charId={modal.id} onClose={close} />}
      {modal?.kind === "request" && <RequestModal is={I} reqId={modal.id} onClose={close} onReaction={onReaction} />}
      {modal?.kind === "levelup" && <LevelUpModal is={I} charId={modal.id} onClose={close} onReaction={onReaction} />}
      {modal?.kind === "reaction" && <ReactionView is={I} r={modal.r} onClose={close} />}
      {modal?.kind === "creator" && <Creator is={I} editId={modal.editId} onClose={close} onCreated={(id) => setModal({ kind: "char", id })} />}
      {modal?.kind === "action" && <ActionModal is={I} action={modal.action} charId={modal.charId} onClose={close} onScene={() => {}} />}
      {scene && <Theater is={I} sceneId={scene} onClose={() => setScene(null)} />}
    </div>
  );
}

