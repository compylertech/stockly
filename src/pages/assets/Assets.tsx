import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Button, Empty, Input, Notice, Pager, Pill, Section, Select, StatCard, Tabs, Td, Th, usePaged } from "../../components/ui";
import { fd, money, pendingRetirement, userName, type Asset } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { AssetDialog, RetireAssetDialog, UpdateAssetDialog } from "./dialogs";

type Open = { kind: "register" } | { kind: "details" | "update" | "retire"; asset: Asset };

export function Assets() {
  const { s, can, L } = useWs();
  const [dialog, setDialog] = useState<Open | null>(null);
  const [tab, setTab] = useState<"active" | "retired">("active");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [category, setCategory] = useState("");
  const inService = s.assets.filter((x) => !x.retired);
  const retired = s.assets.filter((x) => x.retired);
  const broken = inService.filter((x) => x.cond !== "Working").length;
  const shown = (tab === "active" ? inService : retired).filter(
    (x) =>
      (!place || x.where === place) &&
      (!category || x.category === category) &&
      `${x.code} ${x.name} ${x.serial} ${x.model ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const { rows, pager } = usePaged(shown, "main", `${tab}|${query}|${place}|${category}`);
  const mayManage = can("asset.manage");
  const close = () => setDialog(null);

  return (
    <AppLayout title={L.assetsNav} eyebrow="Asset register">
      <div className="space-y-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Individually tracked equipment, each with an asset code. Repairs and installation change condition, never the purchase record. Moves and retirements
            keep a full history.
          </p>
          {mayManage && (
            <Button variant="success" onClick={() => setDialog({ kind: "register" })}>
              <Plus className="h-4 w-4" /> Register equipment
            </Button>
          )}
        </div>
        {!mayManage && <Notice>Your role sees the register read-only. Roles with the equipment permission register, update and retire assets.</Notice>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="In service" value={inService.length} sub={`${new Set(inService.map((x) => x.where)).size} places`} />
          <StatCard label="Value at cost" value={money(inService.reduce((n, x) => n + (x.cost || 0), 0))} sub="In service" />
          <StatCard label="In repair" value={broken} sub="Not working or damaged" tone={broken ? "danger" : "success"} />
          <StatCard label="Retired" value={retired.length} sub="Kept for audit" />
        </div>

        <Section title="Register" sub="Search, or filter by place and category" pad={false}>
          <div className="px-4 sm:px-6">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                ["active", "In service", inService.length],
                ["retired", "Retired", retired.length],
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-3 px-4 py-4 sm:px-6">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search equipment"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Code, name, serial or model"
                className="pl-9"
              />
            </div>
            <div className="w-full sm:w-48">
              <Select aria-label="Place" value={place} onChange={(e) => setPlace(e.target.value)}>
                <option value="">All places</option>
                {[...new Set(s.assets.map((x) => x.where))].sort().map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </Select>
            </div>
            <div className="w-full sm:w-48">
              <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {s.cfg.assetCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </div>
          </div>
          <div role="tabpanel" className="border-t border-border">
            <div tabIndex={0} className="overflow-x-auto">
              <table className="w-full min-w-[960px]">
                <thead className="bg-[#FCFCFD]">
                  <tr>
                    <Th>Code</Th>
                    <Th>Name · model</Th>
                    <Th>Category</Th>
                    <Th>Place</Th>
                    <Th>{tab === "active" ? "Condition" : "Retired"}</Th>
                    <Th>Purchased</Th>
                    <Th right>Cost</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((x) => (
                    <tr key={x.code} className="hover:bg-[#FCFCFD]">
                      <Td className="whitespace-nowrap font-mono text-xs">{x.code}</Td>
                      <Td>
                        <div className="font-medium">{x.name}</div>
                        {x.model && <div className="text-xs text-muted-foreground">{x.model}</div>}
                      </Td>
                      <Td className="text-muted-foreground">{x.category || "—"}</Td>
                      <Td>{x.where}</Td>
                      <Td>
                        {x.retired ? (
                          <span className="block max-w-[220px] text-xs text-muted-foreground">
                            {x.retired.reason}
                            <br />
                            {userName(s, x.retired.by)} · {fd(x.retired.ts)}
                          </span>
                        ) : (
                          <div className="flex flex-col items-start gap-1">
                            <Pill tone={x.cond === "Working" ? "success" : "danger"}>{x.cond}</Pill>
                            {!x.inst && <Pill tone="warning">Not installed</Pill>}
                            {pendingRetirement(x) && <Pill tone="info">Retirement waiting</Pill>}
                          </div>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{x.purchased ? fd(Date.parse(x.purchased)) : "—"}</Td>
                      <Td right>{x.cost ? money(x.cost) : "—"}</Td>
                      <Td right>
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" aria-label={`Details of ${x.code}`} onClick={() => setDialog({ kind: "details", asset: x })}>
                            Details
                          </Button>
                          {mayManage && !x.retired && (
                            <>
                              <Button size="sm" variant="ghost" aria-label={`Update ${x.code}`} onClick={() => setDialog({ kind: "update", asset: x })}>
                                Update
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Retire ${x.code}`}
                                disabled={!!pendingRetirement(x)}
                                onClick={() => setDialog({ kind: "retire", asset: x })}
                              >
                                Retire
                              </Button>
                            </>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...pager} noun="assets" />
            {!shown.length && (
              <Empty title={s.assets.length ? "Nothing matches" : "No equipment registered yet"}>
                {s.assets.length ? "Try another search or filter." : "Register each machine or appliance with its place and condition."}
              </Empty>
            )}
          </div>
        </Section>
      </div>
      {dialog?.kind === "register" && <AssetDialog onClose={close} />}
      {dialog?.kind === "details" && <AssetDialog asset={dialog.asset} onClose={close} />}
      {dialog?.kind === "update" && <UpdateAssetDialog asset={dialog.asset} onClose={close} />}
      {dialog?.kind === "retire" && <RetireAssetDialog asset={dialog.asset} onClose={close} />}
    </AppLayout>
  );
}
