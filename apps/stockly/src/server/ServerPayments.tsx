// The workspace's own Paystack keys: one set for testing and one for live payments, which is in use, and where Paystack should post.
import { Copy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { OnlinePayments } from "@stockly/ui";
import { Button, Field, FormError, Input, Notice, Pill, Section } from "../components/ui";
import { useWs } from "../lib/store";
import { server, type PaystackCredential, type PaystackSetup, type ServerError } from "./api";

type Mode = "TEST" | "LIVE";
const MODES: Mode[] = ["TEST", "LIVE"];

const onlineApi = {
  unclaimed: server.onlineUnclaimed,
  report: server.onlineReport,
  check: server.onlineCheck,
  refund: server.onlineRefund,
  handled: server.onlineHandled,
};

export function ServerPayments() {
  const { toast, can } = useWs();
  const [setup, setSetup] = useState<PaystackSetup | null>(null);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const readOnly = !can("settings.manage");

  const load = useCallback(
    () =>
      server
        .paystack()
        .then((p) => (setSetup(p), setError(""), setForbidden(false)))
        .catch((e: ServerError) => (e.code === "NOT_ALLOWED" ? setForbidden(true) : setError(e.message))),
    [],
  );
  useEffect(() => void load(), [load]);

  if (forbidden)
    return <Notice tone="warning">Only a system administrator can see or change the payment keys.</Notice>;

  const stored = (mode: Mode) => setup?.credentials.find((c) => c.mode === mode);
  return (
    <div className="space-y-6">
      <FormError>{error}</FormError>
      {setup && (
        <>
          <Notice>
            {setup.keysInUse === "TENANT" ? (
              <>
                Card and mobile money payments go to <b>this workspace's own Paystack account</b>, using the <b>{setup.activeMode === "LIVE" ? "live" : "test"}</b> keys
                {setup.activeMode === "TEST" ? ". Test keys move no real money." : "."}
              </>
            ) : (
              <>
                No keys are in use here, so payments go through <b>the platform's Paystack account</b>. Save and use your own keys below to be paid directly.
              </>
            )}
          </Notice>
          <div className="grid gap-6 lg:grid-cols-2">
            {MODES.map((mode) => (
              <KeyCard key={mode} mode={mode} credential={stored(mode)} readOnly={readOnly} onDone={(message, next) => (toast(message), next ? setSetup((s) => (s ? { ...s, ...next } : s)) : void load())} onError={setError} />
            ))}
          </div>
          {setup.keysInUse === "TENANT" && !readOnly && (
            <div>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const next = await server.paystackAction("deactivate", {});
                    toast("Back on the platform's Paystack account.");
                    setSetup((s) => (s ? { ...s, ...next } : s));
                    setError("");
                  } catch (e) {
                    setError((e as ServerError).message);
                  }
                }}
              >
                Stop using these keys
              </Button>
            </div>
          )}
          <Webhook url={setup.webhookUrl} />
          <Section title="Online payments" sub="Reconciling what the tills took through Paystack against the sales and tabs it was recorded on">
            <OnlinePayments api={onlineApi} canSettle={!readOnly} />
          </Section>
        </>
      )}
    </div>
  );
}

