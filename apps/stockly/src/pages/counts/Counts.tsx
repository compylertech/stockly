import { useRef, useState } from "react";
import { Button, Empty, Pager, Pill, Section, Select, StatCard, Tabs, Td, Th, usePaged } from "../../components/ui";
import { useRun } from "../../components/useRun";
import {
  COUNT_DUE_DAYS,
  assetPlacesInUse,
  balances,
  countCoverage,
  fd,
  fdt,
  homeState,
  itemById,
  locationName,
  mayCountItem,
  money,
  userName,
  type Count,
  type CountKind,
  type CoverageRow,
  type WorkspaceState,
} from "../../lib/domain";
import { monthCounts } from "../../lib/inventory";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { AssetSheet } from "./AssetSheet";
import { HistoryRow } from "./HistoryRow";
import { ReusableSheet } from "./ReusableSheet";
import { StockSheet } from "./StockSheet";

const firstScope = (s: WorkspaceState, kind: CountKind) =>
  kind === "stock" ? (s.cfg.locations[0]?.id ?? "") : kind === "reusable" ? homeState(s) : (assetPlacesInUse(s)[0] ?? "");

function status(row: CoverageRow) {
  if (!row.holding) return <Pill tone="neutral">Empty</Pill>;
  if (!row.last) return <Pill tone="warning">Never</Pill>;
  if (row.due) return <Pill tone="warning">Due · {row.days} days ago</Pill>;
  return <Pill tone="success">Counted</Pill>;
}

