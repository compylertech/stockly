import { Search } from "lucide-react";
import { Avatar, Empty, Input, Pager, Section, usePaged } from "../../components/ui";
import { fdt, userName } from "../../lib/domain";
import { useWs } from "../../lib/store";
import { auditEntries } from "./exports";
import { type Filters } from "./shared";

export function Audit({ f, query, onQuery }: { f: Filters; query: string; onQuery: (q: string) => void }) {
  const { s, me } = useWs();
  const entries = auditEntries(s, f, me.id, query);
  const { rows, pager } = usePaged(entries, "main", `${f.range.t0}|${f.range.t1}|${query}`);
  return (
    <Section
      title="Audit trail"
      sub={f.oversight ? "Who did what, when, and why" : "Your own entries"}
      pad={false}
      action={
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Search audit" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search person, action, item" className="pl-9" />
        </div>
      }
    >
      {entries.length ? (
        <>
          <ul className="divide-y divide-border">
            {rows.map((e, i) => (
              <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-6 py-3.5 text-sm sm:grid-cols-[120px_auto_minmax(0,1fr)]">
                <span className="hidden whitespace-nowrap text-xs text-muted-foreground sm:block">{fdt(e.ts)}</span>
                <Avatar name={userName(s, e.actor)} size={28} />
                <div className="min-w-0">
                  <div>
                    <span className="font-medium">{userName(s, e.actor)}</span> <span className="text-muted-foreground">· {e.action}</span>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {e.detail}
                    <span className="sm:hidden"> · {fdt(e.ts)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pager {...pager} noun="entries" />
        </>
      ) : (
        <Empty title="No activity in this range" />
      )}
    </Section>
  );
}
