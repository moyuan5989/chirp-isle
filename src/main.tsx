import { createRoot } from "react-dom/client";
import "./styles.css";
import { IconSheet } from "./ui/IconSheet";
import { Gallery } from "./ui/Gallery";
import { App } from "./App";

const q = new URLSearchParams(location.search);
createRoot(document.getElementById("root")!).render(q.has("icons") ? <IconSheet /> : q.has("gallery") ? <Gallery /> : <App />);
