import { useState } from "react";
import { Avatar, Button, Dialog, Empty, Field, FormError, Input, Pager, Pill, Section, usePaged } from "../components/ui";
import {
  NEW_STOCK,
  fRel,
  fdt,
  fq,
  itemById,
  locationName,
  money,
  moveType,
  reusableName,
  userName,
  type Asset,
  type Move,
  type REvent,
  type Retirement,
  spaceName,
  unitCost,
  countedSince,
} from "../lib/domain";
import { TillRequests } from "../server/TillRequests";
import { useStore, useWs } from "../lib/store";
import { AppLayout } from "../layouts/AppLayout";

interface Request {
  kind: "m" | "r" | "a";
  id: string;
  ts: number;
  actor: string;
  type: string;
  what: string;
  qty: string;
  value: number | null;
  where: string;
  reason: string;
  warning?: string;
}

export function Approvals() {
  const { s, me, a, toast, L } = useWs();
  const { onServer } = useStore();
  const [rejecting, setRejecting] = useState<Request | null>(null);

  const typeName = (m: Move) => {
    const original = m.reverses ? s.mv.find((x) => x.id === m.reverses) : undefined;
    return original ? `Reversal of ${moveType(s, original.type).label.toLowerCase()} #${original.no}` : moveType(s, m.type).label;
  };
  const fromMove = (m: Move): Request => {
    const item = itemById(s, m.item)!;
    const original = m.reverses ? s.mv.find((x) => x.id === m.reverses) : undefined;
    const counted = original && countedSince(s, original);
    return {
      kind: "m",
      id: m.id,
      ts: m.ts,
      actor: m.actor,
      type: typeName(m) + (m.type === "adjust" ? (m.to ? " · increase" : " · decrease") : ""),
      what: `${item.name}${m.batch ? ` · ${m.batch}` : ""}`,
      qty: `${fq(m.qty)} ${item.unit}`,
      value: m.qty * unitCost(s, item.id),
      where: locationName(s, m.from || m.to) + (m.space ? ` → ${spaceName(s, m.space)}` : ""),
      reason: m.reason,
      warning: counted ? `Counted since the original entry (${counted.no}). Check the count hasn't already corrected it.` : undefined,
    };
  };
  const fromEvent = (e: REvent): Request => ({
    kind: "r",
    id: e.id,
    ts: e.ts,
    actor: e.actor,
    type: e.from === NEW_STOCK ? `${L.reusable} found in count` : `${L.reusable} write-off`,
    what: reusableName(s, e.item),
    qty: `${e.qty} pcs`,
    value: null,
    where: (e.from === NEW_STOCK ? e.to : e.from) + (e.ref ? ` · ${e.ref}` : ""),
    reason: e.reason,
  });
  const fromRetirement = (asset: Asset, t: Retirement): Request => ({
    kind: "a",
    id: t.id,
    ts: t.ts,
    actor: t.actor,
    type: "Equipment retirement",
    what: `${asset.name} (${asset.code})`,
    qty: "1 asset",
    value: asset.cost ?? null,
    where: asset.where,
    reason: t.reason,
  });
  const retirements = s.assets.flatMap((asset) => (asset.retirements ?? []).map((t) => ({ asset, t })));
  const waiting = [
    ...s.mv.filter((m) => m.status === "pending").map(fromMove),
    ...s.revents.filter((e) => e.status === "pending").map(fromEvent),
    ...retirements.filter((x) => x.t.status === "pending").map((x) => fromRetirement(x.asset, x.t)),
  ].sort((x, y) => x.ts - y.ts);
  const stockLabel = (r: Move | REvent) =>
    "type" in r
      ? `${typeName(r)} · ${itemById(s, r.item)!.name}`
      : `${L.reusable} ${r.from === NEW_STOCK ? "found in count" : "write-off"} · ${reusableName(s, r.item)}`;
  const decided = [
    ...([...s.mv, ...s.revents] as (Move | REvent)[]).filter((r) => r.decidedAt && r.approver).map((r) => ({ ...r, label: stockLabel(r) })),
    ...retirements.filter((x) => x.t.decidedAt).map((x) => ({ ...x.t, label: `Equipment retirement · ${x.asset.name} (${x.asset.code})` })),
  ].sort((x, y) => y.decidedAt! - x.decidedAt!);
  const waitingPage = usePaged(waiting, "panel");
  const decidedPage = usePaged(decided, "panel");

  const approve = async (r: Request) => {
    const result = await a.decide(r.kind, r.id, true);
    toast(result.msg, result.ok ? "ok" : "err");
  };

  return (
    <AppLayout title="Approvals" eyebrow="Separation of duties">
      {onServer && (
        <div className="mb-6">
          <TillRequests />
        </div>
      )}
      <div className="space-y-8">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Write-offs, count corrections, reversals, equipment retirements and anything over an approval limit take effect only after someone other than the
          person who raised them approves. Rejected requests change nothing.
        </p>

        <Section title="Waiting for review" sub={`${waiting.length} request${waiting.length === 1 ? "" : "s"}`}>
          {waiting.length ? (
            <>
              <ul className="space-y-3 pt-4">
                {waitingPage.rows.map((r) => {
                  const own = r.actor === me.id;
                  return (
                    <li
                      key={r.id}
                      aria-label={`${r.type}: ${r.qty} ${r.what}`}
                      className="card-elevated-sm grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone="info">{r.type}</Pill>
                          <span className="text-xs text-muted-foreground">{fRel(r.ts)}</span>
                        </div>
                        <div className="mt-2 text-[15px]">
                          <span className="font-medium">{r.qty}</span> · {r.what} <span className="text-muted-foreground">at {r.where}</span>
                          {r.value !== null && <span className="text-muted-foreground"> · value {money(r.value)}</span>}
                        </div>
                        {r.reason && <p className="mt-1 text-sm text-muted-foreground">“{r.reason}”</p>}
                        {r.warning && <p className="mt-1 text-sm text-[#B54708]">{r.warning}</p>}
                        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                          <Avatar name={userName(s, r.actor)} size={20} /> Raised by {userName(s, r.actor)}
                        </div>
                      </div>
                      <div className="flex flex-col items-start gap-1.5 md:items-end">
                        <div className="flex gap-2">
                          <Button variant="outline" disabled={own} onClick={() => setRejecting(r)}>
                            Reject
                          </Button>
                          <Button disabled={own} onClick={() => void approve(r)}>
                            Approve
                          </Button>
                        </div>
                        {own && <span className="text-xs text-muted-foreground">Needs another approver</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Pager {...waitingPage.pager} noun="requests" className="-mx-6 -mb-6 mt-4" />
            </>
          ) : (
            <Empty title="Nothing waiting">New write-offs and count variances will appear here.</Empty>
          )}
        </Section>

        {decided.length > 0 && (
          <Section title="Recently decided">
            <ul className="divide-y divide-border">
              {decidedPage.rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    {r.label} <span className="text-muted-foreground">· raised by {userName(s, r.actor)}</span>
                    {r.note && <span className="block text-xs text-muted-foreground">“{r.note}”</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <Pill tone={r.status === "posted" ? "success" : "neutral"}>{r.status === "posted" ? "Approved" : "Rejected"}</Pill>
                    <span className="text-xs text-muted-foreground">
                      {userName(s, r.approver)} · {fdt(r.decidedAt!)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <Pager {...decidedPage.pager} noun="decisions" className="-mx-6 -mb-6 mt-2" />
          </Section>
        )}
      </div>
      {rejecting && <RejectDialog request={rejecting} onClose={() => setRejecting(null)} />}
    </AppLayout>
  );
}

function RejectDialog({ request, onClose }: { request: Request; onClose: () => void }) {
  const { a, toast } = useWs();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog open onClose={onClose} title="Reject request" description={`${request.type}: ${request.qty} · ${request.what}`}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.decide(request.kind, request.id, false, note);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <Field label="Note" htmlFor="reject-note" hint="The person who raised it sees this.">
          <Input
            id="reject-note"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setError("");
            }}
          />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger">
            Reject
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
