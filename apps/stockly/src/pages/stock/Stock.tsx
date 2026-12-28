import { Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MoveDialog } from "../../components/MoveDialog";
import { Button, Empty, Input, Notice, Pager, Pill, Select, Tabs, Td, Th, usePaged } from "../../components/ui";
import {
  canMoveItem,
  fd,
  fdt,
  fq,
  itemById,
  locationName,
  money,
  moveType,
  onHand,
  userName,
  type Item,
  type Status,
  type Tone,
  spaceName,
  unitCost,
  mayReverse,
  reversalOf,
  itemLabel,
  type Move,
} from "../../lib/domain";
import { moveSign, stockRows } from "../../lib/inventory";
import { useStore, useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { server, type PosItem } from "../../server/api";
import { ItemDialog } from "./ItemDialog";
import { ReverseDialog } from "./ReverseDialog";

const TABS = ["onhand", "ledger", "catalogue"] as const;
type Tab = (typeof TABS)[number];

const STATUS: Record<Status, [string, Tone]> = { posted: ["Posted", "success"], pending: ["Waiting", "info"], rejected: ["Rejected", "neutral"] };

export function Stock() {
  const { s, me, can, role, L } = useWs();
  const { history, historyLoading, loadMoreHistory } = useStore();
  const older = history ? history.movementsTotal - history.movements : 0;
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab") as Tab;
  const tab: Tab = TABS.includes(asked) ? asked : "onhand";
  const ownDeptOnly = !can("stock.all_depts") && !can("approval.decide") && s.cfg.departments.includes(me.dept);
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState(ownDeptOnly ? me.dept : "");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [moving, setMoving] = useState<{ item?: string; type?: string } | null>(null);
  const [editing, setEditing] = useState<Item | "new" | null>(null);

  const [reversing, setReversing] = useState<Move | null>(null);
  // Which items the till sells, when this person may ask (null: unknown, so no flag is shown).
  const [posRows, setPosRows] = useState<PosItem[] | null>(null);
  const atPos = useMemo(() => (posRows ? new Set(posRows.filter((r) => r.selling).map((r) => r.itemId)) : null), [posRows]);
  const [posFilter, setPosFilter] = useState<"" | "yes" | "no">("");
  useEffect(() => {
    if (!s.cfg.remote) return;
    server
      .posItems()
      .then((rows) => setPosRows(Array.isArray(rows) ? rows : null))
      .catch(() => setPosRows(null));
    // Reload after an edit, which can change what is on sale.
  }, [s.cfg.remote, editing]);

  const matches = (text: string, itemDept: string) => (!dept || itemDept === dept) && text.toLowerCase().includes(query.trim().toLowerCase());
  const onHandRows = stockRows(s)
    .filter((r) =>
      matches([r.item.name, r.item.sku, locationName(s, r.item.home), ...r.lots.flatMap((l) => [locationName(s, l.loc), l.batch])].join(" "), r.item.dept),
    )
    .sort((x, y) => x.item.dept.localeCompare(y.item.dept) || x.item.name.localeCompare(y.item.name));
  const ledger = [...s.mv]
    .sort((x, y) => y.ts - x.ts || y.no - x.no)
    .filter((m) => {
      const item = itemById(s, m.item)!;
      return (
        (!typeFilter || m.type === typeFilter) &&
        (!statusFilter || m.status === statusFilter) &&
        matches(
          [
            itemLabel(item),
            item.sku,
            m.ref,
            m.reason,
            m.state ?? "",
            m.batch,
            locationName(s, m.from),
            locationName(s, m.to),
            m.space ? spaceName(s, m.space) : "",
            userName(s, m.actor),
          ].join(" "),
          item.dept,
        )
      );
    });
  const catalogue = s.items
    .filter((i) => matches([i.name, i.sku, locationName(s, i.home)].join(" "), i.dept))
    .filter((i) => !atPos || !posFilter || atPos.has(i.id) === (posFilter === "yes"));

  const filterKey = `${query}|${dept}|${typeFilter}|${statusFilter}|${posFilter}`;
  const onHandPage = usePaged(onHandRows, "main", filterKey);
  const ledgerPage = usePaged(ledger, "main", filterKey);
  const cataloguePage = usePaged(catalogue, "main", filterKey);

  const typesFor = (item: Item) => s.cfg.moveTypes.filter((t) => canMoveItem(s, me, item, t));
  const canRecord = s.items.some((item) => typesFor(item).length);
  // A row's Record button starts on a type that takes stock out, when the role has one.
  const recordRow = (item: Item) => {
    const types = typesFor(item);
    setMoving({ item: item.id, type: (types.find((t) => t.from && !t.to) ?? types[0]).key });
  };
  const ledgerTypes = [...new Set(s.mv.map((m) => m.type))];
  const empty = (tab === "onhand" && !onHandRows.length) || (tab === "ledger" && !ledger.length) || (tab === "catalogue" && !catalogue.length);

  return (
    <AppLayout title={L.consumables} eyebrow="Consumables ledger">
      <div className="space-y-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-xl text-sm text-muted-foreground">
            Everything that gets used up, sold or dispatched. Balances come only from posted movements; nobody edits a figure directly.
          </p>
          <div className="flex gap-2">
            {can("catalogue.manage") && (
              <Button variant="outline" onClick={() => setEditing("new")}>
                Add Stock Item
              </Button>
            )}
            {canRecord && (
              <Button variant="success" onClick={() => setMoving({})}>
                <Plus className="h-4 w-4" /> Record movement
              </Button>
            )}
          </div>
        </div>
        {!canRecord && s.items.length > 0 && (
          <Notice>As {role.label.toLowerCase()} you can view stock here. Movements are recorded by roles with that permission.</Notice>
        )}

        <div className="card-elevated">
          <div className="px-4 pt-3 sm:px-6">
            <Tabs
              value={tab}
              onChange={(next) => setParams({ tab: next }, { replace: true })}
              items={[
                ["onhand", "On hand", onHandRows.length],
                ["ledger", "Movement ledger", ledger.length],
                ["catalogue", "Catalogue", catalogue.length],
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-3 px-4 py-4 sm:px-6">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search item, SKU, ${L.location.toLowerCase()}, batch`}
                className="pl-9"
              />
            </div>
            <div className="w-full sm:w-52">
              <Select aria-label={L.department} value={dept} onChange={(e) => setDept(e.target.value)}>
                <option value="">All {L.departments.toLowerCase()}</option>
                {s.cfg.departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </div>
            {tab === "catalogue" && atPos && (
              <div className="w-full sm:w-44">
                <Select aria-label="Sold at POS" value={posFilter} onChange={(e) => setPosFilter(e.target.value as "" | "yes" | "no")}>
                  <option value="">All items</option>
                  <option value="yes">Sold at POS</option>
                  <option value="no">Not sold at POS</option>
                </Select>
              </div>
            )}
            {tab === "ledger" && (
              <>
                <div className="w-full sm:w-48">
                  <Select aria-label="Movement type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                    <option value="">All movements</option>
                    {ledgerTypes.map((key) => (
                      <option key={key} value={key}>
                        {moveType(s, key).label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-full sm:w-40">
                  <Select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">Any status</option>
                    {Object.entries(STATUS).map(([key, [label]]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </>
            )}
          </div>

          <div role="tabpanel" className="border-t border-border">
            <div tabIndex={0} className="overflow-x-auto">
              {tab === "onhand" && (
                <table className="w-full min-w-[820px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>Stock Item</Th>
                      <Th>{L.department}</Th>
                      <Th>Kept in</Th>
                      <Th>Batch · expiry</Th>
                      <Th right>On hand</Th>
                      <Th>Status</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {onHandPage.rows.map(({ item, lots, total, status }) => {
                      const places = [...new Set(lots.map((l) => l.loc))];
                      const batched = lots.filter((l) => l.batch);
                      return (
                        <tr key={item.id} className="hover:bg-[#FCFCFD]">
                          <Td>
                            <div className="whitespace-nowrap font-medium">{itemLabel(item)}</div>
                            <div className="font-mono text-xs text-muted-foreground">{item.sku}</div>
                            {item.track && <div className="mt-1"><Pill tone="info" dot={false}>Tracked as {L.reusable.toLowerCase()}</Pill></div>}
                          </Td>
                          <Td className="text-muted-foreground">{item.dept}</Td>
                          <Td className="whitespace-nowrap">{(places.length ? places : [item.home]).map((id) => locationName(s, id)).join(", ")}</Td>
                          <Td>
                            {batched.length ? (
                              <ul className="space-y-1">
                                {batched.map((l) => (
                                  <li key={l.loc + l.batch} className="whitespace-nowrap text-xs">
                                    <span className="font-mono">{l.batch}</span>
                                    <span className="text-muted-foreground">
                                      {" "}
                                      · {fq(l.qty)} {item.unit}
                                      {places.length > 1 ? ` at ${locationName(s, l.loc)}` : ""} ·{" "}
                                      {l.expiry ? `${fd(Date.parse(l.expiry))} (${l.days} days)` : "no expiry"}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </Td>
                          <Td right>
                            <span className="font-medium">{fq(total)}</span> <span className="text-muted-foreground">{item.unit}</span>
                          </Td>
                          <Td>
                            <Pill tone={status.tone}>{status.label}</Pill>
                          </Td>
                          <Td right>
                            {typesFor(item).length > 0 && (
                              <Button size="sm" variant="ghost" onClick={() => recordRow(item)} aria-label={`Record movement of ${item.name}`}>
                                Record
                              </Button>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {tab === "ledger" && (
                <table className="w-full min-w-[1180px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>No.</Th>
                      <Th>When</Th>
                      <Th>Movement</Th>
                      <Th>Stock Item</Th>
                      <Th right>Qty</Th>
                      <Th>From</Th>
                      <Th>To</Th>
                      <Th>Reference</Th>
                      <Th>By</Th>
                      <Th>Status</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ledgerPage.rows.map((m) => {
                      const item = itemById(s, m.item)!;
                      const [label, tone] = STATUS[m.status];
                      const reversal = reversalOf(s, m.id);
                      const original = m.reverses ? s.mv.find((x) => x.id === m.reverses) : undefined;
                      return (
                        <tr key={m.id} className="hover:bg-[#FCFCFD]">
                          <Td className="font-mono text-xs text-muted-foreground">#{m.no}</Td>
                          <Td className="whitespace-nowrap text-muted-foreground">{fdt(m.ts)}</Td>
                          <Td>
                            <Pill tone="neutral" dot={false}>
                              {moveType(s, m.type).label}
                              {original ? ` of #${original.no}` : ""}
                            </Pill>
                            {m.state && <div className="mt-1 whitespace-nowrap text-xs font-medium text-primary">State: {m.state}</div>}
                            {m.reason && <div className="mt-1 max-w-[220px] text-xs text-muted-foreground">{m.reason}</div>}
                          </Td>
                          <Td>
                            {itemLabel(item)}
                            {m.batch && <div className="font-mono text-xs text-muted-foreground">{m.batch}</div>}
                          </Td>
                          <Td right>
                            {moveSign(m)}
                            {fq(m.qty)} {item.unit}
                          </Td>
                          <Td className="whitespace-nowrap">{m.from ? locationName(s, m.from) : "—"}</Td>
                          <Td className="whitespace-nowrap">{m.space ? spaceName(s, m.space) : m.to ? locationName(s, m.to) : "—"}</Td>
                          <Td className="font-mono text-xs">{m.ref || "—"}</Td>
                          <Td className="whitespace-nowrap">
                            {userName(s, m.actor)}
                            {m.approver && (
                              <div className="text-xs text-muted-foreground">
                                {m.status === "rejected" ? "✕" : "✓"} {userName(s, m.approver)}
                              </div>
                            )}
                          </Td>
                          <Td>
                            <Pill tone={tone}>{label}</Pill>
                            {reversal && (
                              <div className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                                {reversal.status === "posted" ? "Reversed" : "Reversal waiting"} · #{reversal.no}
                              </div>
                            )}
                          </Td>
                          <Td right>
                            {mayReverse(s, me, m) && (
                              <Button size="sm" variant="ghost" onClick={() => setReversing(m)} aria-label={`Reverse #${m.no}`}>
                                Reverse
                              </Button>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {tab === "catalogue" && (
                <table className="w-full min-w-[1140px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>SKU</Th>
                      <Th>Stock Item</Th>
                      <Th>{L.department}</Th>
                      <Th>Unit</Th>
                      <Th right>Reorder at</Th>
                      <Th right>On hand</Th>
                      <Th>Kept in</Th>
                      <Th right>Unit cost</Th>
                      <Th right>Value</Th>
                      <Th>Batches</Th>
                      {atPos && <Th>POS</Th>}
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {cataloguePage.rows.map((item) => {
                      const total = onHand(s, item.id);
                      return (
                        <tr key={item.id} className="hover:bg-[#FCFCFD]">
                          <Td className="whitespace-nowrap font-mono text-xs">{item.sku}</Td>
                          <Td className="whitespace-nowrap font-medium">
                            {itemLabel(item)}
                            {item.track && <div className="mt-1"><Pill tone="info" dot={false}>Tracked as {L.reusable.toLowerCase()}</Pill></div>}
                          </Td>
                          <Td className="text-muted-foreground">{item.dept}</Td>
                          <Td>{item.unit}</Td>
                          <Td right>{fq(item.reorder)}</Td>
                          <Td right>{fq(total)}</Td>
                          <Td className="whitespace-nowrap text-muted-foreground">{locationName(s, item.home)}</Td>
                          <Td right className="text-muted-foreground">
                            {money(unitCost(s, item.id))}
                            {!item.cost && unitCost(s, item.id) > 0 && <div className="whitespace-nowrap text-xs">from components</div>}
                          </Td>
                          <Td right>{money(total * unitCost(s, item.id))}</Td>
                          <Td>
                            {item.exp ? (
                              <Pill tone="info" dot={false}>
                                Expiry tracked
                              </Pill>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </Td>
                          {atPos && (
                            <Td>
                              {atPos.has(item.id) ? (
                                <Pill tone="success" dot={false}>
                                  Sold at POS
                                </Pill>
                              ) : (
                                <span className="text-muted-foreground">Stock only</span>
                              )}
                            </Td>
                          )}
                          <Td right>
                            {can("catalogue.manage") && (
                              <Button size="sm" variant="ghost" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}>
                                Edit
                              </Button>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            {tab === "onhand" && <Pager {...onHandPage.pager} noun="items" />}
            {tab === "ledger" && <Pager {...ledgerPage.pager} noun="movements" />}
            {tab === "ledger" && history && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-3 text-sm">
                <span role="status" className="text-muted-foreground">
                  Showing the newest {history.movements.toLocaleString()} of {history.movementsTotal.toLocaleString()} movements.
                </span>
                {older > 0 && (
                  <Button size="sm" variant="outline" disabled={historyLoading} onClick={() => void loadMoreHistory()}>
                    {historyLoading ? "Loading…" : `Show ${Math.min(older, 2000).toLocaleString()} older`}
                  </Button>
                )}
              </div>
            )}
            {tab === "catalogue" && <Pager {...cataloguePage.pager} noun="items" />}
            {empty && (
              <Empty title={s.items.length ? "Nothing matches" : "No items yet"}>
                {s.items.length ? "Try another search or filter." : "Add items to the catalogue, then receive their opening stock."}
              </Empty>
            )}
          </div>
        </div>
      </div>
      {moving && <MoveDialog itemId={moving.item} type={moving.type} onClose={() => setMoving(null)} />}
      {reversing && <ReverseDialog move={reversing} onClose={() => setReversing(null)} />}
      {editing && <ItemDialog item={editing === "new" ? undefined : editing} pos={posRows} onClose={() => setEditing(null)} />}
    </AppLayout>
  );
}
