import { ArrowLeft, ArrowRight, Building2, Globe, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppSwitcher, appsFor, landingOf, setFavicon, setSuiteIdentity } from "@stockly/ui";
import { ForgotPassword } from "../server/ForgotPassword";
import { Avatar, Button, Field, FormError, Input, Logo, Notice, OrgMark, cx } from "../components/ui";
import { activeUsers, roleOf } from "../lib/domain";
import { useStore } from "../lib/store";
import { TEMPLATES } from "../templates";
import { server, type Me, type ServerError, type WorkspaceChoice } from "../server/api";
import { SetupWorkspace } from "../server/SetupWorkspace";
import { CreateWorkspaceDialog } from "./CreateWorkspaceDialog";

export function SignIn() {
  const { s, demo } = useStore();
  // Everything below the logo is the person's way in. A real sign-in never shows a demo workspace's numbers or footer.
  const showing = demo ? s : null;

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col bg-card px-6 py-8 sm:px-8 lg:px-16">
        <header className="flex items-center justify-between">
          <Logo wordmark />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">Inventory &amp; asset control</span>
            {/* Demo mode switch, hidden in production: <DemoSwitch /> */}
            <AppSwitcher />
          </div>
        </header>
        <main className="flex flex-1 items-center py-10">
          <div className="w-full max-w-[460px]">{demo ? s ? <StaffPicker key={s.cfg.id} /> : <TemplatePicker /> : <RealSignIn />}</div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Stockly</span>
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> {(showing?.cfg.locale ?? "en-GB").toUpperCase()} · {showing?.cfg.timezone ?? "Africa/Accra"}
          </span>
        </footer>
      </div>
      <BrandPanel />
    </div>
  );
}

// The Demo mode switch is commented out for production. To bring it back, restore this and the <DemoSwitch /> line in the header.
// /** Demo mode: the demo workspaces and their staff profiles, in place of signing in. Off by default, and remembered. */
// function DemoSwitch() {
//   const { demo, setDemo } = useStore();
//   return (
//     <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
//       <span>Demo mode</span>
//       <button
//         type="button"
//         role="switch"
//         aria-checked={demo}
//         aria-label="Demo mode"
//         onClick={() => setDemo(!demo)}
//         className={cx(
//           "relative h-6 w-11 shrink-0 rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-primary",
//           demo ? "border-primary bg-primary" : "border-[#D0D5DD] bg-[#EAECF0]",
//         )}
//       >
//         <span aria-hidden className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", demo ? "left-[22px]" : "left-0.5")} />
//       </button>
//     </label>
//   );
// }

