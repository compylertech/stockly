import { Utensils, Package, Pause, Pencil, Play, Plus } from "lucide-react";
import { useState } from "react";
import { Button, Empty, Pager, Pill, Section, Td, Th, cx, usePaged } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { fq, itemById, money, onHand, userName, type Recipe, type WorkspaceState, unitCost } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { AppLayout } from "../../layouts/AppLayout";
import { RecipeDialog } from "./RecipeDialog";
import { UseRecipeDialog } from "./UseRecipeDialog";
import { Variance } from "./Variance";

export const recipeCost = (s: WorkspaceState, recipe: Recipe) => recipe.lines.reduce((sum, l) => sum + l.qty * unitCost(s, l.item), 0);

export function Recipes() {
  const { s, me, a, can, L } = useWs();
  const run = useRun();
  const dishes = s.recipes.filter((r) => r.kind === "menu");
  const kits = s.recipes.filter((r) => r.kind === "kit");
  // A warehouse has no dishes: unless it already holds some, only kits are offered and "Recipes" is never shown.
  const kitsOnly = s.cfg.template === "warehouse" && !dishes.length;
  const [picked, setKind] = useState<Recipe["kind"]>(dishes.length || !kits.length ? "menu" : "kit");
  const kind: Recipe["kind"] = kitsOnly ? "kit" : picked;
  const [editing, setEditing] = useState<Recipe | "new" | null>(null);
  const [using, setUsing] = useState<Recipe | null>(null);
  const list = kind === "menu" ? dishes : kits;
  const { rows, pager } = usePaged(list, "main", kind);
  const menu = kind === "menu";

  const mayUse = (r: Recipe) => r.active && can("stock.use") && (can("stock.all_depts") || r.dept === me.dept);
  const components = (r: Recipe) =>
    r.lines
      .map((l) => {
        const item = itemById(s, l.item);
        return `${fq(l.qty)} ${item?.unit} ${item?.name}`;
      })
      .join(" · ");
  const status = (r: Recipe) =>
    r.active ? (
      <Pill tone="success">Active</Pill>
    ) : r.activatedBy ? (
      // Pausing keeps who activated it; editing clears that and needs a fresh test.
      <Pill tone="neutral">Paused</Pill>
    ) : (
      <Pill tone="warning">Awaiting activation</Pill>
    );
  // Whether the till sells it: only an active dish, on a workspace with a till.
  const atPos = (r: Recipe) =>
    r.active && r.kind === "menu" && s.cfg.remote ? (
      <Pill tone="info" dot={false}>
        At POS
      </Pill>
    ) : (
      "—"
    );
  const activatedBy = (r: Recipe) => (r.active && r.activatedBy ? userName(s, r.activatedBy) : "—");
  const actions = (r: Recipe) => (
    <div className="flex justify-end gap-1">
      {mayUse(r) && (
        <Button size="sm" onClick={() => setUsing(r)}>
          {r.kind === "menu" ? "Record sale" : "Assemble"}
        </Button>
      )}
      {can("approval.decide") && (
        <Button size="sm" variant="ghost" onClick={async () => run(await a.setRecipeActive(r.id, !r.active))}>
          {r.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} {r.active ? "Pause" : "Activate"}
        </Button>
      )}
      {can("catalogue.manage") && (
        <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      )}
    </div>
  );
  const choices = [
    ["menu", "Recipes", "Dishes and drinks. Selling one deducts its ingredients.", dishes.length, Utensils],
    ["kit", "Kits & bundles", "Packs made from other items. Assembling one adds it to stock.", kits.length, Package],
  ] as const;

  return (
    <AppLayout title={L.recipesNav} eyebrow="Bills of materials">
      <div className="space-y-8">
        {!kitsOnly && (
        <div className="grid gap-4 sm:grid-cols-2">
          {choices.map(([key, title, body, count, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setKind(key)}
              aria-pressed={kind === key}
              className={cx(
                "card-elevated-sm flex items-start gap-4 p-5 text-left transition-colors",
                kind === key ? "!border-primary !bg-primary-soft" : "hover:!border-[#CBD5E1]",
              )}
            >
              <span
                className={cx(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                  kind === key ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-display text-lg leading-tight">
                  {title}
                  <span className="rounded-full bg-white px-2 text-xs font-medium text-secondary-foreground ring-1 ring-border">{count}</span>
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{body}</span>
              </span>
            </button>
          ))}
        </div>
        )}

        <Section
          title={menu ? "Recipes" : kitsOnly ? L.recipesNav : "Kits & bundles"}
          sub={`${list.filter((r) => r.active).length} active · ${list.filter((r) => !r.active).length} not active · new or edited ones need an approver before they touch stock`}
          pad={false}
          action={
            can("catalogue.manage") && (
              <Button variant="success" onClick={() => setEditing("new")}>
                <Plus className="h-4 w-4" /> {menu ? "New recipe" : "New kit"}
              </Button>
            )
          }
        >
          {list.length ? (
            <>
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[920px]">
                  <thead className="bg-[#FCFCFD]">
                    <tr>
                      <Th>{menu ? "Recipe" : "Kit"}</Th>
                      {!menu && <Th>Output item</Th>}
                      <Th>{menu ? "Ingredients per portion" : "Components per kit"}</Th>
                      <Th right>{menu ? "Cost per portion" : "Cost per kit"}</Th>
                      <Th>{menu ? "Recipe status" : "Kit status"}</Th>
                      {menu && <Th>POS</Th>}
                      <Th>User</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => {
                      const output = r.output ? itemById(s, r.output) : undefined;
                      return (
                        <tr key={r.id} className="hover:bg-[#FCFCFD]">
                          <Td>
                            <div className="font-medium">{r.name}</div>
                            <div className="text-xs text-muted-foreground">Owned by {r.dept}</div>
                          </Td>
                          {!menu && (
                            <Td>
                              {output ? (
                                <>
                                  {output.name}
                                  <div className="text-xs text-muted-foreground">
                                    {fq(onHand(s, output.id))} {output.unit} in stock
                                  </div>
                                </>
                              ) : (
                                "—"
                              )}
                            </Td>
                          )}
                          <Td className="max-w-[360px] text-muted-foreground">{components(r)}</Td>
                          <Td right>{money(recipeCost(s, r))}</Td>
                          <Td>{status(r)}</Td>
                          {menu && <Td>{atPos(r)}</Td>}
                          <Td className="whitespace-nowrap">{activatedBy(r)}</Td>
                          <Td right>{actions(r)}</Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager {...pager} noun={menu ? "recipes" : "kits"} />
            </>
          ) : (
            <Empty title={menu ? "No recipes yet" : "No kits yet"}>
              {menu
                ? "Add a dish or drink with the ingredients for one portion."
                : "Add a pack, choose the catalogue item it becomes, and list what goes into one."}
            </Empty>
          )}
        </Section>

        {menu && <Variance />}
      </div>
      {editing && (
        <RecipeDialog kind={editing === "new" ? kind : editing.kind} recipe={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {using && <UseRecipeDialog recipe={using} onClose={() => setUsing(null)} />}
    </AppLayout>
  );
}
