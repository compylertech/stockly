import { ArrowLeft, ArrowRight, Building2, Globe, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AppSwitcher } from "@stockly/ui";
import { Avatar, Button, Logo, OrgMark, cx } from "../components/ui";
import { activeUsers, roleOf } from "../lib/domain";
import { useStore } from "../lib/store";
import { TEMPLATES } from "../templates";
import { CreateWorkspaceDialog } from "./CreateWorkspaceDialog";

export function SignIn() {
  const { s, openWorkspace } = useStore();
  const { workspaces } = useStore();
  const [creating, setCreating] = useState(false);

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col bg-card px-6 py-8 sm:px-8 lg:px-16">
        <header className="flex items-center justify-between">
          <Logo wordmark />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">Inventory &amp; asset control</span>
            <AppSwitcher />
          </div>
        </header>
        <main className="flex flex-1 items-center py-10">
          <div className="w-full max-w-[460px]">
            {s ? (
              <StaffPicker key={s.cfg.id} />
            ) : (
              <>
                <div className="eyebrow">Welcome</div>
                <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Choose a workspace.</h1>
                <p className="mt-3 text-sm text-muted-foreground">
                  Each organisation runs the same inventory engine with its own wording, locations, roles and rules.
                </p>
                <ul className="mt-8 grid gap-2">
                  {workspaces.map((w) => (
                    <li key={w.id}>
                      <button
                        type="button"
                        onClick={() => openWorkspace(w.id)}
                        className="flex w-full items-center gap-3 rounded-lg border border-border bg-white px-3 py-3 text-left transition-colors hover:border-primary"
                      >
                        <OrgMark short={w.short} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{w.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{TEMPLATES.find((t) => t.key === w.template)?.label} template</span>
                        </span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
                <Button variant="outline" className="mt-4 w-full border-dashed" onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> Create a workspace
                </Button>
                <p className="mt-5 text-center text-sm">
                  <Link to="/server" className="font-medium text-primary-ink underline">
                    Sign in with a staff account
                  </Link>
                </p>
              </>
            )}
          </div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Stockly</span>
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> {(s?.cfg.locale ?? "en-GB").toUpperCase()} · {s?.cfg.timezone ?? "Africa/Accra"}
          </span>
        </footer>
      </div>
      <BrandPanel />
      <CreateWorkspaceDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function StaffPicker() {
  const { s: open, a, leaveWorkspace } = useStore();
  const s = open!;
  const navigate = useNavigate();
  const staff = activeUsers(s);
  const [picked, setPicked] = useState("");
  const selected = staff.some((u) => u.id === picked) ? picked : (staff[1] ?? staff[0])?.id;

  return (
    <>
      <button type="button" onClick={leaveWorkspace} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All workspaces
      </button>
      <div className="flex items-center gap-3">
        <OrgMark short={s.cfg.short} size={40} />
        <div>
          <div className="text-sm font-medium">{s.cfg.name}</div>
          <div className="text-xs text-muted-foreground">{s.cfg.industry}</div>
        </div>
      </div>
      <h1 className="mt-6 font-display text-4xl leading-[1.1] text-foreground">Sign in to your workspace.</h1>
      <p className="mt-3 text-sm text-muted-foreground">Demo sign-in: choose a staff profile. Each role only sees and changes what it's responsible for.</p>
      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!selected) return;
          a.signIn(selected);
          navigate("/app/dashboard");
        }}
      >
        <fieldset>
          <legend className="eyebrow mb-3">Staff profile</legend>
          <div className="grid max-h-[44vh] gap-1.5 overflow-y-auto p-0.5 pr-1">
            {staff.map((u) => (
              <label
                key={u.id}
                className={cx(
                  "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary",
                  selected === u.id ? "border-primary bg-primary-soft" : "border-border bg-white hover:border-[#CBD5E1]",
                )}
              >
                <input type="radio" name="staff" value={u.id} checked={selected === u.id} onChange={() => setPicked(u.id)} className="sr-only" />
                <Avatar name={u.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{u.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {roleOf(s, u.role).label} · {u.dept}
                  </span>
                </span>
                <span
                  aria-hidden
                  className={cx(
                    "h-4 w-4 shrink-0 rounded-full border-2",
                    selected === u.id ? "border-primary bg-primary ring-2 ring-white ring-inset" : "border-[#D0D5DD]",
                  )}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" className="mt-6 h-12 w-full text-[15px]">
          Continue <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
      <div className="mt-8 border-t border-border pt-5 text-xs text-muted-foreground">
        Production sign-in uses individual accounts, with MFA for approvers and administrators.
      </div>
    </>
  );
}

function BrandPanel() {
  const { s, workspaces } = useStore();
  const tiles: [number, string][] = s
    ? [
        [s.items.length + s.ritems.length, "Lines tracked"],
        [s.cfg.spaces.length, s.cfg.labels.spaces],
        [s.assets.length, "Registered assets"],
      ]
    : [
        [workspaces.length, "Workspaces"],
        [TEMPLATES.length, "Industry templates"],
        [1, "Shared engine"],
      ];

  return (
    <div className="relative hidden overflow-hidden bg-primary lg:block">
      <svg className="absolute inset-0 h-full w-full opacity-[0.08]" aria-hidden>
        <defs>
          <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="white" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>
      <div className="relative flex h-full flex-col justify-between p-16 text-primary-foreground">
        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-primary-foreground/70">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {s ? s.cfg.industry : "Inventory & asset control"}
        </div>
        <div className="space-y-8">
          <h2 className="font-display text-5xl leading-[1.05] xl:text-6xl">
            Every item,
            <br />
            in its place.
            <br />
            <span className="italic text-primary-foreground/70">Accounted for.</span>
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-primary-foreground/80">
            {s ? s.cfg.tagline : "One record of what you own, where it is and who touched it, whether that's a hotel, a warehouse or a hospital ward."}
          </p>
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-primary-foreground/15 bg-primary-foreground/10">
            {tiles.map(([value, label]) => (
              <div key={label} className="bg-primary p-4">
                <div className="font-display text-2xl">{value}</div>
                <div className="mt-1 text-[11px] uppercase tracking-wider text-primary-foreground/70">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-primary-foreground/70">
          <Building2 className="h-3.5 w-3.5" /> {TEMPLATES.map((t) => t.label).join(" · ")}
        </div>
      </div>
    </div>
  );
}
