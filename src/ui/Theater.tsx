import { useEffect, useMemo, useRef, useState } from "react";
import type { Character, Emotion, Line, Scene, SceneScript, StageAction, EffectNote } from "../../shared/types";
import { LOC, timeOfDay } from "../../shared/content";
import { Avatar } from "../art/Avatar";
import { Backdrop } from "../art/Backdrops";
import { api, pause, resume, ui, type CState } from "../store";
import { blip, sfx } from "../voice";
import { cx } from "../lib";
import { ShareCard, exportShare } from "./ShareCard";
import { Icon, iconOf, rich } from "../art/Icons";

type Ending = SceneScript["endings"][number];
type Phase = "loading" | "title" | "lines" | "choice" | "resolving" | "result" | "error";

interface ActorState { emotion: Emotion; action: StageAction; key: number }

export function Theater({ is, sceneId, onClose }: { is: CState; sceneId: string; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [err, setErr] = useState("");
  const [scene, setScene] = useState<(Scene & { script: SceneScript }) | null>(null);
  const [replay, setReplay] = useState(false);
  const [queue, setQueue] = useState<Line[]>([]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  const [actors, setActors] = useState<Record<string, ActorState>>({});
  const [ending, setEnding] = useState<Ending | null>(null);
  const [effects, setEffects] = useState<EffectNote[]>([]);
  const [chosenLabel, setChosenLabel] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [sharing, setSharing] = useState(false);
  const afterLines = useRef<() => void>(() => {});
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pause("theater");
    sfx.open();
    return () => resume("theater");
  }, []);

  const cast: Character[] = useMemo(
    () => (scene?.cast ?? []).map((id) => is.characters.find((c) => c.id === id)).filter(Boolean) as Character[],
    [scene, is.characters],
  );

  const start = () => {
    setPhase("loading");
    api<{ replay: boolean; scene: Scene & { script: SceneScript } }>(`/api/scene/${sceneId}/open`)
      .then((r) => {
        setScene(r.scene);
        setReplay(r.replay);
        setActors(Object.fromEntries(r.scene.cast.map((id) => [id, { emotion: "neutral" as Emotion, action: "none" as StageAction, key: 0 }])));
        setPhase("title");
        setTimeout(() => {
          const sc = r.scene;
          if (r.replay) {
            const e = sc.script.endings[0] ?? null;
            const opt = sc.script.choice?.options.find((o) => o.key === sc.chosen);
            setChosenLabel(opt?.label ?? null);
            setEnding(e);
            setEffects(sc.effects ?? []);
            play(sc.script.setup, () => {
              if (e) play(e.lines, () => finish(sc.effects ?? []));
              else finish(sc.effects ?? []);
            });
          } else {
            play(sc.script.setup, () => {
              if (sc.script.choice && sc.script.choice.options.length) setPhase("choice");
              else choose(null);
            });
          }
        }, 1900);
      })
      .catch((e) => {
        setErr(e.message);
        setPhase("error");
      });
  };
  useEffect(start, [sceneId]);

  function play(lines: Line[], then: () => void) {
    if (!lines.length) return then();
    afterLines.current = then;
    setQueue(lines);
    setIdx(0);
    setTyped(0);
    setPhase("lines");
  }

  function finish(eff: EffectNote[]) {
    setPhase("result");
    if (eff.some((e) => e.tone === "big")) sfx.love();
    else if (eff.some((e) => e.tone === "bad") && !eff.some((e) => e.tone === "good")) sfx.bad();
    else sfx.good();
  }

  function choose(option: string | null) {
    setPhase("resolving");
    if (option && scene?.script.choice) setChosenLabel(scene.script.choice.options.find((o) => o.key === option)?.label ?? null);
    api<{ ending?: Ending; effects: EffectNote[] }>(`/api/scene/${sceneId}/choose`, { option })
      .then((r) => {
        setEnding(r.ending ?? null);
        setEffects(r.effects);
        if (r.ending?.lines?.length) play(r.ending.lines, () => finish(r.effects));
        else finish(r.effects);
      })
      .catch((e) => {
        setErr(e.message);
        setPhase("error");
      });
  }

  const line = phase === "lines" ? queue[idx] : undefined;
  const speaker = line && line.speaker !== "narrator" ? cast.find((c) => c.id === line.speaker) : undefined;

  // apply emotion/action when a line starts
  useEffect(() => {
    if (!line) return;
    if (speaker) {
      setActors((a) => ({ ...a, [speaker.id]: { emotion: line.emotion, action: line.action, key: (a[speaker.id]?.key ?? 0) + 1 } }));
      if (line.action === "heart") sfx.love();
      else if (line.action === "anger" || line.action === "shake") sfx.bad();
      else if (line.action === "hop" || line.action === "sparkle") sfx.pop();
    } else if (line.target) {
      const t = cast.find((c) => c.id === line.target);
      if (t) setActors((a) => ({ ...a, [t.id]: { emotion: line.emotion, action: line.action, key: (a[t.id]?.key ?? 0) + 1 } }));
    }
  }, [line, speaker]);

  // typewriter
  useEffect(() => {
    if (!line) return;
    if (typed >= line.text.length) return;
    const speed = speaker ? 26 + (1 - speaker.voice.speed) * 30 : 30;
    const t = setTimeout(() => {
      const ch = line.text[typed];
      if (speaker && typed % 2 === 0) blip(ch, speaker.voice.pitch);
      setTyped(typed + 1);
    }, speed);
    return () => clearTimeout(t);
  }, [line, typed, speaker]);

  // auto advance
  useEffect(() => {
    if (!auto || !line || typed < line.text.length) return;
    const t = setTimeout(advance, 1300 + line.text.length * 35);
    return () => clearTimeout(t);
  }, [auto, line, typed]);

  function advance() {
    if (phase !== "lines" || !line) return;
    if (typed < line.text.length) {
      setTyped(line.text.length);
      return;
    }
    if (idx + 1 < queue.length) {
      setIdx(idx + 1);
      setTyped(0);
    } else {
      setPhase("resolving");
      afterLines.current();
    }
  }
  function skip() {
    if (phase !== "lines") return;
    setPhase("resolving");
    afterLines.current();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        advance();
      } else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const loc = scene ? (scene.template === "dream" ? "dream" : scene.location) : "plaza";
  const tod = scene ? timeOfDay(scene.time % 1440) : "day";
  const n = Math.max(1, cast.length);
  const allLines = scene ? [...scene.script.setup, ...(ending?.lines ?? [])] : [];

  return (
    <div className="theater">
      <div className="stage" onClick={phase === "lines" ? advance : undefined}>
        <Backdrop className="stage-bg" loc={loc} tod={tod} />
        <div className="theater-title">{scene ? (scene.template === "dream" ? <><Icon name="thought" /> 梦境</> : <><Icon name={iconOf(LOC[scene.location].emoji) ?? "pin"} /> {LOC[scene.location].name}</>) : ""}</div>
        <div className="theater-top" onClick={(e) => e.stopPropagation()}>
          {phase === "lines" && (
            <>
              <button className={cx("btn small", auto && "sun")} onClick={() => setAuto(!auto)}><Icon name={auto ? "pause" : "play"} size="1.1em" /> 自动</button>
              <button className="btn small" onClick={skip}><Icon name="skip" size="1.1em" /> 跳过</button>
            </>
          )}
          <button className="btn small" onClick={onClose}>✕</button>
        </div>
        <div className="stage-cast">
          {cast.map((c, i) => {
            const st = actors[c.id] ?? { emotion: "neutral", action: "none", key: 0 };
            const facing: 1 | -1 = n === 1 ? 1 : i < n / 2 ? 1 : -1;
            const speaking = speaker?.id === c.id;
            return (
              <div key={c.id} className={cx("stage-actor", line && (speaking ? "speaking" : "dim"))} style={{ width: `min(${n > 3 ? 23 : n > 2 ? 29 : 36}vw, ${n > 3 ? 180 : 220}px)` }}>
                <Avatar look={c.look} emotion={st.emotion} action={st.action} actionKey={st.key} facing={facing} size={210} style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }} />
                <div className="actor-name">{c.name}</div>
              </div>
            );
          })}
        </div>
        {phase === "title" && scene && (
          <div className="title-card">
            <div className="chip" style={{ background: "#fff" }}>{replay ? <><Icon name="tape" /> 回放</> : scene.important ? <><Icon name="bigstar" /> 大事件</> : <><Icon name="clapper" /> 小剧场</>}</div>
            <h1>{scene.script.title}</h1>
          </div>
        )}
        {phase === "loading" && (
          <div className="title-card"><h1 className="loading-dots">幕布拉开中</h1></div>
        )}
        {phase === "error" && (
          <div className="title-card">
            <h1 style={{ fontSize: 26 }}>{err}</h1>
            <button className="btn" onClick={onClose}>回到小岛</button>
          </div>
        )}
      </div>
      <div style={{ background: "transparent", paddingTop: 8 }}>
        {line && speaker && (
          <div className="dialog" onClick={advance}>
            <div className="who" style={{ background: speaker.look.color }}>{speaker.name}</div>
            {line.text.slice(0, typed)}
            {typed >= line.text.length && <span className="next">▼</span>}
          </div>
        )}
        {line && !speaker && (
          <div className="dialog" onClick={advance} style={{ background: "#fff6c9", fontStyle: "italic" }}>
            <div className="who" style={{ background: "#e8dcff" }}>旁白</div>
            {line.text.slice(0, typed)}
            {typed >= line.text.length && <span className="next">▼</span>}
          </div>
        )}
        {phase === "lines" && chosenLabel && replay && idx === 0 && queue === ending?.lines && (
          <div className="chip" style={{ margin: "0 auto 8px", display: "table" }}>你当时选择了：{chosenLabel}</div>
        )}
        {phase === "choice" && scene?.script.choice && (
          <div className="choice-box">
            <div className="prompt"><Icon name="thought" size="1.4em" /> {scene.script.choice.prompt}</div>
            {scene.script.choice.options.map((o, i) => (
              <button key={o.key} className={cx("btn big block", ["sun", "sky", "mint", "lav"][i % 4])} onClick={() => { sfx.tap(); choose(o.key); }}>{o.label}</button>
            ))}
          </div>
        )}
        {phase === "resolving" && <div className="dialog" style={{ textAlign: "center" }}><span className="loading-dots">命运的齿轮转动中</span></div>}
        {phase === "result" && (
          <div className="card result">
            <div className="display" style={{ fontSize: 22, marginBottom: 6 }}><Icon name="clapper" /> {scene?.script.title}</div>
            {chosenLabel && <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>你的选择：{chosenLabel}</div>}
            {ending?.blurb && <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>{ending.blurb}</div>}
            <div className="col" style={{ gap: 6 }}>
              {effects.map((e, i) => <div key={i} className={cx("effect", e.tone)}>{rich(e.text)}</div>)}
              {!effects.length && <div className="effect">岛上的日子照常继续。</div>}
            </div>
            <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
              <button className="btn primary grow" onClick={onClose}>回到小岛</button>
              <button className="btn" onClick={() => { setChosenLabel(chosenLabel); start(); }}><Icon name="replay" /> 重看</button>
              <button className="btn sun" disabled={sharing} onClick={async () => {
                setSharing(true);
                try { await exportShare(shareRef.current!, scene?.script.title ?? "scene"); } catch (e) { ui({ type: "flash", text: "生成失败：" + (e as Error).message }); }
                setSharing(false);
              }}>{sharing ? "生成中…" : <><Icon name="camera" /> 分享卡</>}</button>
            </div>
          </div>
        )}
      </div>
      {scene && phase === "result" && (
        <div style={{ position: "fixed", left: -10000, top: 0 }}>
          <ShareCard ref={shareRef} islandName={is.name} title={scene.script.title} blurb={ending?.blurb ?? ""} lines={allLines} cast={cast} loc={loc} tod={tod} day={scene.day} />
        </div>
      )}
    </div>
  );
}
