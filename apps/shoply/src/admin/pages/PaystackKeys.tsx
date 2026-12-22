// global imports
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

// local imports
import {
    UnauthorizedError,
    activatePaystackKeys,
    deactivatePaystackKeys,
    fetchPaystackSettings,
    removePaystackKeys,
    savePaystackKeys,
    testPaystackKeys,
} from "../api";
import { useAdminData } from "../data";
import { usePaymentMode } from "../paymentMode";
import { Card, FilterField, Notice, StatePill, btn, btnSolid, fmtDateTime, inputCls, linkBtn } from "../ui";
import type { PaystackCredential, PaystackMode, PaystackSettings } from "../types";

/** The address Paystack calls. Always the live API, whatever address this page itself was loaded to talk to. */
const WEBHOOK_URL = "https://projectx-api-prod.compyler.io/api/v1/webhooks/paystack";
const PREFIX: Record<PaystackMode, { pk: string; sk: string }> = {
    LIVE: { pk: "pk_live_", sk: "sk_live_" },
    TEST: { pk: "pk_test_", sk: "sk_test_" },
};
const TITLE: Record<PaystackMode, string> = { LIVE: "Live keys", TEST: "Test keys" };

/** What a confirmation asks before the change is made; switching keys moves real money. */
const SWITCH_WARNING: Record<PaystackMode, string> = {
    LIVE: "Customers will be charged for real and the money is paid out to your Paystack account.",
    TEST: "Nobody can really pay while test keys are active. Only use them to try the checkout.",
};

type Busy = null | "save" | "activate" | "test" | "remove" | "deactivate";

