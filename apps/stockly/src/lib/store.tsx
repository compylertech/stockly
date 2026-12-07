import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createActions, type Actions } from "./actions";
import { hasPerm, roleOf, setFormat, type Permission, type User, type WorkspaceState } from "./domain";
import { externalChange, lastWorkspace, loadIndex, loadState, rememberWorkspace, removeState, saveIndex, saveState } from "./persist";
import { newWorkspace, resetToSample, type NewWorkspace } from "./workspace";
import { type WorkspaceRef } from "../templates";
import { serverActions } from "../server/actions";
import { server, type HistoryWindow, type WorkspaceChoice } from "../server/api";
import { needsSetUp, serverState, type ServerState } from "../server/workspace";

/** Set while this tab is signed in to the server, so a reload goes back there. */
const SERVER_FLAG = "stockly-server";
const flagged = () => {
  try {
    return sessionStorage.getItem(SERVER_FLAG) === "1";
  } catch {
    return false;
  }
};
const setFlag = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(SERVER_FLAG, "1");
    else sessionStorage.removeItem(SERVER_FLAG);
  } catch {
    // Without storage a reload simply asks to sign in again.
  }
};

/** Whether the entry screen is in Demo mode: kept across reloads, and across signing out. */
const DEMO_KEY = "stockly-demo";
const demoOn = () => {
  try {
    return localStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false;
  }
};
const rememberDemo = (on: boolean) => {
  try {
    if (on) localStorage.setItem(DEMO_KEY, "1");
    else localStorage.removeItem(DEMO_KEY);
  } catch {
    // Without storage the switch simply starts off again after a reload.
  }
};

type ToastTone = "ok" | "err";

interface Store {
  workspaces: WorkspaceRef[];
  /** The open workspace, if any. */
  s: WorkspaceState | null;
  me: User | null;
  a: Actions;
  openWorkspace(id: string): void;
  leaveWorkspace(): void;
  createWorkspace(input: NewWorkspace): void;
  resetWorkspace(): void;
  deleteWorkspace(): void;
  /** True while the open workspace is the server's. */
  onServer: boolean;
  /** The server's department ids by name. Empty in a demo. */
  departmentIds: Record<string, string>;
  /** The signed-in person's account on the server; null in a demo. */
  account: { id: string; roles: string[]; permissions: string[] } | null;
  /** True while returning to the server after a reload. */
  restoring: boolean;
  /** Open the signed-in person's workspace from the server, unless they first need to set it up. */
  connectServer(): Promise<"open" | "setup">;
  /** Demo mode: the demo workspaces and their staff profiles, instead of signing in to a real one. */
  demo: boolean;
  setDemo(on: boolean): void;
  /** The workspaces the signed-in person belongs to. Empty in a demo. */
  serverWorkspaces: WorkspaceChoice[];
  /** Move to another of their workspaces without signing out. */
  switchWorkspace(code: string): Promise<void>;
  /** How much of the server's history is loaded, against how much there is in the stretch asked for. Null in a demo. */
  history: ServerState["history"] | null;
  historyLoading: boolean;
  /** Load a stretch of history (the movements and audit entries between two instants), or the newest by default with null. */
  loadHistory(window: HistoryWindow | null): Promise<void>;
  /** Load older movements: the window's limit grows, up to the most one read can carry. */
  loadMoreHistory(): Promise<void>;
  toast(text: string, tone?: ToastTone): void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState(loadIndex);
  const [state, setState] = useState<WorkspaceState | null>(() => {
    const last = lastWorkspace();
    const ref = last ? loadIndex().find((w) => w.id === last) : undefined;
    if (!ref) return null;
    const loaded = loadState(ref);
    setFormat(loaded.cfg);
    return loaded;
  });
  const [notice, setNotice] = useState<{ text: string; tone: ToastTone; key: number } | null>(null);

  // Actions read through a ref so two in a row see each other's changes.
  const current = useRef(state);
  current.current = state;

  const show = useCallback((next: WorkspaceState | null) => {
    if (next) setFormat(next.cfg);
    current.current = next;
    setState(next);
  }, []);

  const updateIndex = useCallback((change: (index: WorkspaceRef[]) => WorkspaceRef[]) => {
    setWorkspaces((index) => {
      const next = change(index);
      if (next !== index) saveIndex(next);
      return next;
    });
  }, []);

  const toast = useCallback((text: string, tone: ToastTone = "ok") => {
    const key = Date.now();
    setNotice({ text, tone, key });
    setTimeout(() => setNotice((n) => (n?.key === key ? null : n)), 3800);
  }, []);

  const commit = useCallback(
    (next: WorkspaceState) => {
      current.current = next;
      setState(next);
      if (!saveState(next))
        // After the action's own message, so this is the one left on screen.
        setTimeout(() => toast("This browser couldn't save the change. It will be lost when the tab closes.", "err"));
      // Keep the workspace picker's name and badge in step.
      updateIndex((index) => {
        const entry = index.find((w) => w.id === next.cfg.id);
        if (!entry || (entry.name === next.cfg.name && entry.short === next.cfg.short)) return index;
        return index.map((w) => (w.id === next.cfg.id ? { ...w, name: next.cfg.name, short: next.cfg.short } : w));
      });
    },
    [updateIndex, toast],
  );

  const actions = useMemo(() => createActions(() => current.current!, commit), [commit]);

