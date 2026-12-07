import { useCallback, useEffect, useMemo, useState } from "react";
import { PosError, pos, type Floor, type FloorTable, type TabChip, type TabDetail, type TableState } from "./api";
import { EditFloor } from "./EditFloor";
import { Modal } from "./Modal";
import { PickTable } from "./PickTable";
import { money } from "./ShiftGate";

/** How each state reads on the floor: its words, and its colours. */
export const STATES: Record<TableState, { label: string; pill: string; tile: string }> = {
  FREE: { label: "Free", pill: "bg-[#F2F4F7] text-[#344054]", tile: "bg-white border-border" },
  ORDERING: { label: "Ordering", pill: "bg-[#EEF4FF] text-[#3538CD]", tile: "bg-[#F5F8FF] border-[#C7D7FE]" },
  FOOD_SENT: { label: "Food sent", pill: "bg-[#ECFDF3] text-[#067647]", tile: "bg-[#F6FEF9] border-[#A6F4C5]" },
  BILL_PRINTED: { label: "Bill printed", pill: "bg-[#FFFAEB] text-[#B54708]", tile: "bg-[#FFFCF5] border-[#FEDF89]" },
  NEEDS_CLEARING: { label: "Needs clearing", pill: "bg-[#FEF3F2] text-[#B42318]", tile: "bg-[#FFFBFA] border-[#FECDCA]" },
};