export function Counts() {
  const { s, me, can, a, L } = useWs();
  /** A store is only worth opening if it holds, or should hold, something this person may count. */
  const hasOwn = (loc: string) =>
    [...balances(s)].some(([key, qty]) => qty !== 0 && key.split("|")[1] === loc && mayCountItem(s, me, itemById(s, key.split("|")[0])!)) ||
    s.items.some((i) => i.home === loc && mayCountItem(s, me, i));
  const run = useRun();
  const sheetRef = useRef<HTMLDivElement>(null);
  const stockRoles = can("count.submit") || can("approval.decide");
  const kinds: [CountKind, string][] = [
    ...(stockRoles ? [["stock", L.consumables] as [CountKind, string]] : []),
    // Counting linen isn't on the server yet.
    ...(s.cfg.modules.reusables && stockRoles && !s.cfg.remote ? [["reusable", L.reusableNav] as [CountKind, string]] : []),
    ...(s.cfg.modules.assets && (stockRoles || can("asset.manage")) ? [["asset", L.assetsNav] as [CountKind, string]] : []),
  ];
  const coverage = countCoverage(s).filter((c) => kinds.some(([k]) => k === c.kind));
  const [sheet, setSheet] = useState(() => {
    const kind = kinds[0]?.[0] ?? "stock";
    return {
      kind,
      scope: coverage.find((c) => c.kind === kind && c.holding > 0 && (kind !== "stock" || hasOwn(c.scope)))?.scope ?? firstScope(s, kind),
      draft: undefined as Count | undefined,
      key: 0,
    };
  });
  const [area, setArea] = useState("all");

  const open = (kind: CountKind, scope: string, draft?: Count) => {
    setSheet((x) => ({ kind, scope, draft, key: x.key + 1 }));
    setTimeout(() => sheetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  };
  // A fresh sheet after submitting or saving, so it is no longer tied to the draft.
  const refresh = () => setSheet((x) => ({ ...x, draft: undefined, key: x.key + 1 }));

  const kindName = (kind: CountKind) => kinds.find(([k]) => k === kind)?.[1] ?? kind;
  const placeName = (c: Count) => ((c.kind ?? "stock") === "stock" ? locationName(s, c.loc) : c.loc);
  const countLabel = (c: Count) => `${kindName(c.kind ?? "stock")} · ${placeName(c)}`;
  const areaKey = (c: Count) => `${c.kind ?? "stock"}:${c.loc}`;
  const done = s.counts.filter((c) => c.status !== "Draft").sort((x, y) => y.ts - x.ts);
  const drafts = s.counts.filter((c) => c.status === "Draft" && kinds.some(([k]) => k === (c.kind ?? "stock")));
  const history = done.filter((c) => area === "all" || areaKey(c) === area);
  const areas = [...new Map(done.map((c) => [areaKey(c), countLabel(c)]))];
  const month = monthCounts(s);
  const overdue = coverage.filter((c) => c.due).length;
  const coveragePage = usePaged(coverage, "panel");
  const historyPage = usePaged(history, "panel", area);
  const sheetProps = { scope: sheet.scope, draft: sheet.draft, onDone: refresh };

  return (
    <AppLayout title="Stock counts" eyebrow="Physical verification">
      <div className="space-y-8">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Count every area on a schedule: stock in each {L.location.toLowerCase()}, {L.reusable.toLowerCase()} in each state, and equipment in each{" "}
          {L.space.toLowerCase()} or work area. Differences never overwrite records. They go to an independent reviewer first.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Counts this month" value={month.counts} sub={`${drafts.length} draft${drafts.length === 1 ? "" : "s"} in progress`} />
          <StatCard label="Lines counted" value={month.lines} sub="This month" />
          <StatCard
            label="Net variance value"
            value={money(month.value)}
            sub="Stock counts this month, at cost"
            tone={month.value < 0 ? "danger" : undefined}
          />
          <StatCard label="Areas overdue" value={overdue} sub={`Not counted in ${COUNT_DUE_DAYS} days, or never`} tone={overdue ? "warning" : "success"} />
        </div>

        <Section title="Count coverage" sub="Every area that holds something, and when it was last verified" pad={false}>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>Area</Th>
                  <Th>Kind</Th>
                  <Th right>Items held</Th>
                  <Th>Last counted</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {coveragePage.rows.map((row) => (
                  <tr key={row.kind + row.scope} className="hover:bg-[#FCFCFD]">
                    <Td className="font-medium">{row.label}</Td>
                    <Td className="text-muted-foreground">{kindName(row.kind)}</Td>
                    <Td right>
                      {row.holding} <span className="text-muted-foreground">{row.kind === "stock" ? "lines" : row.kind === "reusable" ? "pcs" : "assets"}</span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {row.last ? (
                        <>
                          {fd(row.last.ts)}
                          <div className="text-xs text-muted-foreground">
                            {userName(s, row.last.actor)} · {row.last.no}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Never</span>
                      )}
                    </Td>
                    <Td>{status(row)}</Td>
                    <Td right>
                      {row.holding > 0 &&
                        (can("count.submit") || (row.kind === "asset" && can("asset.manage"))) &&
                        (row.kind !== "stock" || hasOwn(row.scope)) && (
                          <Button
                            size="sm"
                            variant={row.due ? "primary" : "ghost"}
                            onClick={() => open(row.kind, row.scope)}
                            aria-label={`Count ${row.label} now`}
                          >
                            Count now
                          </Button>
                        )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...coveragePage.pager} noun="areas" />
        </Section>

        {drafts.length > 0 && (
          <Section title="Drafts" sub="Counts saved part-way through">
            <ul className="divide-y divide-border">
              {drafts.map((d) => {
                const filled = d.lines.filter((l) => ((d.kind ?? "stock") === "asset" ? l.found !== undefined : Number.isFinite(l.cnt))).length;
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{countLabel(d)}</div>
                      <div className="text-xs text-muted-foreground">
                        Started by {userName(s, d.actor)} · saved {fdt(d.ts)} · {filled} of {d.lines.length} lines entered{d.blind ? " · blind" : ""}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        if (run(await a.discardDraft(d.id)) && sheet.draft?.id === d.id) refresh();
                      }}
                    >
                      Discard
                    </Button>
                    {((d.kind ?? "stock") !== "stock" || d.lines.every((l) => mayCountItem(s, me, itemById(s, l.item)!))) && (
                      <Button size="sm" onClick={() => open(d.kind ?? "stock", d.loc, d)}>
                        Resume
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        <div ref={sheetRef} className="card-elevated scroll-mt-20">
          <div className="border-b border-border px-6 pb-4 pt-6">
            <h2 className="font-display text-2xl leading-none">Count sheet</h2>
            <p className="mt-1.5 text-xs text-muted-foreground">System figures are frozen when you submit.</p>
          </div>
          <div className="px-4 pt-2 sm:px-6">
            <Tabs value={sheet.kind} onChange={(kind) => open(kind, firstScope(s, kind))} items={kinds} />
          </div>
          <div role="tabpanel" className="p-4 sm:p-6">
            {sheet.kind === "stock" && <StockSheet key={sheet.key} {...sheetProps} />}
            {sheet.kind === "reusable" && <ReusableSheet key={sheet.key} {...sheetProps} />}
            {sheet.kind === "asset" && <AssetSheet key={sheet.key} {...sheetProps} />}
          </div>
        </div>

        <Section
          title="Count history"
          sub="Variance = counted − expected"
          pad={false}
          action={
            <div className="w-64">
              <Select aria-label="Filter history by area" value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="all">All areas</option>
                {areas.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          }
        >
          {historyPage.rows.map((c) => (
            <HistoryRow key={c.id} count={c} label={countLabel(c)} />
          ))}
          <Pager {...historyPage.pager} noun="counts" />
          {!done.length && <Empty title="No counts yet">Start with the areas marked “Never” above.</Empty>}
        </Section>
      </div>
    </AppLayout>
  );
}