/** One mode's keys: what is stored, replacing them, trying them, using them, removing them. */
function KeyBlock({
    mode,
    credential,
    settings,
    onSettings,
}: {
    mode: PaystackMode;
    credential: PaystackCredential | undefined;
    settings: PaystackSettings;
    onSettings: (next: PaystackSettings) => void;
}) {
    const { token, unauthorized } = useAdminData();
    const [editing, setEditing] = useState(false);
    const [publicKey, setPublicKey] = useState("");
    const [secretKey, setSecretKey] = useState("");
    const [useNow, setUseNow] = useState(false);
    const [confirming, setConfirming] = useState<null | "activate" | "remove">(null);
    const [busy, setBusy] = useState<Busy>(null);
    const [error, setError] = useState<string | null>(null);
    const [tested, setTested] = useState<{ ok: boolean; message: string } | null>(null);

    const { pk, sk } = PREFIX[mode];
    const active = credential?.active === true;
    const pkTrim = publicKey.trim();
    const skTrim = secretKey.trim();
    // A key from the wrong mode is the easiest mistake to make and the costliest, so it is caught here as well as by the server.
    const keyProblem =
        pkTrim && !pkTrim.startsWith(pk) ? `The public key for ${mode.toLowerCase()} mode starts with ${pk}`
        : skTrim && !skTrim.startsWith(sk) ? `The secret key for ${mode.toLowerCase()} mode starts with ${sk}`
        : null;
    const canSave = Boolean(pkTrim && skTrim && !keyProblem && busy === null);

    async function run<T>(kind: Exclude<Busy, null>, action: () => Promise<T>): Promise<T | undefined> {
        setBusy(kind);
        setError(null);
        try {
            return await action();
        } catch (err) {
            if (err instanceof UnauthorizedError) {
                unauthorized();
                return undefined;
            }
            setError((err as Error).message);
            return undefined;
        } finally {
            setBusy(null);
        }
    }

    async function save(e: FormEvent) {
        e.preventDefault();
        if (!canSave) return;
        const next = await run("save", () => savePaystackKeys(token, mode, { publicKey: pkTrim, secretKey: skTrim, activate: useNow || undefined }));
        if (next) {
            onSettings(next);
            // The secret key must not linger in the page once it has been sent.
            setSecretKey("");
            setPublicKey("");
            setUseNow(false);
            setEditing(false);
            setTested(null);
        }
    }

    async function test() {
        setTested(null);
        const result = await run("test", () => testPaystackKeys(token, mode));
        if (result) setTested({ ok: result.ok, message: result.message });
    }

    async function activate() {
        const next = await run("activate", () => activatePaystackKeys(token, mode));
        if (next) onSettings(next);
        setConfirming(null);
    }

    async function remove() {
        const next = await run("remove", () => removePaystackKeys(token, mode));
        if (next) onSettings(next);
        setConfirming(null);
    }

    return (
        <section aria-label={TITLE[mode]} className="border border-[var(--a-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="m-0 text-[14px] font-semibold">{TITLE[mode]}</h3>
                {active && <StatePill label="In use" color="var(--a-st-done)" />}
            </div>

            {credential ? (
                <dl className="m-0 mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                    <dt className="text-black/50">Public key</dt><dd className="m-0 break-all">{credential.publicKey}</dd>
                    <dt className="text-black/50">Secret key</dt><dd className="m-0">{credential.secretKeyHint} <span className="text-black/40">(hidden for safety)</span></dd>
                    {credential.updatedAt && (<><dt className="text-black/50">Updated</dt><dd className="m-0">{fmtDateTime(credential.updatedAt)}</dd></>)}
                </dl>
            ) : (
                <p className="m-0 mt-2 text-[13px] text-black/50">No {mode.toLowerCase()} keys saved yet.</p>
            )}

            {tested && <div className="mt-3"><Notice tone={tested.ok ? "info" : "error"}>{tested.ok ? "Paystack accepted these keys. " : "Paystack did not accept these keys. "}{tested.message}</Notice></div>}
            {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}

            {confirming === "activate" && (
                <div className="mt-3 space-y-3">
                    <Notice tone="warn"><strong>Switch to {mode.toLowerCase()} keys?</strong> {SWITCH_WARNING[mode]} New payments, refunds and payment confirmations use them straight away.</Notice>
                    <div className="flex gap-3">
                        <button className={btnSolid} onClick={() => void activate()} disabled={busy !== null}>{busy === "activate" ? "Switching…" : `Yes, use ${mode.toLowerCase()} keys`}</button>
                        <button className={btn} onClick={() => setConfirming(null)} disabled={busy !== null}>Cancel</button>
                    </div>
                </div>
            )}
            {confirming === "remove" && (
                <div className="mt-3 space-y-3">
                    <Notice tone="warn">Remove the saved {mode.toLowerCase()} keys? You would have to paste them in again to use them.</Notice>
                    <div className="flex gap-3">
                        <button className={btnSolid} onClick={() => void remove()} disabled={busy !== null}>{busy === "remove" ? "Removing…" : "Remove keys"}</button>
                        <button className={btn} onClick={() => setConfirming(null)} disabled={busy !== null}>Cancel</button>
                    </div>
                </div>
            )}

            {!confirming && !editing && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button className={btn} onClick={() => { setEditing(true); setUseNow(settings.keysInUse === "PLATFORM" && !credential); }}>{credential ? "Replace keys" : "Add keys"}</button>
                    {credential && <button className={btn} onClick={() => void test()} disabled={busy !== null}>{busy === "test" ? "Checking…" : "Test connection"}</button>}
                    {credential && !active && <button className={btn} onClick={() => setConfirming("activate")}>Use these keys</button>}
                    {credential && (
                        <button className={linkBtn} onClick={() => setConfirming("remove")} disabled={active} title={active ? "Switch to other keys first; keys in use can't be removed" : undefined}>Remove</button>
                    )}
                </div>
            )}

            {editing && (
                <form onSubmit={save} noValidate autoComplete="off" className="mt-4 flex flex-col gap-4">
                    <FilterField label={`Public key (${pk}…)`}>
                        <input value={publicKey} onChange={(e) => setPublicKey(e.target.value)} autoComplete="off" spellCheck={false} placeholder={`${pk}…`} aria-invalid={Boolean(keyProblem && pkTrim && !pkTrim.startsWith(pk))} className={inputCls} />
                    </FilterField>
                    <FilterField label={`Secret key (${sk}…)`}>
                        <input type="password" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} autoComplete="new-password" spellCheck={false} placeholder={`${sk}…`} aria-invalid={Boolean(keyProblem && skTrim && !skTrim.startsWith(sk))} className={inputCls} />
                    </FilterField>
                    <p className="m-0 text-[12px] text-black/50">The secret key is stored encrypted and is never shown again, only its last four characters.</p>
                    {!active && (
                        <label className="flex items-start gap-2 text-[13px]">
                            <input type="checkbox" checked={useNow} onChange={(e) => setUseNow(e.target.checked)} className="mt-0.5" />
                            <span>Start using these keys now. {useNow && <strong>{SWITCH_WARNING[mode]}</strong>}</span>
                        </label>
                    )}
                    {keyProblem && <Notice tone="error">{keyProblem}</Notice>}
                    <div className="flex gap-3">
                        <button className={btnSolid} disabled={!canSave}>{busy === "save" ? "Saving…" : "Save keys"}</button>
                        <button type="button" className={btn} disabled={busy !== null} onClick={() => { setEditing(false); setPublicKey(""); setSecretKey(""); setError(null); }}>Cancel</button>
                    </div>
                </form>
            )}
        </section>
    );
}

