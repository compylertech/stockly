import { useState } from "react";
import { Empty, Pager, Pill, Section, Select, Td, Th, usePaged } from "../../components/ui";
import { fq } from "../../lib/domain";
import { theoreticalVsActual } from "../../lib/inventory";
import { useWs } from "../../lib/store";

export function Variance() {
  const { s } = useWs();
  const [days, setDays] = useState(30);
  const data = theoreticalVsActual(s, days);
  const { rows, pager } = usePaged(data, "panel", days);

  return (
    <Section
      title="Theoretical vs actual"
      sub="Ingredients recipes say were used, compared with other recorded use and count shortages"
      pad={false}
      action={
        <div className="w-40">
          <Select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </Select>
        </div>
      }
    >
      {data.length ? (
        <>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>Ingredient</Th>
                  <Th right>Used by recipes</Th>
                  <Th right>Other recorded use</Th>
                  <Th right>Count shortage</Th>
                  <Th right>Shortage vs recipes</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ item, recipes, other, shortage, percent }) => (
                  <tr key={item.id}>
                    <Td className="font-medium">{item.name}</Td>
                    <Td right>
                      {fq(recipes)} {item.unit}
                    </Td>
                    <Td right className="text-muted-foreground">
                      {other ? `${fq(other)} ${item.unit}` : "—"}
                    </Td>
                    <Td right className={shortage > 0 ? "text-danger" : "text-muted-foreground"}>
                      {shortage ? `${fq(shortage)} ${item.unit}` : "—"}
                    </Td>
                    <Td right>{percent !== null ? <Pill tone="danger">{percent.toFixed(1)}%</Pill> : <span className="text-muted-foreground">—</span>}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager {...pager} noun="items" />
          <p className="px-6 pb-5 pt-3 text-xs text-muted-foreground">
            Count shortages are approved count adjustments. A shortage that grows faster than recipe use points to over-portioning, unrecorded waste or loss.
          </p>
        </>
      ) : (
        <Empty title="Nothing to compare yet">Activate a recipe and record sales through it.</Empty>
      )}
    </Section>
  );
}
