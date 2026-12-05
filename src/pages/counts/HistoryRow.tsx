import { useState } from "react";
import { Pill, cx } from "../../components/ui";
import { fdt, fq, itemById, money, reusableName, round3, userName, type Count, type Status } from "../../lib/domain";
import { countValue } from "../../lib/inventory";
import { useWs } from "../../lib/store";

const outcome = (status?: Status) =>
  status === "posted" ? (
    <Pill tone="success">Adjusted</Pill>
  ) : status === "rejected" ? (
    <Pill tone="neutral">Rejected</Pill>
  ) : (
    <Pill tone="info">In review</Pill>
  );

export function HistoryRow({ count, label }: { count: Count; label: string }) {
  const { s } = useWs();
  const [open, setOpen] = useState(false);
  const kind = count.kind ?? "stock";
  const off = count.lines.filter((l) => (kind === "asset" ? !l.found : round3(l.cnt - l.exp) !== 0)).length;
  const value = countValue(s, count);

  return (
    <div className="border-t border-border first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-3 px-6 py-4 text-left hover:bg-[#FCFCFD]"
      >
        <span className="font-mono text-xs text-muted-foreground">{count.no}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{label}</span>
          <span className="block text-xs text-muted-foreground">
            {fdt(count.ts)} · {userName(s, count.actor)} · {count.lines.length} line{count.lines.length === 1 ? "" : "s"}
            {count.blind ? " · blind" : ""}
            {count.partial ? " · partial" : ""}
          </span>
        </span>
        {value !== 0 && <span className="text-sm font-medium text-danger">{money(value)}</span>}
        {off ? (
          <Pill tone="warning">
            {off} {kind === "asset" ? "missing" : `variance${off > 1 ? "s" : ""}`}
          </Pill>
        ) : (
          <Pill tone="success">{kind === "asset" ? "All found" : "Matches"}</Pill>
        )}
      </button>
      {open && (
        <ul className="mx-6 mb-4 divide-y divide-border rounded-lg border border-border">
          {count.lines.map((line, i) => {
            if (kind === "asset") {
              const asset = s.assets.find((x) => x.code === line.item);
              return (
                <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span>
                    {asset?.name ?? line.item} <span className="font-mono text-xs text-muted-foreground">{line.item}</span>
                    {line.note && <span className="text-xs text-muted-foreground"> · {line.note}</span>}
                  </span>
                  {line.found ? <Pill tone={line.cond === "Working" ? "success" : "danger"}>Found · {line.cond}</Pill> : <Pill tone="danger">Not found</Pill>}
                </li>
              );
            }
            const diff = round3(line.cnt - line.exp);
            const status =
              kind === "stock"
                ? s.mv.find((m) => m.type === "adjust" && m.ref === count.no && m.item === line.item && m.batch === line.batch)?.status
                : s.revents.find((e) => e.ref === count.no && e.item === line.item)?.status;
            return (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-3 py-2.5 text-sm">
                <span className="truncate">
                  {kind === "stock" ? `${itemById(s, line.item)?.name}${line.batch ? ` · ${line.batch}` : ""}` : reusableName(s, line.item)}
                </span>
                <span className={cx("tabular-nums", diff ? "text-danger" : "text-muted-foreground")}>
                  {fq(line.exp)} → {fq(line.cnt)}
                </span>
                {diff ? outcome(status) : <Pill tone="success">Matches</Pill>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
