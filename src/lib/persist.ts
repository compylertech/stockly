// Browser persistence. Everything that touches localStorage is here.
import { STATE_VERSION, type WorkspaceState } from "./domain";
import { migrate } from "./migrate";
import { DEMO_WORKSPACES, SAMPLE_REVISION, buildWorkspace, type WorkspaceRef } from "../templates";

const INDEX_KEY = "stockly-index-v2";
const LAST_KEY = "stockly-last-ws";
const stateKey = (id: string) => `stockly-ws-v4-${id}`;

/** Keeps the session working when storage is blocked or full. */
const memory = new Map<string, WorkspaceState>();

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage blocked or full: the in-memory copy still serves this tab.
    return false;
  }
}

export function loadIndex(): WorkspaceRef[] {
  const index = read<WorkspaceRef[]>(INDEX_KEY) ?? DEMO_WORKSPACES;
  write(INDEX_KEY, index);
  return index;
}

export const saveIndex = (index: WorkspaceRef[]): void => void write(INDEX_KEY, index);

export const lastWorkspace = (): string => read<string>(LAST_KEY) ?? "";
export const rememberWorkspace = (id: string): void => void write(LAST_KEY, id);

/** Returns false when the browser would not keep the change. */
export function saveState(state: WorkspaceState): boolean {
  memory.set(state.cfg.id, state);
  return write(stateKey(state.cfg.id), state);
}

export type ExternalChange = { kind: "index"; index: WorkspaceRef[] } | { kind: "state"; id: string; state: WorkspaceState | null };

/** What another tab just wrote, if the event is one of ours. */
export function externalChange(e: StorageEvent): ExternalChange | null {
  if (e.key === INDEX_KEY) return { kind: "index", index: loadIndex() };
  const prefix = stateKey("");
  if (!e.key?.startsWith(prefix) || e.key.endsWith(BACKUP)) return null;
  const id = e.key.slice(prefix.length);
  const state = read<WorkspaceState>(e.key);
  return { kind: "state", id, state: state && migrate(state) };
}

const BACKUP = "-backup";

function backUp(id: string): void {
  try {
    const raw = localStorage.getItem(stateKey(id));
    if (raw) localStorage.setItem(stateKey(id) + BACKUP, raw);
  } catch {
    // ignore
  }
}

export function loadState(ref: WorkspaceRef): WorkspaceState {
  const stored = read<WorkspaceState>(stateKey(ref.id)) ?? memory.get(ref.id);
  const demo = DEMO_WORKSPACES.some((d) => d.id === ref.id);
  if (stored && stored.v === STATE_VERSION && !(demo && stored.sampleRev !== SAMPLE_REVISION)) return migrate(stored);

  // Missing, outdated or a demo with newer sample data: rebuild, keeping who was signed in.
  // Anything we can't use is set aside first, so a user's own records are never just discarded.
  if (!demo) backUp(ref.id);
  const fresh = buildWorkspace(ref);
  if (stored?.cur && fresh.users.some((u) => u.id === stored.cur)) fresh.cur = stored.cur;
  saveState(fresh);
  return fresh;
}

export function removeState(id: string): void {
  try {
    localStorage.removeItem(stateKey(id));
  } catch {
    // ignore
  }
  memory.delete(id);
}