/** Where the shop's card payments go, and the keys that decide it. */
export function PaystackKeys() {
    const { token, unauthorized } = useAdminData();
    const [settings, setSettings] = useState<PaystackSettings | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [confirmingPlatform, setConfirmingPlatform] = useState(false);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setSettings(await fetchPaystackSettings(token));
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }, [token, unauthorized]);

    useEffect(() => { void load(); }, [load]);

    // Whatever this card last saw is what the banner at the top of every page should say.
    const updateMode = usePaymentMode((m) => m.update);
    useEffect(() => { if (settings) updateMode(settings); }, [settings, updateMode]);

    async function usePlatform() {
        setBusy(true);
        setError(null);
        try {
            setSettings(await deactivatePaystackKeys(token));
            setConfirmingPlatform(false);
        } catch (err) {
            if (err instanceof UnauthorizedError) return unauthorized();
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function copyWebhook() {
        try {
            await navigator.clipboard.writeText(WEBHOOK_URL);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt("Copy this address", WEBHOOK_URL);
        }
    }

    return (
        <Card title="Payments · Paystack">
            {loading && !settings && <p className="m-0 text-black/50">Loading…</p>}
            {error && <div className="mb-4"><Notice tone="error">{error} <button className={linkBtn} onClick={() => void load()}>Try again</button></Notice></div>}

            {settings && (
                <div className="flex flex-col gap-5">
                    {settings.keysInUse === "PLATFORM" && (
                        <Notice tone="warn"><strong>Payments are going through the platform&apos;s Paystack account.</strong> Add your own keys below and switch to them to be paid straight into your Paystack account.</Notice>
                    )}
                    {settings.keysInUse === "TENANT" && settings.activeMode === "LIVE" && (
                        <Notice><strong>Live.</strong> Customers pay into your own Paystack account.</Notice>
                    )}
                    {settings.keysInUse === "TENANT" && settings.activeMode === "TEST" && (
                        <Notice tone="error"><strong>Test mode is on, so customers cannot really pay.</strong> Switch to your live keys before taking real orders.</Notice>
                    )}

                    <KeyBlock mode="LIVE" credential={(settings.credentials ?? []).find((c) => c.mode === "LIVE")} settings={settings} onSettings={setSettings} />
                    <KeyBlock mode="TEST" credential={(settings.credentials ?? []).find((c) => c.mode === "TEST")} settings={settings} onSettings={setSettings} />

                    {settings.keysInUse === "TENANT" && (
                        <div>
                            {!confirmingPlatform ? (
                                <button className={linkBtn} onClick={() => setConfirmingPlatform(true)}>Go back to the platform&apos;s Paystack account</button>
                            ) : (
                                <div className="space-y-3">
                                    <Notice tone="warn">Stop using your own keys? New payments will be paid into the platform&apos;s Paystack account instead of yours. Your saved keys stay here.</Notice>
                                    <div className="flex gap-3">
                                        <button className={btnSolid} onClick={() => void usePlatform()} disabled={busy}>{busy ? "Switching…" : "Yes, go back"}</button>
                                        <button className={btn} onClick={() => setConfirmingPlatform(false)} disabled={busy}>Cancel</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="border-t border-[var(--a-border-soft)] pt-4">
                        <p className="m-0 text-[13px] font-medium">Webhook address</p>
                        <p className="m-0 mt-1 text-[12.5px] text-black/60">In your Paystack dashboard (Settings → API Keys &amp; Webhooks), set the webhook URL, for both live and test, to:</p>
                        <p className="m-0 mt-2 flex flex-wrap items-center gap-3 text-[12.5px]">
                            <code className="break-all bg-[var(--a-subtle)] px-2 py-1">{WEBHOOK_URL}</code>
                            <button className={btn} onClick={() => void copyWebhook()}>{copied ? "Copied" : "Copy"}</button>
                        </p>
                    </div>
                </div>
            )}
        </Card>
    );
}
