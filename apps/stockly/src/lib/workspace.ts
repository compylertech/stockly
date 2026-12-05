// Building and resetting workspaces. No React, so it can be tested directly.
import { slug, type Modules, type TemplateKey, type WorkspaceState } from "./domain";
import { buildWorkspace, type WorkspaceRef } from "../templates";

export interface NewWorkspace {
  name: string;
  short: string;
  template: TemplateKey;
  currency: string;
  timezone: string;
  modules: Modules;
  start: "empty" | "sample";
  adminName: string;
  adminEmail: string;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("");

export function newWorkspace(input: NewWorkspace): { ref: WorkspaceRef; state: WorkspaceState } {
  const ref: WorkspaceRef = {
    id: slug(input.name).slice(0, 24) + "-" + Math.random().toString(36).slice(2, 6),
    name: input.name.trim(),
    short: (input.short.trim() || initials(input.name)).toUpperCase().slice(0, 3) || "WS",
    template: input.template,
  };
  const state = buildWorkspace(ref);
  Object.assign(state.cfg, { currency: input.currency, timezone: input.timezone, modules: input.modules });

  const adminRole = state.cfg.roles.find((r) => r.perms.includes("settings.manage"))!;
  const owner = {
    id: "u-owner",
    name: input.adminName.trim(),
    role: adminRole.key,
    dept: "Administration",
    email: input.adminEmail.trim() || undefined,
    active: true,
  };

  if (input.start === "empty") {
    Object.assign(state, { items: [], rtypes: [], ritems: [], recipes: [], assets: [], mv: [], revents: [], insp: [], inc: [], counts: [], audit: [] });
    state.cfg.spaces = [];
    state.users = [owner];
  } else {
    state.users = [owner, ...state.users.filter((u) => u.role !== adminRole.key)];
  }
  state.cur = owner.id;
  state.audit.push({
    ts: Date.now(),
    actor: owner.id,
    action: "Workspace created",
    detail: `${ref.name} from the ${input.template} template (${input.start === "empty" ? "empty" : "sample data"})`,
  });
  return { ref, state };
}

/** Replace a workspace's records with fresh sample data, keeping its identity and the signed-in user. */
export function resetToSample(current: WorkspaceState, ref: WorkspaceRef): WorkspaceState {
  const fresh = buildWorkspace(ref);
  const { name, short, currency, timezone, locale } = current.cfg;
  Object.assign(fresh.cfg, { name, short, currency, timezone, locale });
  const me = current.users.find((u) => u.id === current.cur);
  if (me && !fresh.users.some((u) => u.id === me.id))
    fresh.users.unshift({ ...me, role: fresh.cfg.roles.find((r) => r.perms.includes("settings.manage"))!.key });
  fresh.cur = current.cur;
  return fresh;
}
