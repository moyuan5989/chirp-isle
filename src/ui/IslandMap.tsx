import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LOC, LOCATIONS, MAP_W, MAP_H } from "../../shared/content";
import type { Character, Request } from "../../shared/types";
import { AvatarG } from "../art/Avatar";
import { IslandArt, NightLights, SIGN_POS, Sky } from "../art/IslandArt";
import { type CState, ui, onUi, api, refresh } from "../store";
import { absOf, moodEmotion } from "../lib";
import { sfx } from "../voice";
import { Icon, SvgIcon, iconOf } from "../art/Icons";

export function nightAmount(minute: number) {
  const h = minute / 60;
  if (h < 5) return 1;
  if (h < 7) return 1 - (h - 5) / 2;
  if (h < 17.5) return 0;
  if (h < 20) return ((h - 17.5) / 2.5) * 0.6;
  if (h < 22) return 0.6 + ((h - 20) / 2) * 0.4;
  return 1;
}
function duskAmount(minute: number) {
  const h = minute / 60;
  const d = Math.max(0, 1 - Math.abs(h - 18.6) / 1.6);
  const a = Math.max(0, 1 - Math.abs(h - 6) / 1.2) * 0.7;
  return Math.max(d, a);
}

const REQ_ICON: Record<string, string> = {
  hungry: "onigiri", bored: "balloon", befriend: "friend", crush: "heart", sad: "drop", makeup: "bandaid", opinion: "question", gift: "gift", levelup: "star",
};
const CHAR_SCALE = 0.62;

interface Placed { c: Character; x: number; y: number }

function placeOf(c: Character): [number, number] {
  const L = LOC[c.location] ?? LOC.plaza;
  const s = L.spots[c.spot % L.spots.length] ?? [0, 0];
  if (c.asleep) {
    const i = c.homeIndex % 7;
    const hx = [-120, -40, 44, 124, -86, 4, 88][i];
    const hy = [20, 6, 14, 24, -56, -64, -54][i];
    return [LOC.homes.x + hx, LOC.homes.y + hy - 6];
  }
  return [L.x + s[0], L.y + s[1]];
}

function MapChar({ p, req, levelUp, speech, onClick, layer }: { p: Placed; req?: Request; levelUp: boolean; speech?: string; onClick: () => void; layer: "body" | "overlay" }) {
  const { c, x, y } = p;
  const prev = useRef<{ x: number; y: number } | null>(null);
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [dur, setDur] = useState(0);
  useLayoutEffect(() => {
    const pv = prev.current;
    prev.current = { x, y };
    if (!pv || (pv.x === x && pv.y === y)) return;
    const dist = Math.hypot(x - pv.x, y - pv.y);
    const d = c.asleep ? 0.8 : Math.min(5, Math.max(1, dist / 110));
    setDur(d);
    setFacing(x < pv.x ? -1 : 1);
    if (c.asleep) return;
    setWalking(true);
    const t = setTimeout(() => setWalking(false), d * 1000);
    return () => clearTimeout(t);
  }, [x, y, c.asleep]);
  const w = 100 * CHAR_SCALE;
  const icon = levelUp ? "star" : req ? REQ_ICON[req.kind] : null;
  const nameW = Math.max(36, c.name.length * 15 + 16);
  if (layer === "overlay") {
    return (
      <g className="map-char" style={{ transform: `translate(${x}px, ${y}px)`, transitionDuration: `${dur}s` }} onClick={onClick}>
        {!c.asleep && icon && !speech && (
          <g className="req-bubble" transform="translate(0 -88)">
            <path d="M-20 -22 h40 a8 8 0 0 1 8 8 v16 a8 8 0 0 1 -8 8 h-14 l-6 8 l-6 -8 h-14 a8 8 0 0 1 -8 -8 v-16 a8 8 0 0 1 8 -8 z" fill="#fff" stroke="#3b2f2f" strokeWidth={2.4} />
            <SvgIcon name={icon} x={0} y={-6} size={26} />
          </g>
        )}
        {!c.asleep && speech && <Speech text={speech} />}
      </g>
    );
  }
  return (
    <g className="map-char" style={{ transform: `translate(${x}px, ${y}px)`, transitionDuration: `${dur}s` }} onClick={onClick}>
      {c.asleep ? (
        <g transform="translate(-18 -60)" pointerEvents="none">
          <text className="fx-zzz" fontSize={22} fontWeight={900} fill="#6b7cc4" stroke="#fff" strokeWidth={3} paintOrder="stroke">Zz</text>
        </g>
      ) : (
        <>
          <g transform={`translate(${-w / 2} ${-102 * CHAR_SCALE}) scale(${CHAR_SCALE})`}>
            <AvatarG look={c.look} emotion={moodEmotion(c)} facing={facing} walking={walking} idle={!walking} />
          </g>
          <g className="name-tag" transform="translate(0 10)">
            <rect x={-nameW / 2} y={-2} width={nameW} height={22} rx={11} />
            <text x={0} y={14} textAnchor="middle">{c.name}</text>
          </g>
        </>
      )}
    </g>
  );
}