  // Another tab saved: take its records so this one doesn't write over them.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const change = externalChange(e);
      if (change?.kind === "index") setWorkspaces(change.index);
      const open = current.current;
      if (change?.kind !== "state" || !open || change.id !== open.cfg.id) return;
      // Each tab keeps its own signed-in user.
      show(change.state && { ...change.state, cur: open.cur });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [show]);

  const openWorkspace = useCallback(
    (id: string) => {
      const ref = workspaces.find((w) => w.id === id);
      if (!ref) return;
      show(loadState(ref));
      rememberWorkspace(id);
    },
    [workspaces, show],
  );

  const leaveWorkspace = useCallback(() => {
    if (current.current) saveState({ ...current.current, cur: null });
    show(null);
    rememberWorkspace("");
  }, [show]);

  const createWorkspace = useCallback(
    (input: NewWorkspace) => {
      const { ref, state: created } = newWorkspace(input);
      updateIndex((index) => [...index, ref]);
      saveState(created);
      show(created);
      rememberWorkspace(ref.id);
    },
    [show, updateIndex],
  );

  const resetWorkspace = useCallback(() => {
    const open = current.current;
    const ref = open && workspaces.find((w) => w.id === open.cfg.id);
    if (!open || !ref) return;
    const next = resetToSample(open, ref);
    setFormat(next.cfg);
    commit(next);
  }, [workspaces, commit]);

  const deleteWorkspace = useCallback(() => {
    const open = current.current;
    if (!open) return;
    updateIndex((index) => index.filter((w) => w.id !== open.cfg.id));
    removeState(open.cfg.id);
    show(null);
    rememberWorkspace("");
  }, [show, updateIndex]);

  // The server's records are held here and nowhere else: never written to this browser's storage.
  const [remote, setRemote] = useState<ServerState | null>(null);
  const [restoring, setRestoring] = useState(flagged);
  const latest = useRef(remote);
  latest.current = remote;

  // The stretch of history the screens asked for. It is kept across refreshes, so recording a movement doesn't undo it.
  const window_ = useRef<HistoryWindow>({});
  const [historyLoading, setHistoryLoading] = useState(false);

  const connectServer = useCallback(async () => {
    const data = await server.workspace(window_.current);
    if (needsSetUp(data)) return "setup" as const;
    const next = serverState(data);
    setFormat(next.state.cfg);
    latest.current = next;
    setRemote(next);
    setFlag(true);
    return "open" as const;
  }, []);

  const loadHistory = useCallback(
    async (next: HistoryWindow | null) => {
      const same = JSON.stringify(window_.current) === JSON.stringify(next ?? {});
      if (same) return;
      window_.current = next ?? {};
      setHistoryLoading(true);
      try {
        await connectServer();
      } finally {
        setHistoryLoading(false);
      }
    },
    [connectServer],
  );

  const loadMoreHistory = useCallback(async () => {
    const limit = Math.min((window_.current.limit ?? 2000) + 2000, 50_000);
    await loadHistory({ ...window_.current, limit });
  }, [loadHistory]);

  const switchWorkspace = useCallback(
    async (code: string) => {
      await server.switchTo(code);
      // The history window belonged to the workspace left.
      window_.current = {};
      await connectServer();
    },
    [connectServer],
  );

  const [demo, setDemoState] = useState(demoOn);

  const disconnect = useCallback(() => {
    latest.current = null;
    window_.current = {};
    setRemote(null);
    setFlag(false);
    if (current.current) setFormat(current.current.cfg);
  }, []);

  const remoteActions = useMemo(
    () => serverActions({ current: () => latest.current!, refresh: async () => void (await connectServer()), ended: disconnect }),
    [connectServer, disconnect],
  );

  // Demo mode is off: a demo workspace left open from an earlier visit must not stand in for a sign-in.
  useEffect(() => {
    if (!demoOn() && !flagged() && current.current) leaveWorkspace();
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!flagged()) return;
    connectServer()
      .catch(disconnect)
      .finally(() => setRestoring(false));
  }, [connectServer, disconnect]);

  const s = remote?.state ?? state;
  const me = (s?.cur && s.users.find((u) => u.id === s.cur && u.active !== false)) || null;

  return (
    <StoreContext.Provider
      value={{
        workspaces,
        s,
        me,
        a: remote ? remoteActions : actions,
        openWorkspace,
        // Leaving the server's workspace signs out of it.
        leaveWorkspace: remote ? () => remoteActions.signOut() : leaveWorkspace,
        createWorkspace,
        resetWorkspace,
        deleteWorkspace,
        onServer: !!remote,
        restoring,
        departmentIds: remote?.departmentIds ?? {},
        account: remote?.account ?? null,
        connectServer,
        demo,
        // Switching it off puts any demo selection away; switching it on leaves a real sign-in as it is.
        setDemo: (on: boolean) => {
          rememberDemo(on);
          setDemoState(on);
          if (!on && !remote && current.current) leaveWorkspace();
        },
        serverWorkspaces: remote?.workspaces ?? [],
        switchWorkspace,
        history: remote?.history ?? null,
        historyLoading,
        loadHistory,
        loadMoreHistory,
        toast,
      }}
    >
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex justify-center px-4">
        {notice && (
          <div
            className={`pointer-events-auto max-w-md rounded-lg border px-4 py-3 text-sm ${
              notice.tone === "ok" ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]" : "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]"
            }`}
          >
            {notice.text}
          </div>
        )}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreProvider missing");
  return store;
}

/** The open workspace and signed-in user. Only for pages behind the route guard. */
export function useWs() {
  const store = useStore();
  const s = store.s!;
  const me = store.me!;
  return {
    s,
    me,
    a: store.a,
    toast: store.toast,
    L: s.cfg.labels,
    can: (perm: Permission) => hasPerm(s, me, perm),
    role: roleOf(s, me.role),
  };
}