const minutes = (iso: string, now: number) => Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
export const duration = (mins: number) => (mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`);

/** The floor plan: every table with its status, and the people seated at it. It shows what is on every till, and refreshes by itself. */
export function Tables({ manager, online }: { manager: boolean; online: boolean }) {
  const [floor, setFloor] = useState<Floor | null>(null);
  const [error, setError] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [seating, setSeating] = useState<FloorTable | "walk-in" | null>(null);
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [detail, setDetail] = useState<TabDetail | null>(null);
  const [moving, setMoving] = useState(false);
  const [merging, setMerging] = useState(false);

  const load = useCallback(
    () =>
      pos
        .floor()
        .then((f) => (setFloor(f), setError("")))
        .catch((e: PosError) => setError(e.code === "SERVER_UNAVAILABLE" ? "The floor needs a connection." : e.message)),
    [],
  );
  // A line added on another till shows here within five seconds.
  useEffect(() => {
    void load();
    const timer = setInterval(() => (void load(), setNow(Date.now())), 5000);
    return () => clearInterval(timer);
  }, [load]);

  const current = floor?.areas.find((a) => a.id === area) ?? floor?.areas[0];
  const table = floor?.areas.flatMap((a) => a.tables).find((t) => t.id === selected) ?? null;
  const tableArea = table ? floor?.areas.find((a) => a.tables.some((t) => t.id === table.id)) : undefined;
  const kpis = floor?.kpis;
  // The selected table's tab, with its lines, refreshed with the floor.
  const tabId = table?.tab?.id ?? null;
  useEffect(() => {
    if (!tabId) return setDetail(null);
    void pos.tab(tabId).then(setDetail).catch(() => setDetail(null));
  }, [tabId, floor]);
  const counts = useMemo(() => Object.fromEntries((floor?.areas ?? []).map((a) => [a.id, a.tables.length])), [floor]);

  const act = async (action: Parameters<typeof pos.floorAction>[0], change: Record<string, unknown>) => {
    setError("");
    try {
      await pos.floorAction(action, change);
      await load();
    } catch (e) {
      setError((e as PosError).message);
    }
  };

  const kpi = (label: string, value: string, hint: string) => (
    <div className="rounded-2xl border border-border bg-white p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-display text-[26px] font-semibold leading-tight">{value}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">Tables</h2>
          <p className="text-sm text-muted-foreground">Seat guests, keep a tab per table and bill when they're ready. Tabs stay open across tills until paid.</p>
        </div>
        <div className="flex gap-2">
          {manager && (
            <button type="button" onClick={() => setEditing(true)} className="h-11 rounded-xl border border-border bg-white px-4 text-sm">
              Edit floor plan
            </button>
          )}
          <button type="button" disabled={!floor?.kpis.tables || !online} onClick={() => setSeating("walk-in")} className="h-11 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
            Seat walk-in
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-3 py-2 text-sm text-[#93370D]">
          {error}
        </p>
      )}
      {!floor && !error && <p role="status" className="text-sm text-muted-foreground">Loading the floor…</p>}

      {floor && !floor.areas.length && (
        <div className="rounded-2xl border border-border bg-white p-8 text-center">
          <h3 className="font-display text-lg font-semibold">No tables yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">{manager ? "Add areas and tables with Edit floor plan." : "A manager adds the areas and tables."}</p>
        </div>
      )}

      {floor && !!floor.areas.length && kpis && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kpi("Tables in use", `${kpis.tablesInUse} of ${kpis.tables}`, "Tables with a tab open")}
            {kpi(
              "Guests seated",
              String(kpis.guestsSeated),
              kpis.longestWaitSince ? `Longest: ${kpis.longestWaitTable ? kpis.longestWaitTable + ", " : ""}${duration(minutes(kpis.longestWaitSince, now))}` : "Nobody seated",
            )}
            {kpi("Open tabs", money(kpis.openTabsTotal), `${kpis.openTabs} tab${kpis.openTabs === 1 ? "" : "s"} across tills`)}
            {kpi(
              "Waiting on the kitchen",
              `${kpis.waitingOnKitchen} order${kpis.waitingOnKitchen === 1 ? "" : "s"}`,
              kpis.oldestWaiting ? `Oldest sent ${duration(minutes(kpis.oldestWaiting, now))} ago` : "Nothing waiting",
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <section className="rounded-2xl border border-border bg-white p-4" aria-label="Floor plan">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="tablist" aria-label="Areas" className="flex flex-wrap gap-1">
                  {floor.areas.map((a) => (
                    <button
                      key={a.id}
                      role="tab"
                      type="button"
                      aria-selected={current?.id === a.id}
                      onClick={() => setArea(a.id)}
                      className={`h-9 rounded-lg px-3 text-sm ${current?.id === a.id ? "bg-primary-soft font-semibold text-[#0B5454]" : "text-muted-foreground hover:bg-muted"}`}
                    >
                      {a.name} · {counts[a.id]}
                    </button>
                  ))}
                </div>
                <ul aria-label="Legend" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {(Object.keys(STATES) as TableState[]).map((k) => (
                    <li key={k} className="flex items-center gap-1">
                      <span aria-hidden className={`h-2.5 w-2.5 rounded border ${STATES[k].tile}`} />
                      {STATES[k].label}
                    </li>
                  ))}
                </ul>
              </div>
              {current && !current.tables.length && <p className="mt-6 text-sm text-muted-foreground">No tables in {current.name} yet.</p>}
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {current?.tables.map((t) => {
                  const on = selected === t.id;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-label={`Table ${t.label}`}
                        aria-pressed={on}
                        onClick={() => (setSelected(t.id), t.status === "FREE" && setSeating(t))}
                        className={`flex min-h-[112px] w-full flex-col justify-between gap-2 rounded-2xl border p-3 text-left ${STATES[t.status].tile} ${on ? "ring-2 ring-primary" : ""}`}
                      >
                        <span className="flex items-baseline justify-between">
                          <span className="font-display text-[22px] font-semibold">{t.label}</span>
                          <span className="text-xs text-muted-foreground">{t.seats} seats</span>
                        </span>
                        <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ${STATES[t.status].pill}`}>{STATES[t.status].label}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.tab ? `${t.tab.guests} guest${t.tab.guests === 1 ? "" : "s"} · ${duration(minutes(t.tab.openedAt, now))} · ${money(t.tab.total)}` : t.status === "NEEDS_CLEARING" ? "Tap to mark free" : "Tap to seat guests"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <aside aria-label="Table" className="h-fit space-y-3 rounded-2xl border border-border bg-white p-4">
              {!table ? (
                <p className="text-sm text-muted-foreground">Choose a table to see its tab.</p>
              ) : (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{tableArea?.name}</div>
                        <h3 className="font-display text-xl font-semibold">Table {table.label}</h3>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATES[table.status].pill}`}>{STATES[table.status].label}</span>
                    </div>
                    {table.tab && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {table.tab.guests} guest{table.tab.guests === 1 ? "" : "s"} · seated {new Intl.DateTimeFormat("en-GB", { timeStyle: "short" }).format(new Date(table.tab.openedAt))}
                        {table.tab.openedBy ? ` by ${table.tab.openedBy}` : ""} · tab {table.tab.number}
                      </p>
                    )}
                  </div>
                  {table.tab ? (
                    <>
                      {detail && detail.id === table.tab.id && detail.lines.length ? (
                        <ul aria-label="Tab lines" className="divide-y divide-border text-sm">
                          {detail.lines.map((l) => (
                            <li key={l.id} className={`flex justify-between gap-2 py-1.5 ${l.voided ? "line-through opacity-60" : ""}`}>
                              <span>
                                {l.qty} × {l.name}
                                <span className={`block text-xs no-underline ${!l.sentAt && !l.voided ? "text-[#B54708]" : "text-muted-foreground"}`}>
                                  {l.voided ? "Voided" : l.servedAt ? "Served" : l.sentAt ? "With the kitchen" : "New, not sent"}
                                </span>
                              </span>
                              <span className="tabular-nums">{money(l.unitPrice * l.qty)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">Nothing ordered yet.</p>
                      )}
                      <div className="flex items-baseline justify-between border-t border-border pt-3">
                        <span className="text-sm text-muted-foreground">Tab so far</span>
                        <span className="font-display text-2xl font-semibold">{money(table.tab.total)}</span>
                      </div>
                      <a href={`#/pos/tabs/${table.tab.id}`} className="flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground">
                        Open tab
                      </a>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" disabled={!online} onClick={() => setMoving(true)} className="h-11 rounded-xl border border-border text-sm disabled:opacity-50">
                          Move
                        </button>
                        <button type="button" disabled={!online} onClick={() => setMerging(true)} className="h-11 rounded-xl border border-border text-sm disabled:opacity-50">
                          Merge
                        </button>
                      </div>
                      {!table.tab.lines && table.tab.status === "OPEN" && (
                        <button type="button" onClick={() => void act("tab-cancel", { id: table.tab!.id })} className="h-11 w-full rounded-xl border border-border text-sm">
                          Cancel tab
                        </button>
                      )}
                    </>
                  ) : table.status === "NEEDS_CLEARING" ? (
                    <button type="button" onClick={() => void act("table-free", { id: table.id })} className="h-11 w-full rounded-xl bg-primary text-sm font-medium text-primary-foreground">
                      Mark free
                    </button>
                  ) : (
                    <button type="button" disabled={!online} onClick={() => setSeating(table)} className="h-11 w-full rounded-xl bg-primary text-sm font-medium text-primary-foreground disabled:opacity-50">
                      Seat guests
                    </button>
                  )}
                </>
              )}
            </aside>
          </div>
        </>
      )}

      {seating && (
        <SeatDialog
          table={seating === "walk-in" ? null : seating}
          onClose={() => setSeating(null)}
          onSeat={async (guests) => {
            const reply = await pos.floorAction(seating === "walk-in" ? "walk-in" : "seat", seating === "walk-in" ? { guests } : { tableId: seating.id, guests });
            setSeating(null);
            await load();
            const fresh = await pos.floor().catch(() => null);
            const seated = fresh?.areas.flatMap((a) => a.tables).find((t) => t.tab?.id === reply.tab?.id);
            // Straight to the new tab, to take the order.
            if (reply.tab?.id) window.location.hash = `#/pos/tabs/${reply.tab.id}`;
            else if (seated) (setSelected(seated.id), setArea(fresh!.areas.find((a) => a.tables.some((t) => t.id === seated.id))!.id));
          }}
        />
      )}
      {moving && table?.tab && (
        <PickTable
          title={`Move ${table.label}`}
          description="Choose a free table for this party. Their tab goes with them."
          onClose={() => setMoving(false)}
          onPick={async (tableId) => {
            await pos.tabAction("move", { id: table.tab!.id, tableId });
            setMoving(false);
            setSelected(tableId);
            await load();
          }}
        />
      )}
      {merging && table?.tab && <MergeDialog from={table.tab.id} label={table.label} onClose={() => setMerging(false)} onMerged={async () => (setMerging(false), setSelected(null), await load())} />}
      {editing && floor && <EditFloor floor={floor} onChange={load} onClose={() => setEditing(false)} />}
    </div>
  );
}