function Speech({ text }: { text: string }) {
  const t = text.length > 15 ? text.slice(0, 14) + "…" : text;
  const w = Math.max(50, t.length * 15.5 + 22);
  return (
    <g className="speech" transform="translate(0 -84)">
      <g className="speech-in">
        <rect x={-w / 2} y={-24} width={w} height={32} rx={14} />
        <path d="M-6 7 L0 16 L6 7" fill="#fff" stroke="#3b2f2f" strokeWidth={2} />
        <rect x={-8} y={4} width={16} height={4} fill="#fff" />
        <text x={0} y={-3} textAnchor="middle">{t}</text>
      </g>
    </g>
  );
}

export function IslandMap({ is }: { is: CState }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const [zoom, setZoom] = useState(1);
  const [skipping, setSkipping] = useState(false);
  const centered = useRef(false);
  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const base = box.w < 760 ? box.h / MAP_H : Math.min(box.w / MAP_W, box.h / MAP_H);
  const scale = base * zoom;
  const W = MAP_W * scale, H = MAP_H * scale;
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    if (!centered.current || zoom !== 1) {
      el.scrollLeft = (W - el.clientWidth) / 2;
      el.scrollTop = (H - el.clientHeight) / 2;
      if (box.w > 100) centered.current = true;
    }
  }, [W, H]);

  useEffect(() => onUi((e) => {
    if (e.type !== "focusLoc") return;
    const el = wrap.current, L = LOC[e.loc as keyof typeof LOC];
    if (!el || !L) return;
    // map coords → scroll position (the svg is centred when it's smaller than the box)
    const offX = (Math.max(W, box.w) - W) / 2, offY = (Math.max(H, box.h) - H) / 2;
    el.scrollTo({ left: L.x * scale + offX - el.clientWidth / 2, top: L.y * scale + offY - el.clientHeight / 2, behavior: "smooth" });
  }), [W, H, scale, box.w, box.h]);
  const now = absOf(is);
  const night = nightAmount(is.minute);
  const dusk = duskAmount(is.minute);
  const placed = useMemo(
    () => is.characters.map((c) => { const [x, y] = placeOf(c); return { c, x, y }; }).sort((a, b) => a.y - b.y),
    [is.characters],
  );
  const reqBy = new Map(is.requests.map((r) => [r.charId, r]));
  const speechBy = new Map<string, string>();
  const locTalking = new Set<string>();
  for (const a of [...is.ambient].reverse()) {
    if (now - a.at > 3 || now < a.at) continue;
    const loc = is.characters.find((c) => c.id === a.charId)?.location;
    if (!loc || locTalking.has(loc)) continue; // one bubble per spot so they don't overlap
    locTalking.add(loc);
    speechBy.set(a.charId, a.text);
  }
  const live = is.scenes.filter((s) => s.status === "live");
  const liveCast = new Set(live.flatMap((s) => s.cast));

  const open = (c: Character) => {
    sfx.tap();
    if (is.pendingLevelUps.includes(c.id)) return ui({ type: "openLevelUp", id: c.id });
    const r = reqBy.get(c.id);
    if (r && !c.asleep && !liveCast.has(c.id)) return ui({ type: "openRequest", id: r.id });
    const sc = live.find((s) => s.cast.includes(c.id));
    if (sc) return ui({ type: "openScene", id: sc.id });
    ui({ type: "openChar", id: c.id });
  };

  return (
    <div style={{ position: "absolute", inset: 0 }}>
    <div className="map-wrap" ref={wrap}>
      <svg className="map-svg" width={Math.max(W, box.w)} height={Math.max(H, box.h)} viewBox={`${-(Math.max(W, box.w) - W) / 2 / scale} ${-(Math.max(H, box.h) - H) / 2 / scale} ${Math.max(W, box.w) / scale} ${Math.max(H, box.h) / scale}`}>
        <IslandArt night={night} />
        {LOCATIONS.map((l) => {
          const [sx, sy] = SIGN_POS[l.id];
          const w = l.name.length * 18 + 46;
          return (
            <g key={l.id} className="loc-sign" transform={`translate(${l.x + sx} ${l.y + sy})`}>
              <rect x={-2} y={8} width={4} height={14} fill="#8a5a3a" stroke="none" />
              <rect x={-w / 2} y={-14} width={w} height={26} rx={9} />
              {iconOf(l.emoji) && <SvgIcon name={iconOf(l.emoji)!} x={-w / 2 + 17} y={-1} size={20} />}
              <text x={12} y={6} textAnchor="middle">{l.name}</text>
            </g>
          );
        })}
        {(["body", "overlay"] as const).map((layer) => placed.map((p) => (
          <MapChar
            key={layer + p.c.id}
            layer={layer}
            p={p}
            req={liveCast.has(p.c.id) ? undefined : reqBy.get(p.c.id)}
            levelUp={is.pendingLevelUps.includes(p.c.id)}
            speech={liveCast.has(p.c.id) ? undefined : speechBy.get(p.c.id)}
            onClick={() => open(p.c)}
          />
        )))}
        {live.map((s) => {
          const L = LOC[s.location];
          return (
            <g key={s.id} transform={`translate(${L.x} ${L.y - 40})`} onClick={() => { sfx.open(); ui({ type: "openScene", id: s.id }); }} style={{ cursor: "pointer" }}>
              <circle className="live-ring" r={34} fill="none" stroke="#ff7a6b" strokeWidth={5} />
              <g className="live-marker">
                <circle r={26} fill="#ff7a6b" stroke="#3b2f2f" strokeWidth={3} />
                <text y={11} textAnchor="middle" fontSize={32} fontWeight={900} fill="#fff">!</text>
              </g>
            </g>
          );
        })}
        <rect x={-400} y={-300} width={MAP_W + 800} height={MAP_H + 600} fill="#ff9a5a" opacity={dusk * 0.18} pointerEvents="none" style={{ mixBlendMode: "multiply" }} />
        <rect x={-400} y={-300} width={MAP_W + 800} height={MAP_H + 600} fill="#1b2266" opacity={night * 0.55} pointerEvents="none" style={{ mixBlendMode: "multiply" }} />
        <NightLights night={night} />
        <Sky night={night} />
      </svg>
    </div>
      <div className="zoom-ctl">
        <button className="btn" title="快进到下一件事" disabled={skipping} onClick={async () => {
          sfx.tap();
          setSkipping(true);
          try {
            const r = await api<{ skipped: number }>("/api/skip");
            await refresh();
            ui({ type: "flash", text: r.skipped >= 60 ? `⏭ 快进了 ${Math.floor(r.skipped / 60)} 小时 ${r.skipped % 60} 分钟` : `⏭ 快进了 ${r.skipped} 分钟` });
          } catch (e) { ui({ type: "flash", text: (e as Error).message }); }
          setSkipping(false);
        }}><Icon name="skip" size={22} /></button>
        <button className="btn" onClick={() => setZoom((z) => Math.min(2, +(z + 0.35).toFixed(2)))}>＋</button>
        <button className="btn" onClick={() => setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}>－</button>
      </div>
    </div>
  );
}
