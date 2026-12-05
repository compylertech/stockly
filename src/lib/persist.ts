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

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the in-memory copy still serves this tab.
  }
}

export function loadIndex(): WorkspaceRef[] {
  const index = read<WorkspaceRef[]>(INDEX_KEY) ?? DEMO_WORKSPACES;
  write(INDEX_KEY, index);
  return index;
}

export const saveIndex = (index: WorkspaceRef[]): void => write(INDEX_KEY, index);

export const lastWorkspace = (): string => read<string>(LAST_KEY) ?? "";
export const rememberWorkspace = (id: string): void => write(LAST_KEY, id);

export function saveState(state: WorkspaceState): void {
  write(stateKey(state.cfg.id), state);
  memory.set(state.cfg.id, state);
}

export function loadState(ref: WorkspaceRef): WorkspaceState {
  const stored = read<WorkspaceState>(stateKey(ref.id)) ?? memory.get(ref.id);
  const demo = DEMO_WORKSPACES.some((d) => d.id === ref.id);
  if (stored && stored.v === STATE_VERSION && !(demo && stored.sampleRev !== SAMPLE_REVISION)) return migrate(stored);

  // Missing, outdated or a demo with newer sample data: rebuild, keeping who was signed in.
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
