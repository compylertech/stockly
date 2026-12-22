// global imports
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

// local imports
import type { AdminCollection, CollectionLaunch, LaunchMode, LaunchPhase, SaveLaunchRequest, Subscriber } from "../types";
import { ADMIN } from "../model";
import { formatMoney } from "../shared";
import {
    cancelLaunch, createLaunch, deleteLaunch, fetchCollections, fetchLaunches, fetchSubscribers, launchNow, sendLaunchEmail, testLaunchEmail, updateLaunch,
    UnauthorizedError, withRetry,
} from "../api";
import { useAdminData } from "../data";
import { Card, Drawer, Empty, Notice, PageHead, StatePill, Td, Th, btn, btnDanger, btnSolid, fmtDate, inputCls, linkBtn } from "../ui";

const pad = (n: number) => String(n).padStart(2, "0");
/** An ISO instant as the local "2026-12-25T09:00" a date-time field works with. */
const toLocal = (iso: string | null | undefined) => { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");
const inDays = (days: number, hour = 9) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return toLocal(d.toISOString()); };

const PHASE: Record<LaunchPhase, { label: string; color: string }> = {
    SCHEDULED: { label: "Scheduled", color: "#b45309" },
    EARLY_ACCESS: { label: "Early access", color: "#7c3aed" },
    LIVE: { label: "Live", color: "#15803d" },
    CANCELLED: { label: "Cancelled", color: "#6b7280" },
};

interface Form {
    name: string; slug: string; collectionId: string; mode: LaunchMode; earlyAccessAt: string; publicAt: string;
    sendEmail: boolean; emailSubject: string; emailHeading: string; emailBody: string; emailButton: string; featuredProductId: string;
}

const defaultBody = (mode: LaunchMode) => mode === "EARLY_ACCESS"
    ? "Hi {{firstName}},\n\nOur new collection is here, and because you signed up you get to see it before anyone else. Take a look now."
    : "Hi {{firstName}},\n\nOur new collection is here. Take a look and find your favourites.";

const blank = (): Form => ({
    name: "", slug: "", collectionId: "", mode: "EARLY_ACCESS", earlyAccessAt: inDays(1), publicAt: inDays(4),
    sendEmail: true, emailSubject: "", emailHeading: "", emailBody: defaultBody("EARLY_ACCESS"), emailButton: "Shop the collection", featuredProductId: "",
});

const fromLaunch = (l: CollectionLaunch): Form => ({
    name: l.name, slug: l.slug, collectionId: l.collectionId, mode: l.mode, earlyAccessAt: toLocal(l.earlyAccessAt), publicAt: toLocal(l.publicAt),
    sendEmail: l.sendEmail, emailSubject: l.emailSubject ?? "", emailHeading: l.emailHeading ?? "", emailBody: l.emailBody ?? "", emailButton: l.emailButton ?? "", featuredProductId: l.featuredProductId ?? "",
});

const toRequest = (f: Form, creating: boolean): SaveLaunchRequest => ({
    name: f.name.trim(), ...(creating && f.slug.trim() ? { slug: f.slug.trim() } : {}), collectionId: f.collectionId, mode: f.mode,
    earlyAccessAt: f.mode === "EARLY_ACCESS" ? toIso(f.earlyAccessAt) : null, publicAt: toIso(f.publicAt) ?? "",
    sendEmail: f.sendEmail, emailSubject: f.emailSubject.trim(), emailHeading: f.emailHeading.trim(), emailBody: f.emailBody.trim(), emailButton: f.emailButton.trim(),
    featuredProductId: f.featuredProductId || null,
});

function problem(f: Form, launched: boolean): string | null {
    if (!f.name.trim()) return "Give the campaign a name.";
    if (!f.collectionId) return "Choose the collection.";
    if (!f.publicAt) return "Set the date everyone can see it.";
    if (f.mode === "EARLY_ACCESS" && !launched) {
        if (!f.earlyAccessAt) return "Set when subscribers get early access.";
        if (new Date(f.earlyAccessAt) >= new Date(f.publicAt)) return "Early access has to start before everyone else can see it.";
    }
    if (f.slug.trim() && !/^[a-z0-9-]{1,40}$/.test(f.slug.trim())) return "The sign-up link name can only use lower-case letters, numbers and dashes.";
    return null;
}

