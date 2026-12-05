import { Ranked, ShareBar } from "../../components/charts";
import { Pager, Section, Td, Th, usePaged } from "../../components/ui";
import { fd, fq, money } from "../../lib/domain";
import { foldOther, postedMoves, stockSummary, totals } from "../../lib/metrics";
import { useWs } from "../../lib/store";
import { Card, type Filters } from "./shared";

export function StockValue({ f }: { f: Filters }) {
  const { s, L } = useWs();
  const { types, rows } = stockSummary(s, f.range, f.dept);
  const flow = totals(s, postedMoves(s, f.range, f.dept));
  const { rows: shown, pager } = usePaged(rows, "main", `${f.range.t0}|${f.range.t1}|${f.dept}`);
  const byDept = s.cfg.departments
    .filter((d) => !f.dept || d === f.dept)
    .map((name) => ({ name, value: rows.filter((r) => r.item.dept === name).reduce((n, r) => n + r.value, 0) }));
  const quantity = (n: number, unit: string) =>
    n ? (
      <>
        {fq(n)} <span className="text-muted-foreground">{unit}</span>
      </>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Stock on hand" sub="Value at cost, right now">
          <div className="mb-4 font-display text-3xl tabular-nums">{money(rows.reduce((n, r) => n + r.value, 0))}</div>
          <ShareBar label={`Stock value by ${L.department.toLowerCase()}`} empty="Nothing in stock." fmt={money} parts={foldOther(byDept)} />
        </Card>
        <Card title="Money flow this period" sub="At cost" className="xl:col-span-2">
          <Ranked
            fmt={money}
            empty="No stock moved in this period."
            rows={[
              { key: "received", label: "Received", value: flow.received },
              { key: "used", label: "Used", value: flow.used },
              { key: "lost", label: "Lost (write-offs + count shortfall)", value: flow.losses },
              { key: "returned", label: "Returned to supplier", value: flow.returned },
            ]}
          />
        </Card>
      </div>
      <Section title="Stock summary" sub={`${fd(f.range.t0)} – ${fd(f.range.t1 - 1)} · posted movements only; pending requests excluded`} pad={false}>
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[1040px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                <Th>Item</Th>
                <Th>{L.department}</Th>
                {types.map((t) => (
                  <Th key={t.key} right>
                    {t.label}
                  </Th>
                ))}
                <Th right>Adjusted</Th>
                <Th right>Balance now</Th>
                <Th right>Value</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((r) => (
                <tr key={r.item.id} className="hover:bg-[#FCFCFD]">
                  <Td className="whitespace-nowrap font-medium">{r.item.name}</Td>
                  <Td className="whitespace-nowrap text-muted-foreground">{r.item.dept}</Td>
                  {r.byType.map((n, i) => (
                    <Td key={types[i].key} right>
                      {quantity(n, r.item.unit)}
                    </Td>
                  ))}
                  <Td right>{quantity(r.adjusted, r.item.unit)}</Td>
                  <Td right>
                    <span className="font-semibold">{fq(r.balance)}</span> <span className="text-muted-foreground">{r.item.unit}</span>
                  </Td>
                  <Td right>{money(r.value)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager {...pager} noun="items" />
      </Section>
    </>
  );
}
