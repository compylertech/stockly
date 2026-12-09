import { useMemo, useState } from "react";
import { useNavigate, getRouteApi } from "../compat/router";
import { Search, ArrowUpDown, LayoutGrid, Rows3, Check } from "lucide-react";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "../components/ui/dropdown-menu";
import { cn } from "../lib/utils";
import { isAddTechUser } from "../lib/roles";
import {
  useTicketList,
  TicketsTable,
  TicketsKanban,
  LogTicketDialog,
  type Ticket,
} from "../features/tickets";
import { ticketDisplayId } from "../features/tickets/display";

const appRoute = getRouteApi("/app");
const tabs = ["All", "Open", "Closed", "Archived"] as const;

type SortKey = "newest" | "oldest" | "priority" | "subject";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "priority", label: "Priority (high → low)" },
  { key: "subject", label: "Subject (A–Z)" },
];
const PRIORITY_RANK: Record<Ticket["priority"], number> = { High: 0, Medium: 1, Low: 2 };

function sortTickets(list: Ticket[], key: SortKey): Ticket[] {
  const arr = [...list];
  switch (key) {
    case "oldest":
      return arr.sort((a, b) => (a.openedAt ?? "").localeCompare(b.openedAt ?? ""));
    case "priority":
      return arr.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
    case "subject":
      return arr.sort((a, b) => a.subject.localeCompare(b.subject));
    case "newest":
    default:
      return arr.sort((a, b) => (b.openedAt ?? "").localeCompare(a.openedAt ?? ""));
  }
}

export function TicketsPage() {
  const { user } = appRoute.useRouteContext();
  const showBankColumns = isAddTechUser(user.email);
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [view, setView] = useState<"table" | "kanban">("table");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const navigate = useNavigate();
  const ticketsQuery = useTicketList({ page: 0, size: 100 });
  const tickets = ticketsQuery.data?.content ?? [];

  const data = useMemo(() => {
    let d = tickets;
    if (tab === "Open") d = d.filter((t) => t.status !== "Closed" && t.status !== "Resolved");
    else if (tab === "Closed")
      d = d.filter((t) => t.status === "Closed" || t.status === "Resolved");
    else if (tab === "Archived") d = d.filter(() => false);
    if (query.trim()) {
      const q = query.toLowerCase();
      d = d.filter((t) =>
        [ticketDisplayId(t), t.assignee, t.team, t.subject, t.category, t.requester.name].some(
          (f) => f.toLowerCase().includes(q),
        ),
      );
    }
    return sortTickets(d, sort);
  }, [tab, query, sort, tickets]);

  const counts = {
    All: tickets.length,
    Open: tickets.filter((t) => t.status !== "Closed" && t.status !== "Resolved").length,
    Closed: tickets.filter((t) => t.status === "Closed" || t.status === "Resolved").length,
    Archived: 0,
  };

  return (
    <AppLayout eyebrow="Operations" title="Tickets">
      <div className="space-y-8">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ticket, assignee, subject…"
                className="h-10 rounded-md border-border bg-card pl-9"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-10 gap-2 rounded-md border-border px-3 text-[#FFF] bg-[#475569] hover:bg-[#334155] hover:text-primary-foreground"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" /> Sort
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Sort by
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {SORT_OPTIONS.map((o) => (
                  <DropdownMenuItem
                    key={o.key}
                    onClick={() => {
                      setSort(o.key);
                      setPage(1);
                    }}
                    className="justify-between"
                  >
                    {o.label}
                    {sort === o.key && <Check className="h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-center gap-2">
            <ViewToggle
              view={view}
              onChange={(v) => {
                setView(v);
                setPage(1);
              }}
            />
            <LogTicketDialog />
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-border">
          <div className="flex items-center gap-8">
            {tabs.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
                className={cn(
                  "relative -mb-px pb-3 text-sm transition-colors",
                  tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
                <span className="ml-1.5 text-xs text-muted-foreground">{counts[t]}</span>
                {tab === t && (
                  <span className="absolute -bottom-px left-0 h-px w-full bg-primary" />
                )}
              </button>
            ))}
          </div>
        </div>

        {view === "table" ? (
          <TicketsTable
            data={data}
            page={page}
            onPageChange={setPage}
            onRowClick={(id) => navigate({ to: "/app/ticket-management/$id", params: { id } })}
            showBankColumns={showBankColumns}
          />
        ) : (
          <TicketsKanban data={data} />
        )}
      </div>
    </AppLayout>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: "table" | "kanban";
  onChange: (v: "table" | "kanban") => void;
}) {
  return (
    <div className="flex h-10 items-center rounded-md border border-border bg-card p-0.5">
      {[
        { v: "table" as const, Icon: Rows3, label: "Table" },
        { v: "kanban" as const, Icon: LayoutGrid, label: "Kanban" },
      ].map(({ v, Icon, label }) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={cn(
            "inline-flex h-full items-center gap-1.5 rounded-[5px] px-3 text-xs font-medium transition-colors",
            view === v
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ))}
    </div>
  );
}
