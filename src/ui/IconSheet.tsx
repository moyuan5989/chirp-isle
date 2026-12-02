import { ICONS, Icon } from "../art/Icons";

export function IconSheet() {
  return (
    <div style={{ padding: 16, background: "#fff6e6", minHeight: "100vh", display: "grid", gridTemplateColumns: "repeat(auto-fill, 96px)", gap: 10 }}>
      {Object.keys(ICONS).map((k) => (
        <div key={k} style={{ textAlign: "center", fontSize: 11, background: "#fffdf7", border: "2px solid #ecd9bf", borderRadius: 12, padding: 6 }}>
          <Icon name={k} size={56} />
          <div><Icon name={k} size={20} /> <Icon name={k} size={14} /></div>
          <div>{k}</div>
        </div>
      ))}
    </div>
  );
}