function SeatDialog({ table, onClose, onSeat }: { table: FloorTable | null; onClose: () => void; onSeat: (guests: number) => Promise<void> }) {
  const [guests, setGuests] = useState(table ? Math.min(2, table.seats) : 2);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={table ? `Seat guests at ${table.label}` : "Seat a walk-in"}
      description={table ? `${table.seats} seats. A tab opens for the party.` : "The first free table with room for the party is used."}
      onClose={onClose}
      status="Opening a tab goes into the audit trail."
      actions={
        <>
          <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || guests < 1}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await onSeat(guests);
              } catch (e) {
                setError((e as PosError).message);
                setBusy(false);
              }
            }}
            className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {table ? "Seat and open tab" : "Find a table"}
          </button>
        </>
      }
    >
      <div className="flex items-center justify-center gap-4 py-2">
        <button type="button" aria-label="Fewer guests" disabled={guests <= 1} onClick={() => setGuests(guests - 1)} className="h-12 w-12 rounded-xl border border-border text-xl disabled:opacity-40">
          −
        </button>
        <div className="text-center">
          <div aria-label="Guests" className="font-display text-4xl font-semibold">
            {guests}
          </div>
          <div className="text-xs text-muted-foreground">guest{guests === 1 ? "" : "s"}</div>
        </div>
        <button type="button" aria-label="More guests" disabled={guests >= 200} onClick={() => setGuests(guests + 1)} className="h-12 w-12 rounded-xl border border-border text-xl">
          +
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Modal>
  );
}