function KeyCard({
  mode,
  credential,
  readOnly,
  onDone,
  onError,
}: {
  mode: Mode;
  credential?: PaystackCredential;
  readOnly: boolean;
  onDone: (message: string, next?: PaystackSetup) => void;
  onError: (message: string) => void;
}) {
  const [publicKey, setPublicKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmLive, setConfirmLive] = useState(false);
  const label = mode === "TEST" ? "Test keys" : "Live keys";
  const prefix = mode.toLowerCase();

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    onError("");
    try {
      await work();
    } catch (e) {
      onError((e as ServerError).message);
    } finally {
      setBusy(false);
    }
  };
  const save = (activate: boolean) =>
    run(async () => {
      const next = await server.paystackAction("save", { mode, publicKey: publicKey.trim(), secretKey: secretKey.trim(), activate });
      setPublicKey("");
      setSecretKey("");
      setChecked(null);
      setConfirmLive(false);
      onDone(`${label} saved${activate ? " and in use" : ""}.`, next);
    });

  return (
    <Section title={label} sub={mode === "TEST" ? "For trying payments. No real money moves." : "For real customers. Real money moves."}>
      <div role="region" aria-label={label} className="space-y-4">
        {credential ? (
          <div className="space-y-1 rounded-lg bg-muted p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Saved</span>
              {credential.active ? <Pill tone="success">In use</Pill> : <Pill tone="neutral">Not in use</Pill>}
            </div>
            <div className="break-all text-xs text-muted-foreground">Public key {credential.publicKey}</div>
            <div className="text-xs text-muted-foreground">Secret key {credential.secretKeyHint}</div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No {prefix} keys saved yet.</p>
        )}

        {!readOnly && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === "LIVE" && !confirmLive) return setConfirmLive(true);
              void save(false);
            }}
          >
            <Field label="Public key" htmlFor={`pk-${prefix}`} hint={`Starts with pk_${prefix}_`}>
              <Input id={`pk-${prefix}`} value={publicKey} onChange={(e) => setPublicKey(e.target.value)} placeholder={`pk_${prefix}_…`} autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="Secret key" htmlFor={`sk-${prefix}`} hint={`Starts with sk_${prefix}_. It is kept encrypted and never shown again.`}>
              <Input id={`sk-${prefix}`} type="password" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} placeholder={`sk_${prefix}_…`} autoComplete="new-password" spellCheck={false} />
            </Field>
            {mode === "LIVE" && confirmLive && (
              <Notice tone="warning">These are live keys: customers will be charged real money. Save them only when you are ready.</Notice>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !new RegExp(`^pk_${prefix}_`).test(publicKey.trim()) || !new RegExp(`^sk_${prefix}_`).test(secretKey.trim())}>
                {mode === "LIVE" && !confirmLive ? "Save live keys…" : credential ? "Replace keys" : "Save keys"}
              </Button>
              {mode === "LIVE" && confirmLive && (
                <Button type="button" variant="outline" onClick={() => setConfirmLive(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        )}

        {credential && !readOnly && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await server.paystackAction("test", { mode });
                  setChecked({ ok: !!r.ok, message: r.message ?? (r.ok ? "Paystack accepted the key." : "Paystack refused the key.") });
                })
              }
            >
              Test connection
            </Button>
            {!credential.active && (
              <Button size="sm" disabled={busy} onClick={() => run(async () => onDone(`${label} are now in use.`, await server.paystackAction("activate", { mode })))}>
                Use these keys
              </Button>
            )}
            {!credential.active && (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => onDone(`${label} removed.`, await server.paystackAction("remove", { mode })))}>
                Remove
              </Button>
            )}
          </div>
        )}
        {checked && (
          <p role="status" className={`text-sm ${checked.ok ? "text-success" : "text-danger"}`}>
            {checked.ok ? "✓ " : ""}
            {checked.message}
          </p>
        )}
      </div>
    </Section>
  );
}

function Webhook({ url }: { url: string }) {
  const { toast } = useWs();
  return (
    <Section title="Webhook address" sub="Paystack tells us when a customer approves or refuses a payment by posting here.">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <code aria-label="Webhook address" className="min-w-0 flex-1 break-all rounded-lg bg-muted px-3 py-2 text-xs">
            {url}
          </code>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigator.clipboard?.writeText(url).then(() => toast("Webhook address copied."), () => toast("Copy it by hand.", "err"))}
          >
            <Copy className="mr-1 h-3.5 w-3.5" /> Copy
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          In Paystack, open <b>Settings › API Keys &amp; Webhooks</b> and paste this address as the webhook URL, once while you are on <b>Test</b> and again on <b>Live</b>. Until you do, the till
          still works: it asks Paystack whether a payment was approved every few seconds.
        </p>
      </div>
    </Section>
  );
}