const Field = ({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
    <label className={`block ${className}`}>
        <span className="mb-1 block text-[11px] text-black/50">{label}</span>{children}
        {hint && <span className="mt-1 block text-[11.5px] leading-4 text-black/45">{hint}</span>}
    </label>
);

/** One line saying what has happened to a launch's email. */
function emailLine(l: CollectionLaunch): string {
    if (!l.sendEmail) return "No email";
    if (l.phase === "CANCELLED") return "Email cancelled";
    const p = l.emailProgress;
    switch (l.emailState) {
        case "SENT": return p ? `${p.state === "SENDING" ? "Sending" : "Sent"}: ${p.sent} of ${p.total}${p.failed ? `, ${p.failed} failed` : ""}${l.emailSentAt ? ` · ${when(l.emailSentAt)}` : ""}` : `Sent ${when(l.emailSentAt)}`;
        case "SENDING": case "PENDING": return "Sending…";
        case "EMPTY": return l.emailError ?? "Nobody to send to";
        case "FAILED": return `Not sent: ${l.emailError ?? "something went wrong"}`;
        default: return `Sends automatically when it goes live (${l.subscribers} ${l.subscribers === 1 ? "person" : "people"} now)`;
    }
}

/** One launch up close: the collection and its products, and the people who signed up through the campaign. */
function CampaignDetail({ launch }: { launch: CollectionLaunch }) {
    const { token, unauthorized, products } = useAdminData();
    const [subs, setSubs] = useState<Subscriber[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let live = true;
        fetchSubscribers(token).then((r) => live && setSubs(r.filter((s) => s.campaign === launch.slug))).catch((err) => {
            if (err instanceof UnauthorizedError) return unauthorized();
            if (live) setError(err instanceof Error ? err.message : "Couldn’t load the subscribers.");
        });
        return () => { live = false; };
    }, [token, unauthorized, launch.slug]);

    const inCollection = useMemo(() => products.filter((p) => p.status !== "ARCHIVED" && p.collections?.some((c) => c.id === launch.collectionId)), [products, launch.collectionId]);
    const live = inCollection.filter((p) => p.visible !== false).length;
    const ph = PHASE[launch.phase];
    const wanting = (subs ?? []).filter((s) => s.subscribed).length;
    const name = (s: Subscriber) => [s.firstName, s.lastName].filter(Boolean).join(" ");

    return (
        <div className="space-y-7 text-[13px]">
            <div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <StatePill label={ph.label} color={ph.color} />
                    <span className="text-black/55">{launch.mode === "EARLY_ACCESS" ? "Subscribers first, then everyone" : "Everyone at once"}</span>
                </div>
                <dl className="m-0 mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                    {launch.mode === "EARLY_ACCESS" && <div><dt className="text-[11px] text-black/50">Subscribers see it</dt><dd className="m-0">{when(launch.earlyAccessAt)}</dd></div>}
                    <div><dt className="text-[11px] text-black/50">Everyone sees it</dt><dd className="m-0">{when(launch.publicAt)}</dd></div>
                    <div className="sm:col-span-2"><dt className="text-[11px] text-black/50">Email</dt><dd className="m-0">{emailLine(launch)}</dd></div>
                </dl>
            </div>

            <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="m-0 text-[14px] font-semibold">Collection: {launch.collectionName ?? "—"}</h3>
                    <Link className={linkBtn} to={`${ADMIN}/products?view=collections&open=${launch.collectionId}`}>Open the collection</Link>
                </div>
                <p className="m-0 mb-3 text-black/55">{inCollection.length} {inCollection.length === 1 ? "product" : "products"} · {live} on sale{inCollection.length - live > 0 ? ` · ${inCollection.length - live} hidden` : ""}</p>
                {inCollection.length ? (
                    <div className="max-h-[340px] overflow-auto border border-[var(--a-border-soft)] bg-white">
                        <table className="w-full border-collapse">
                            <thead><tr><Th>Product</Th><Th>Price</Th><Th>Status</Th></tr></thead>
                            <tbody>{inCollection.map((p) => (
                                <tr key={p.id} className="border-t border-[var(--a-border-soft)]">
                                    <Td><span className="flex items-center gap-3">{p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" className="h-12 w-9 shrink-0 object-cover" /> : <span className="h-12 w-9 shrink-0 bg-[var(--a-subtle)]" />}<span>{p.name}<span className="block text-[12px] text-black/50">{p.code}</span></span></span></Td>
                                    <Td>{p.minPrice != null ? formatMoney(p.minPrice, p.currency) : <span className="text-black/35">—</span>}</Td>
                                    <Td><span className="flex flex-wrap items-center gap-2"><StatePill label={p.visible === false ? "Hidden" : "Live"} color={p.visible === false ? "var(--a-st-pay)" : "var(--a-st-done)"} />{p.id === launch.featuredProductId && <span className="text-[11.5px] text-black/55">In the email</span>}</span></Td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                ) : <Empty>No products in this collection.</Empty>}
            </section>

            <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="m-0 text-[14px] font-semibold">Subscribers</h3>
                    <span className="text-black/50">Sign-up link: {launch.signupLink.replace(/^https?:\/\//, "")}</span>
                </div>
                {error ? <Notice tone="error">{error}</Notice> : !subs ? <Empty>Loading…</Empty> : (
                    <>
                        <p className="m-0 mb-3 text-black/55">{subs.length} signed up and confirmed · {wanting} can be emailed{subs.length - wanting > 0 ? ` · ${subs.length - wanting} unsubscribed` : ""}. People appear here once they confirm their email.</p>
                        {subs.length ? (
                            <div className="max-h-[340px] overflow-auto border border-[var(--a-border-soft)] bg-white">
                                <table className="w-full border-collapse">
                                    <thead><tr><Th>Name</Th><Th>Email</Th><Th>Phone</Th><Th>Signed up</Th><Th>Status</Th></tr></thead>
                                    <tbody>{subs.map((s) => (
                                        <tr key={s.email} className="border-t border-[var(--a-border-soft)]">
                                            <Td>{name(s) || <span className="text-black/35">—</span>}</Td>
                                            <Td className="font-medium">{s.email}</Td>
                                            <Td>{s.phone || <span className="text-black/35">—</span>}</Td>
                                            <Td className="text-black/55">{fmtDate(s.subscribedAt)}</Td>
                                            <Td><StatePill label={s.subscribed ? "Subscribed" : "Unsubscribed"} color={s.subscribed ? "var(--a-st-done)" : "var(--a-st-ref)"} /></Td>
                                        </tr>
                                    ))}</tbody>
                                </table>
                            </div>
                        ) : <Empty>Nobody has signed up through this campaign yet. Share its sign-up link.</Empty>}
                    </>
                )}
            </section>
        </div>
    );
}

/**
 * Collection launches: set when a new collection's hidden products go live, whether people who signed up through the
 * campaign get a private first look, and the email that tells them. Everything happens by itself at the set times.
 */
export function Campaigns() {
    const { token, unauthorized, reloadProducts, products } = useAdminData();
    const [launches, setLaunches] = useState<CollectionLaunch[] | null>(null);
    const [collections, setCollections] = useState<AdminCollection[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [editing, setEditing] = useState<{ id: string | null } | null>(null);
    const [viewing, setViewing] = useState<string | null>(null);
    const [form, setForm] = useState<Form>(blank);
    const [bodyTouched, setBodyTouched] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [testTo, setTestTo] = useState("");
    const [confirm, setConfirm] = useState<{ id: string; action: "cancel" | "launch" | "send" | "delete" } | null>(null);

    const load = useCallback(async () => {
        try {
            const [l, c] = await Promise.all([
                withRetry(() => fetchLaunches(token), () => undefined, () => true),
                withRetry(() => fetchCollections(token), () => undefined, () => true),
            ]);
            setLaunches(l);
            setCollections(c.filter((x) => x.kind === "COLLECTION"));
            setLoadError(null);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setLoadError(err instanceof Error ? err.message : "Couldn’t load the campaigns.");
        }
    }, [token, unauthorized]);

    useEffect(() => { void load(); }, [load]);

    // While an email is going out, keep the counts fresh.
    const sending = launches?.some((l) => l.emailState === "SENDING" || l.emailProgress?.state === "SENDING");
    useEffect(() => {
        if (!sending) return;
        const t = window.setTimeout(() => void load(), 4000);
        return () => window.clearTimeout(t);
    }, [sending, launches, load]);

    const current = editing?.id ? launches?.find((l) => l.id === editing.id) ?? null : null;
    const launched = !!current?.launchedAt;
    const taken = useMemo(() => new Set((launches ?? []).filter((l) => l.phase !== "CANCELLED" && l.id !== editing?.id).map((l) => l.collectionId)), [launches, editing]);
    const picked = collections.find((c) => c.id === form.collectionId);
    // The products in the chosen collection that the email can show (archived ones are left out).
    const featurable = useMemo(() => products.filter((p) => p.status !== "ARCHIVED" && p.imageUrl && p.collections?.some((c) => c.id === form.collectionId)), [products, form.collectionId]);
    const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

    function open(l: CollectionLaunch | null) {
        setError(null);
        setMessage(null);
        setForm(l ? fromLaunch(l) : blank());
        setBodyTouched(!!l);
        setEditing({ id: l?.id ?? null });
    }

    function pickMode(mode: LaunchMode) {
        setForm((f) => ({ ...f, mode, emailBody: bodyTouched ? f.emailBody : defaultBody(mode) }));
    }

    async function run<T>(key: string, work: () => Promise<T>, done?: (r: T) => string | void) {
        setBusy(key);
        setError(null);
        setMessage(null);
        try {
            const result = await work();
            const note = done?.(result);
            if (note) setMessage(note);
            await load();
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError(err instanceof Error ? err.message : "That didn’t work.");
        } finally {
            setBusy(null);
            setConfirm(null);
        }
    }

    async function save() {
        const issue = problem(form, launched);
        if (issue) return setError(issue);
        await run("save", async () => {
            const saved = editing?.id ? await updateLaunch(token, editing.id, toRequest(form, false)) : await createLaunch(token, toRequest(form, true));
            setEditing(null);
            return saved;
        }, (s) => `“${s.name}” is scheduled. Products go live ${when(s.earlyAccessAt ?? s.publicAt)}.`);
    }

    const copy = async (text: string, what: string) => {
        try { await navigator.clipboard.writeText(text); setMessage(`${what} copied.`); } catch { setError("Couldn’t copy. Select the link and copy it by hand."); }
    };

    const formIssue = problem(form, launched);

    return (
        <div className="space-y-6 text-[13px]">
            <PageHead title="Campaigns" subtitle="Launch a new collection on a date you choose, and email the people who signed up for it.">
                <button className={btnSolid} onClick={() => open(null)}>New launch</button>
            </PageHead>

            <Notice>A launch makes a collection’s hidden products go live by themselves at the time you set. Choose <b>subscribers first</b> and only people with the private link in the email can see it until the public date; choose <b>everyone</b> and it opens to all at once. People who signed up through the campaign’s sign-up link (and confirmed their email) get the email.</Notice>
            {message && <Notice>{message}</Notice>}
            {error && !editing && <Notice tone="error">{error}</Notice>}

            {loadError ? <Notice tone="error">{loadError}</Notice> : !launches ? <p className="m-0 py-10 text-center text-black/45">Loading…</p> : !launches.length ? (
                <Card><Empty>No launches yet. Create one to schedule a collection.</Empty></Card>
            ) : (
                <div className="space-y-4">
                    {launches.map((l) => {
                        const ph = PHASE[l.phase];
                        const cancelled = l.phase === "CANCELLED";
                        const asking = confirm?.id === l.id ? confirm.action : null;
                        return (
                            <Card key={l.id}>
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <h2 className="m-0 text-[15px] font-semibold">{l.name}</h2>
                                            <StatePill label={ph.label} color={ph.color} />
                                        </div>
                                        <p className="m-0 mt-1 text-black/55">Collection: {l.collectionName ?? "—"} · {l.mode === "EARLY_ACCESS" ? "Subscribers first, then everyone" : "Everyone at once"}</p>
                                    </div>
                                    <span className="flex gap-2">
                                        <button className={btn} onClick={() => setViewing(l.id)}>View</button>
                                        {!cancelled && <button className={btn} onClick={() => open(l)}>Edit</button>}
                                    </span>
                                </div>

                                <dl className="m-0 mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
                                    {l.mode === "EARLY_ACCESS" && <div><dt className="text-[11px] text-black/50">Subscribers see it</dt><dd className="m-0">{when(l.earlyAccessAt)}</dd></div>}
                                    <div><dt className="text-[11px] text-black/50">Everyone sees it</dt><dd className="m-0">{when(l.publicAt)}</dd></div>
                                    <div><dt className="text-[11px] text-black/50">Products</dt><dd className="m-0">{l.launchedAt ? `${l.totalProducts - l.hiddenProducts} of ${l.totalProducts} live` : `${l.hiddenProducts} hidden, going live at launch`}</dd></div>
                                    <div><dt className="text-[11px] text-black/50">Signed up</dt><dd className="m-0">{l.signups} confirmed · {l.subscribers} can be emailed</dd></div>
                                </dl>
                                <p className="m-0 mt-3 text-black/70">Email: {emailLine(l)}</p>
                                {l.launchNote && <p className="m-0 mt-1 text-black/50">{l.launchNote}</p>}

                                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--a-border-soft)] pt-4">
                                    <button className={btn} onClick={() => void copy(l.signupLink, "Sign-up link")}>Copy sign-up link</button>
                                    {l.mode === "EARLY_ACCESS" && <button className={btn} onClick={() => void copy(l.accessLink, "Private link")}>Copy private link</button>}
                                    {!cancelled && !l.launchedAt && <button className={btn} disabled={!!busy} onClick={() => setConfirm({ id: l.id, action: "launch" })}>Launch now</button>}
                                    {!cancelled && l.launchedAt && l.hiddenProducts > 0 && <button className={btn} disabled={!!busy} onClick={() => setConfirm({ id: l.id, action: "launch" })}>Make the other {l.hiddenProducts} live</button>}
                                    {!cancelled && l.launchedAt && l.sendEmail && <button className={btn} disabled={!!busy} onClick={() => setConfirm({ id: l.id, action: "send" })}>{l.emailState === "SENT" ? "Send again" : "Send email now"}</button>}
                                    {!cancelled && <button className={btnDanger} disabled={!!busy} onClick={() => setConfirm({ id: l.id, action: "cancel" })}>{l.phase === "LIVE" ? "Cancel launch" : "Cancel"}</button>}
                                    {cancelled && <button className={btnDanger} disabled={!!busy} onClick={() => setConfirm({ id: l.id, action: "delete" })}>Delete</button>}
                                </div>

                                {asking && (
                                    <div className="mt-3 border border-[var(--a-border)] bg-[var(--a-subtle)] p-4">
                                        <p className="m-0 mb-3">
                                            {asking === "launch" && (l.launchedAt
                                                ? `${l.hiddenProducts} ${l.hiddenProducts === 1 ? "product is" : "products are"} still hidden. Try to make ${l.hiddenProducts === 1 ? "it" : "them"} live now?`
                                                : `Make ${l.hiddenProducts} hidden ${l.hiddenProducts === 1 ? "product" : "products"} live now${l.mode === "EARLY_ACCESS" ? " for subscribers" : " for everyone"}? The email goes out straight after.`)}
                                            {asking === "send" && (l.emailState === "SENT" ? `This email already went to ${l.emailProgress?.total ?? "your"} subscribers. Send it to ${l.subscribers} people again?` : `Send the email to ${l.subscribers} ${l.subscribers === 1 ? "person" : "people"} now?`)}
                                            {asking === "cancel" && (l.launchedAt ? "Cancel the launch? The products stay live, and the collection opens to everyone straight away." : "Cancel the launch? Nothing will go live and no email will be sent.")}
                                            {asking === "delete" && "Delete this launch for good?"}
                                        </p>
                                        <div className="flex gap-2">
                                            <button className={asking === "cancel" || asking === "delete" ? btnDanger : btnSolid} disabled={!!busy}
                                                onClick={() => void run<unknown>(`${asking}-${l.id}`, () => asking === "launch" ? launchNow(token, l.id) : asking === "send" ? sendLaunchEmail(token, l.id) : asking === "cancel" ? cancelLaunch(token, l.id) : deleteLaunch(token, l.id),
                                                    () => { if (asking === "launch") { void reloadProducts(); return "The products are live."; } return asking === "send" ? "The email is on its way." : asking === "cancel" ? "Launch cancelled." : "Launch deleted."; })}>
                                                {busy ? "Working…" : asking === "launch" ? (l.launchedAt ? "Make them live" : "Launch now") : asking === "send" ? "Send" : asking === "cancel" ? "Cancel the launch" : "Delete"}
                                            </button>
                                            <button className={btn} disabled={!!busy} onClick={() => setConfirm(null)}>Keep it</button>
                                        </div>
                                    </div>
                                )}
                            </Card>
                        );
                    })}
                </div>
            )}

            <Drawer wide open={viewing !== null} onClose={() => setViewing(null)} title={launches?.find((l) => l.id === viewing)?.name ?? "Campaign"}>
                {viewing && launches?.find((l) => l.id === viewing) && <CampaignDetail key={viewing} launch={launches.find((l) => l.id === viewing)!} />}
            </Drawer>

            <Drawer open={!!editing} onClose={() => !busy && setEditing(null)} title={editing?.id ? "Edit launch" : "New launch"} wide>
                <div className="space-y-5">
                    <Field label="Campaign name" hint="Only you see this.">
                        <input className={inputCls} value={form.name} maxLength={120} placeholder="Sculpted Elegance, 2026 Holiday" onChange={(e) => set("name", e.target.value)} />
                    </Field>

                    <Field label="Collection" hint={picked ? "Its hidden products go live at launch." : "The collection whose products are currently hidden."}>
                        <select className={inputCls} value={form.collectionId} disabled={launched} onChange={(e) => setForm((x) => ({ ...x, collectionId: e.target.value, featuredProductId: "" }))}>
                            <option value="">Choose a collection</option>
                            {collections.map((c) => <option key={c.id} value={c.id} disabled={taken.has(c.id)}>{c.name}{taken.has(c.id) ? " (already has a launch)" : ""}</option>)}
                        </select>
                    </Field>

                    {!editing?.id && (
                        <Field label="Sign-up link name (optional)" hint={`People who join at /join?c=${form.slug.trim() || "…"} are this campaign’s audience. Left empty, it’s made from the name. It can’t change later.`}>
                            <input className={inputCls} value={form.slug} maxLength={40} placeholder="sculpted-elegance" onChange={(e) => set("slug", e.target.value.toLowerCase())} />
                        </Field>
                    )}

                    <fieldset className="m-0 border-0 p-0">
                        <legend className="mb-2 text-[11px] text-black/50">Who sees it first</legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {([["EARLY_ACCESS", "Subscribers first", "Only people who signed up get a private link at first. Everyone else sees it from the public date."], ["EVERYONE", "Everyone at once", "The collection opens to all on the date. Subscribers are emailed when it does."]] as const).map(([value, title, text]) => (
                                <label key={value} className={`block cursor-pointer border p-3 ${form.mode === value ? "border-black bg-white" : "border-[var(--a-border)]"} ${launched ? "opacity-60" : ""}`}>
                                    <input type="radio" name="mode" className="mr-2" checked={form.mode === value} disabled={launched} onChange={() => pickMode(value)} />
                                    <span className="font-medium">{title}</span>
                                    <span className="mt-1 block text-[12px] leading-5 text-black/55">{text}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <div className="grid gap-4 sm:grid-cols-2">
                        {form.mode === "EARLY_ACCESS" && (
                            <Field label="Subscribers can see it from" hint="Products go live then, and the email is sent.">
                                <input type="datetime-local" className={inputCls} value={form.earlyAccessAt} disabled={launched} onChange={(e) => set("earlyAccessAt", e.target.value)} />
                            </Field>
                        )}
                        <Field label={form.mode === "EARLY_ACCESS" ? "Everyone can see it from" : "Goes live for everyone on"} hint={form.mode === "EARLY_ACCESS" ? undefined : "Products go live then, and the email is sent."}>
                            <input type="datetime-local" className={inputCls} value={form.publicAt} onChange={(e) => set("publicAt", e.target.value)} />
                        </Field>
                    </div>

                    <div className="space-y-4 border-t border-[var(--a-border-soft)] pt-5">
                        <label className="flex items-center gap-2"><input type="checkbox" checked={form.sendEmail} onChange={(e) => set("sendEmail", e.target.checked)} /> <span className="font-medium">Email the campaign’s subscribers when it goes live</span></label>
                        {form.sendEmail && (
                            <>
                                <Field label="Subject"><input className={inputCls} value={form.emailSubject} maxLength={200} placeholder={`${form.name.trim() || "The new collection"} is here`} onChange={(e) => set("emailSubject", e.target.value)} /></Field>
                                <Field label="Heading"><input className={inputCls} value={form.emailHeading} maxLength={200} placeholder={picked?.name ?? "Sculpted Elegance"} onChange={(e) => set("emailHeading", e.target.value)} /></Field>
                                <Field label="Message" hint="Use {{firstName}} for their first name. Blank lines make new paragraphs.">
                                    <textarea className={`${inputCls} min-h-32`} value={form.emailBody} maxLength={4000} onChange={(e) => { setBodyTouched(true); set("emailBody", e.target.value); }} />
                                </Field>
                                <Field label="Product to show in the email (optional)" hint={form.collectionId ? "Its picture, name and price appear above the button, and link to it." : "Choose the collection first."}>
                                    <select className={inputCls} value={form.featuredProductId} disabled={!form.collectionId} onChange={(e) => set("featuredProductId", e.target.value)}>
                                        <option value="">No product</option>
                                        {featurable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                </Field>
                                <Field label="Button text" hint={form.mode === "EARLY_ACCESS" ? "The button opens the collection through the private link." : "The button opens the collection."}>
                                    <input className={inputCls} value={form.emailButton} maxLength={60} placeholder="Shop the collection" onChange={(e) => set("emailButton", e.target.value)} />
                                </Field>
                                {current && (
                                    <div className="space-y-2 border border-[var(--a-border)] bg-white p-3">
                                        <p className="m-0 text-[12px] text-black/55">Save your changes, then send yourself a test to see it in an inbox.</p>
                                        <div className="flex flex-wrap gap-2">
                                            <input className={`${inputCls} max-w-64`} type="email" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} aria-label="Send a test to" />
                                            <button className={btn} disabled={!!busy || !testTo.trim()} onClick={() => void run("test", () => testLaunchEmail(token, current.id, testTo.trim()), () => `Test sent to ${testTo.trim()}.`)}>{busy === "test" ? "Sending…" : "Send test"}</button>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {current && form.mode === "EARLY_ACCESS" && (
                        <Field label="Private link (goes in the email)"><input className={inputCls} readOnly value={current.accessLink} onFocus={(e) => e.currentTarget.select()} /></Field>
                    )}

                    {(error || formIssue) && <Notice tone={error ? "error" : "warn"}>{error ?? formIssue}</Notice>}
                    {message && <Notice>{message}</Notice>}
                    <div className="flex gap-3">
                        <button className={btnSolid} disabled={!!busy || !!formIssue} onClick={() => void save()}>{busy === "save" ? "Saving…" : editing?.id ? "Save changes" : "Schedule launch"}</button>
                        <button className={btn} disabled={!!busy} onClick={() => setEditing(null)}>Close</button>
                    </div>
                </div>
            </Drawer>
        </div>
    );
}
