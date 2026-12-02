import { forwardRef } from "react";
import { toPng } from "html-to-image";
import type { Character, Line, LocationId } from "../../shared/types";
import { Avatar } from "../art/Avatar";
import { Backdrop } from "../art/Backdrops";
import { Icon } from "../art/Icons";

interface Props {
  islandName: string; title: string; blurb: string; lines: Line[]; cast: Character[];
  loc: LocationId | "dream"; tod: "dawn" | "day" | "dusk" | "night"; day: number;
}

function pickPanels(lines: Line[]): Line[] {
  const spoken = lines.filter((l) => l.speaker !== "narrator");
  if (spoken.length <= 4) return spoken.length ? spoken : lines.slice(0, 4);
  return [spoken[0], spoken[1], spoken[spoken.length - 2], spoken[spoken.length - 1]];
}

export const ShareCard = forwardRef<HTMLDivElement, Props>(function ShareCard(p, ref) {
  const panels = pickPanels(p.lines);
  return (
    <div ref={ref} className="share-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <div style={{ fontWeight: 900, fontSize: 20 }}><Icon name="clapper" /> {p.title}</div>
        <div style={{ fontSize: 12, color: "#7a6a64", fontWeight: 700 }}>{p.islandName} · 第{p.day}天</div>
      </div>
      <div className="comic">
        {panels.map((l, i) => {
          const c = p.cast.find((x) => x.id === l.speaker);
          return (
            <div key={i} className="panel">
              <Backdrop className="bg" loc={p.loc} tod={p.tod} />
              <div className={c ? "bub" : "bub narr"}>{c ? <b>{c.name}：</b> : null}{l.text}</div>
              {c && (
                <div className="who-av">
                  <Avatar look={c.look} emotion={l.emotion} size={92} idle={false} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {p.blurb && <div style={{ marginTop: 10, fontWeight: 800, fontSize: 14 }}><Icon name="pin" /> {p.blurb}</div>}
      <div style={{ marginTop: 6, fontSize: 11, color: "#a0918a", textAlign: "right" }}>叽喳岛 Chirp Isle · AI 小岛日常</div>
    </div>
  );
});

export async function exportShare(node: HTMLElement, title: string) {
  const url = await toPng(node, { pixelRatio: 2, skipFonts: true, cacheBust: true, backgroundColor: "#fffdf7" });
  const a = document.createElement("a");
  a.href = url;
  a.download = `叽喳岛-${title}.png`;
  a.click();
}