/** Merge a tab into another open one: its lines and guests go across, and its table is free. */
function MergeDialog({ from, label, onClose, onMerged }: { from: string; label: string; onClose: () => void; onMerged: () => Promise<void> }) {
  const [tabs, setTabs] = useState<TabChip[]>([]);
  const [error, setError] = useState("");
  useEffect(() => void pos.tabs().then((all) => setTabs(all.filter((t) => t.id !== from))).catch((e: PosError) => setError(e.message)), [from]);
  return (
    <Modal
      title={`Merge ${label} into another tab`}
      description="Everything on this tab moves to the one you choose, and this table is free."
      onClose={onClose}
      actions={
        <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border bg-white px-4 text-sm">
          Cancel
        </button>
      }
    >
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!tabs.length && !error && <p className="text-sm text-muted-foreground">There is no other open tab.</p>}
      <ul className="space-y-2">
        {tabs.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={async () => {
                try {
                  await pos.tabAction("merge", { id: from, intoTabId: t.id });
                  await onMerged();
                } catch (e) {
                  setError((e as PosError).message);
                }
              }}
              className="flex w-full items-center justify-between rounded-xl border border-border bg-white px-4 py-3 text-left text-sm hover:border-primary"
            >
              <span>
                <b>{t.label}</b> <span className="text-muted-foreground">tab {t.number}</span>
              </span>
              <span>{money(t.total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