/** Demo step 1: the template decides the workspace. */
function TemplatePicker() {
  const { workspaces, openWorkspace } = useStore();
  const [creating, setCreating] = useState(false);
  const card = (w: (typeof workspaces)[number], label: string) => (
    <li key={w.id}>
      <button
        type="button"
        onClick={() => openWorkspace(w.id)}
        className="flex w-full items-center gap-3 rounded-lg border border-border bg-white px-3 py-3 text-left transition-colors hover:border-primary"
      >
        <OrgMark short={w.short} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{w.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{label} template</span>
        </span>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
      </button>
    </li>
  );
  // The two templates, each with its demo workspace; any other demo workspace someone made is listed after them.
  const seeded = TEMPLATES.map((t) => workspaces.find((w) => w.template === t.key)).filter((w): w is (typeof workspaces)[number] => !!w);
  const made = workspaces.filter((w) => !seeded.includes(w));
  return (
    <>
      <div className="eyebrow">Demo mode</div>
      <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Choose a template.</h1>
      <p className="mt-3 text-sm text-muted-foreground">Each organisation runs the same inventory engine with its own wording, locations, roles and rules.</p>
      <ul className="mt-8 grid gap-2">
        {seeded.map((w) => card(w, TEMPLATES.find((t) => t.key === w.template)?.label ?? ""))}
        {made.map((w) => card(w, TEMPLATES.find((t) => t.key === w.template)?.label ?? ""))}
      </ul>
      <Button variant="outline" className="mt-4 w-full border-dashed" onClick={() => setCreating(true)}>
        <Plus className="h-4 w-4" /> Create a workspace
      </Button>
      <CreateWorkspaceDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

type Entry = "form" | "pick" | "empty" | "setup";

/** Signing in with a real account: the form, then (only if the person belongs to more than one) which workspace, then in. */
function RealSignIn() {
  const { connectServer, onServer, serverWorkspaces, switchWorkspace } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const switching = params.get("switch") === "1";
  const [stage, setStage] = useState<Entry>("form");
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // "Keep me signed in on this device": a longer stay, for a device that is the person's own.
  const [remember, setRemember] = useState(false);
  const [choices, setChoices] = useState<WorkspaceChoice[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // Asking for a link to choose a new password: from the link on this form, or from POS or an expired link (?forgot=1).
  const [forgot, setForgot] = useState(params.get("forgot") === "1");
  const [explaining, setExplaining] = useState(false);
  // Sent here to ask for a link (from POS, or an expired one) while this screen is already open.
  const asked = params.get("forgot") === "1";
  useEffect(() => {
    if (asked) setForgot(true);
  }, [asked]);

  // Signed in here, to Stockly, if the person may use it; otherwise to the first app they may use. Only Stockly itself needs its workspace opened here.
  const enter = (known?: Me) =>
    (known ? Promise.resolve(known) : server.me().catch(() => undefined)).then((me) => {
      const mine = me ? appsFor(me) : [];
      const first = mine.includes("stockly") ? "stockly" : mine[0];
      if (first && first !== "stockly") return void window.location.assign("/" + landingOf(first));
      return connectServer().then((result) => {
        if (result === "open") return navigate("/app/dashboard");
        setStage("setup");
        setChecking(false);
      });
    });

  useEffect(() => {
    document.title = "Sign in · Stockly";
    setFavicon("stockly");
    // Nobody is signed in here: the app switcher must not still name the organisation of whoever was.
    setSuiteIdentity({});
    // Already signed in (the cookie outlives the tab): straight in, or to the picker when they came to switch.
    server
      .me()
      .then(async () => {
        if (!switching) return enter();
        const held = await server.workspaces();
        setChoices(held.workspaces);
        setStage("pick");
        setChecking(false);
      })
      .catch((e: ServerError) => {
        if (e.code !== "SIGNED_OUT") setNote(e.message);
        setChecking(false);
      });
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (organisation?: string) => {
    setBusy(true);
    setError("");
    server
      .signIn(email.trim(), password, organisation, remember)
      .then((result) => {
        if ("choose" in result) {
          setChoices(result.choose);
          setStage(result.choose.length ? "pick" : "empty");
          setBusy(false);
          return;
        }
        return enter(result);
      })
      .catch((failure: ServerError) => {
        setError(failure.message);
        setPassword("");
        setStage("form");
        setBusy(false);
      });
  };

  const back = () => {
    setStage("form");
    setChoices([]);
    setPassword("");
    setError("");
  };

  if (checking)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Checking your sign-in…
      </p>
    );

  if (stage === "setup") {
    return (
      <SetupWorkspace
        // Not `enter` itself: it would be handed whatever the form passes, and take that for the signed-in person.
        onDone={() => enter()}
        onCancel={() => {
          void server.signOut().catch(() => {});
          back();
        }}
      />
    );
  }

  if (stage === "empty") {
    return (
      <section aria-label="No workspaces">
        <div className="eyebrow">Welcome</div>
        <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">No workspace yet.</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          You haven't been added to a workspace yet. Ask the person who runs your organisation's Stockly to add you, then sign in again.
        </p>
        <Button variant="outline" className="mt-6" onClick={back}>
          Use a different account
        </Button>
      </section>
    );
  }

  if (stage === "pick") {
    const list = switching || onServer ? (choices.length ? choices : serverWorkspaces) : choices;
    // Only a person who administers a workspace may start another.
    const canCreate = list.some((w) => w.role === "Administrator");
    return (
      <section aria-label="Choose a workspace">
        <div className="eyebrow">Welcome</div>
        <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Choose a workspace.</h1>
        <p className="mt-3 text-sm text-muted-foreground">You belong to more than one. Your role is shown on each.</p>
        <ul className="mt-8 grid gap-2">
          {list.map((w) => (
            <li key={w.code}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!password) {
                    // Switching, signed in: no password is needed.
                    setBusy(true);
                    // An organisation with only Tickets has no Stockly workspace to open: sign in to it and go to Tickets.
                    if (w.modules && !w.modules.includes("STOCKLY") && !w.modules.includes("POS"))
                      return void server
                        .switchTo(w.code)
                        .then(() => window.location.assign("/" + landingOf("tickets")))
                        .catch((failure: ServerError) => (setError(failure.message), setBusy(false)));
                    switchWorkspace(w.code)
                      .then(() => navigate("/app/dashboard"))
                      .catch((failure: ServerError) => (setError(failure.message), setBusy(false)));
                  } else submit(w.code);
                }}
                className="flex w-full items-center gap-3 rounded-lg border border-border bg-white px-3 py-3 text-left transition-colors hover:border-primary"
              >
                <OrgMark short={w.name.slice(0, 2).toUpperCase()} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{w.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[TEMPLATES.find((t) => t.key === w.template)?.label, w.role].filter(Boolean).join(" · ")}
                    {w.active ? " · open now" : ""}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
        <FormError>{error}</FormError>
        {canCreate && (
          <>
            <Button variant="outline" className="mt-4 w-full border-dashed" onClick={() => setExplaining((on) => !on)}>
              <Plus className="h-4 w-4" /> Create a workspace
            </Button>
            {explaining && (
              <p role="note" className="mt-2 text-xs text-muted-foreground">
                A new workspace is set up through the platform's organisation sign-up, which needs the organisation's registration details. Ask the platform
                team to start one for you.
              </p>
            )}
          </>
        )}
        {!switching && (
          <Button variant="ghost" size="sm" className="mt-3" onClick={back}>
            Use a different account
          </Button>
        )}
      </section>
    );
  }

  if (forgot) return <ForgotPassword email={email} onBack={() => setForgot(false)} />;

  return (
    <>
      <div className="eyebrow">Welcome</div>
      <h1 className="mt-3 font-display text-4xl leading-[1.1] text-foreground">Sign in to Stockly.</h1>
      <p className="mt-3 text-sm text-muted-foreground">Use your staff account. You'll only see and change what your role is responsible for.</p>
      {note && (
        <div className="mt-4">
          <Notice tone="warning">{note}</Notice>
        </div>
      )}
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Email or username" htmlFor="sign-in-email">
          <Input id="sign-in-email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="sign-in-password">
          <Input
            id="sign-in-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-border" />
          Keep me signed in on this device
        </label>
        <FormError>{error}</FormError>
        <Button type="submit" className="h-12 w-full text-[15px]" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <button type="button" onClick={() => setForgot(true)} className="font-medium text-primary-ink underline">
          Forgot password?
        </button>
      </p>
    </>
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
        <ArrowLeft className="h-4 w-4" /> Back to templates
      </button>
      <div className="flex items-center gap-3">
        <OrgMark short={s.cfg.short} size={40} />
        <div>
          <div className="text-sm font-medium">{s.cfg.name}</div>
          <div className="text-xs text-muted-foreground">{s.cfg.industry}</div>
        </div>
      </div>
      <h1 className="mt-6 font-display text-4xl leading-[1.1] text-foreground">Sign in to your workspace.</h1>
      <p className="mt-3 text-sm text-muted-foreground">Choose a staff profile. Each role only sees and changes what it's responsible for.</p>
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
  const { s: open, workspaces, demo } = useStore();
  // A demo template, once chosen, speaks for itself; everything else gets the generic panel.
  const s = demo ? open : null;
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
    <aside aria-label="About Stockly" className="relative hidden overflow-hidden bg-primary lg:block">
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
    </aside>
  );
}
