import { ArrowLeftRight, CircleCheck, Pencil, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button, Empty, Notice, Pager, Pill, Section, Td, Th, usePaged } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { NEW_STOCK, fdt, reusableName, reusablePositions, userName, type RType, type Status, type Tone } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { StateStores } from "./StateStores";
import { AppLayout } from "../../layouts/AppLayout";
import { AddSizeDialog, MoveReusableDialog, NewTypeDialog, ReceiveReusableDialog, RenameTypeDialog } from "./dialogs";

const STATUS: Record<Status, [string, Tone]> = { posted: ["Posted", "success"], pending: ["Waiting", "info"], rejected: ["Rejected", "neutral"] };

type Open = { kind: "move"; item?: string } | { kind: "receive"; item: string } | { kind: "new" } | { kind: "size" | "rename"; type: RType };

export function Reusables() {
  const { s, a, can, role, L } = useWs();
  const run = useRun();
  const [dialog, setDialog] = useState<Open | null>(null);
  const positions = reusablePositions(s);
  const states = s.cfg.reusableStates;
  const mayMove = can("reusable.move");
  const mayReceive = can("reusable.receive");
  const history = [...s.revents].sort((x, y) => y.ts - x.ts || y.no - x.no);
  const { rows, pager } = usePaged(history, "main");
  const close = () => setDialog(null);

  return (
    <AppLayout title={L.reusableNav} eyebrow={`Where our ${L.reusable.toLowerCase()} is`}>
      <div className="space-y-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-xl text-sm text-muted-foreground">
            {s.cfg.remote
              ? `Follows the state of ${L.reusable.toLowerCase()} items already in stock: ${s.cfg.reusableStates
                  .filter((x) => !x.writeOff)
                  .slice(0, 4)
                  .map((x) => x.key.toLowerCase())
                  .join(", ")}. Add the item in ${L.consumables}, and receive new pieces there. Pieces leave only through an approved write-off.`
              : "Each type has one or more sizes. Moving pieces changes where they are, never how many you own. Pieces leave only through an approved write-off."}
          </p>
          <div className="flex flex-wrap gap-2">
            {mayReceive && !s.cfg.remote && (
              <Button variant="outline" onClick={() => setDialog({ kind: "new" })}>
                <Plus className="h-4 w-4" /> Create type
              </Button>
            )}
            <Button variant="success" disabled={!mayMove || !s.ritems.length} onClick={() => setDialog({ kind: "move" })}>
              <ArrowLeftRight className="h-4 w-4" /> Move {L.reusable.toLowerCase()}
            </Button>
          </div>
        </div>
        {!mayMove && <Notice>As {role.label.toLowerCase()} you can view positions here. Movements are recorded by roles with that permission.</Notice>}

        {s.cfg.remote && <StateStores />}

        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {states.map((state) => (
            <li key={state.key} className="card-elevated-sm p-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: state.color }} />
                <span className="truncate text-xs text-muted-foreground">{state.key}</span>
              </div>
              <div className="mt-2 font-display text-3xl leading-none">{s.ritems.reduce((n, r) => n + positions[r.id][state.key], 0)}</div>
            </li>
          ))}
        </ul>

        {!s.rtypes.length && (
          <div className="card-elevated">
            <Empty title={`No ${L.reusable.toLowerCase()} is tracked yet`}>
              {s.cfg.remote
                ? `Open an item in ${L.consumables} and switch on “Track as ${L.reusable.toLowerCase()}”.`
                : "Add a type with each of its sizes and their opening counts."}
            </Empty>
          </div>
        )}

        {s.rtypes.map((type) => {
          const sizes = s.ritems.filter((r) => r.type === type.id);
          const owned = sizes.reduce((n, r) => n + positions[r.id].own, 0);
          const tracked = sizes.some((r) => r.tracked);
          const placed = sizes.reduce((n, r) => n + states.reduce((m, x) => m + positions[r.id][x.key], 0), 0);
          return (
            <section key={type.id} aria-label={type.name} className="card-elevated">
              <header className="flex flex-wrap items-center gap-3 border-b border-border px-6 py-4">
                <div className="min-w-44 flex-1">
                  <h3 className="font-display text-xl leading-none">{type.name}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {tracked ? `${L.reusable} tracked from ${L.consumables} · ` : ""}
                    {sizes.length} size{sizes.length === 1 ? "" : "s"} · {owned} owned ·{" "}
                    {placed === owned ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CircleCheck className="h-3 w-3" />
                        reconciles
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-danger">
                        <TriangleAlert className="h-3 w-3" />
                        check
                      </span>
                    )}
                  </p>
                </div>
                {mayReceive && !tracked && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "rename", type })}>
                      <Pencil className="h-3.5 w-3.5" /> Rename
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "size", type })}>
                      <Plus className="h-3.5 w-3.5" /> Add size
                    </Button>
                  </>
                )}
              </header>
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>Size</Th>
                      {states.map((state) => (
                        <Th key={state.key} right className="normal-case tracking-normal">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full" style={{ background: state.color }} />
                            {state.key}
                          </span>
                        </Th>
                      ))}
                      <Th right>Owned</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sizes.map((r) => {
                      const row = positions[r.id];
                      return (
                        <tr key={r.id} className="hover:bg-[#FCFCFD]">
                          <Td className="min-w-[220px]">
                            <div className="font-medium">{r.size || "Standard"}</div>
                            <div className="mt-1.5 flex h-1.5 w-28 overflow-hidden rounded-full bg-muted" aria-hidden>
                              {states.map(
                                (x) => row[x.key] > 0 && <span key={x.key} style={{ width: `${(row[x.key] / (row.own || 1)) * 100}%`, background: x.color }} />,
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                              {mayMove && (
                                <>
                                  {s.cfg.reusableQuick.map(
                                    (quick) =>
                                      row[quick.from] > 0 && (
                                        <button
                                          key={quick.label}
                                          type="button"
                                          className="font-medium text-primary hover:underline"
                                          onClick={async () => run(await a.moveReusable(r.id, quick.from, quick.to, row[quick.from], "", quick.label))}
                                        >
                                          {quick.label} ({row[quick.from]})
                                        </button>
                                      ),
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`Move ${type.name} ${r.size}`}
                                    className="text-muted-foreground hover:text-primary hover:underline"
                                    onClick={() => setDialog({ kind: "move", item: r.id })}
                                  >
                                    Move
                                  </button>
                                </>
                              )}
                              {mayReceive && !r.tracked && (
                                <button
                                  type="button"
                                  aria-label={`Receive ${type.name} ${r.size}`}
                                  className="text-muted-foreground hover:text-primary hover:underline"
                                  onClick={() => setDialog({ kind: "receive", item: r.id })}
                                >
                                  Receive
                                </button>
                              )}
                            </div>
                          </Td>
                          {states.map((x) => (
                            <Td key={x.key} right className={row[x.key] ? "" : "text-muted-foreground"}>
                              {row[x.key]}
                            </Td>
                          ))}
                          <Td right className="font-semibold">
                            {row.own}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        <Section title="Movement history" sub="Every change of custody, with who and when" pad={false}>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>When</Th>
                  <Th>{L.reusable}</Th>
                  <Th right>Pieces</Th>
                  <Th>From</Th>
                  <Th>To</Th>
                  <Th>By</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((e) => (
                  <tr key={e.id} className="hover:bg-[#FCFCFD]">
                    <Td className="whitespace-nowrap text-muted-foreground">{fdt(e.ts)}</Td>
                    <Td>
                      {reusableName(s, e.item)}
                      {e.reason && <div className="text-xs text-muted-foreground">{e.reason}</div>}
                    </Td>
                    <Td right>{e.qty}</Td>
                    <Td className="whitespace-nowrap">{e.from === NEW_STOCK ? "New stock" : e.from || "—"}</Td>
                    <Td>
                      {e.to || "—"}
                      {e.ref && <div className="text-xs text-muted-foreground">{e.ref}</div>}
                    </Td>
                    <Td className="whitespace-nowrap">{userName(s, e.actor)}</Td>
                    <Td>
                      <Pill tone={STATUS[e.status][1]}>{STATUS[e.status][0]}</Pill>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pager} noun="movements" />
          {!history.length && <Empty title="No movements yet">Opening counts and moves will appear here.</Empty>}
        </Section>
      </div>
      {dialog?.kind === "move" && <MoveReusableDialog itemId={dialog.item} onClose={close} />}
      {dialog?.kind === "receive" && <ReceiveReusableDialog itemId={dialog.item} onClose={close} />}
      {dialog?.kind === "new" && <NewTypeDialog onClose={close} />}
      {dialog?.kind === "size" && <AddSizeDialog type={dialog.type} onClose={close} />}
      {dialog?.kind === "rename" && <RenameTypeDialog type={dialog.type} onClose={close} />}
    </AppLayout>
  );
}
