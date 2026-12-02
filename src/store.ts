import { useSyncExternalStore } from "react";
import type { ClientState, Island, Character, Scene } from "../shared/types";

export type CState = ClientState["island"];
export type CScene = Omit<Scene, "script"> & { title?: string };

let state: ClientState | null = null;
let error: string | null = null;
const listeners = new Set<() => void>();
const pauseReasons = new Set<string>();
let polling = false;

function emit() {
  for (const l of listeners) l();
}

export async function api<T = any>(path: string, body: unknown = {}, method = "POST"): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify({ paused: pauseReasons.size > 0, ...(body as object) }),
    credentials: "same-origin",
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    throw new Error(`服务器开小差了（${res.status}）`);
  }
  if (!res.ok || data?.ok === false) throw new Error(data?.error || `请求失败（${res.status}）`);
  if (data?.island) setState(data as ClientState);
  else if (data?.state?.island) setState(data.state as ClientState);
  return data as T;
}

export function setState(s: ClientState) {
  state = s;
  error = null;
  emit();
}

export async function refresh() {
  try {
    await api("/api/state");
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    emit();
  }
}

export function startPolling() {
  if (polling) return;
  polling = true;
  const loop = async () => {
    if (document.visibilityState === "visible") await refresh();
    setTimeout(loop, 1000);
  };
  loop();
}

export function pause(reason: string) {
  pauseReasons.add(reason);
}
export function resume(reason: string) {
  pauseReasons.delete(reason);
}

export function useGame() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
export function useError() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => error,
  );
}

export const absMin = (is: Pick<Island, "day" | "minute">) => is.day * 1440 + is.minute;
export function charById(is: CState | undefined | null, id: string): Character | undefined {
  return is?.characters.find((c) => c.id === id);
}

// tiny UI event bus for cross-component navigation
type UiEvent =
  | { type: "openChar"; id: string }
  | { type: "openScene"; id: string }
  | { type: "openRequest"; id: string }
  | { type: "openLevelUp"; id: string }
  | { type: "tab"; tab: string }
  | { type: "openCreator"; editId?: string }
  | { type: "openAction"; action: string; charId?: string }
  | { type: "openChat"; id: string }
  | { type: "flash"; text: string }
  | { type: "focusLoc"; loc: string };
const uiListeners = new Set<(e: UiEvent) => void>();
export function ui(e: UiEvent) {
  for (const l of uiListeners) l(e);
}
export function onUi(l: (e: UiEvent) => void) {
  uiListeners.add(l);
  return () => { uiListeners.delete(l); };
}
