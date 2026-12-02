import { Avatar } from "../art/Avatar";
import { PRESETS } from "../../shared/presets";
import { EMOTIONS } from "../../shared/content";

export function Gallery() {
  return (
    <div style={{ padding: 16, background: "#fff6e6", minHeight: "100%", overflow: "auto", position: "fixed", inset: 0 }}>
      {PRESETS.map((p) => (
        <div key={p.key} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2, marginBottom: 6 }}>
          <b style={{ width: 60 }}>{p.name}</b>
          {EMOTIONS.map((e) => (
            <div key={e} style={{ textAlign: "center", fontSize: 10 }}>
              <Avatar look={p.look} emotion={e} size={70} idle={false} />
              <div>{e}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
