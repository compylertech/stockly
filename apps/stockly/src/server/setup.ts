// What a template gives a new organisation on the server. The server decides what each ability allows.
import { type OrgConfig, type TemplateKey } from "../lib/domain";
import { TEMPLATES } from "../templates";
import { type WorkspaceSetup } from "./api";

export interface SetupForm {
  name: string;
  short: string;
  template: TemplateKey;
  currency: string;
  timezone: string;
}

// Building a template also builds its sample data, so each is built once.
const built = new Map<TemplateKey, OrgConfig>();
function configOf(key: TemplateKey): OrgConfig {
  const cfg = built.get(key) ?? TEMPLATES.find((t) => t.key === key)!.build("setup", "Setup", "ST").cfg;
  built.set(key, cfg);
  return cfg;
}

export function setupFrom(form: SetupForm): WorkspaceSetup {
  const cfg = configOf(form.template);
  const initials = form.name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("");
  return {
    name: form.name.trim(),
    shortName: (form.short.trim() || initials).slice(0, 3).toUpperCase(),
    template: form.template,
    currency: form.currency,
    timezone: form.timezone,
    departments: cfg.departments,
    stores: cfg.locations.map((l) => l.name),
    roles: cfg.roles.map((r) => ({ key: r.key, label: r.label, abilities: r.perms })),
    linenStates: cfg.modules.reusables ? cfg.reusableStates.map((x) => ({ key: x.key, home: !!x.home, writeOff: !!x.writeOff, issued: !!x.issued })) : [],
  };
}
