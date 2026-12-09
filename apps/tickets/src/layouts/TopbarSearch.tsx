import { useEffect, useState } from "react";
import { useNavigate } from "../compat/router";
import { Search, Command as CommandIcon } from "lucide-react";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "../components/ui/command";
import { useTicketList } from "../features/tickets";

export function TopbarSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  // ⌘K / Ctrl-K toggles the palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Only query when the palette is open and there's a search term.
  const { data, isFetching } = useTicketList({
    search: debounced,
    size: 8,
    enabled: open && debounced.length > 0,
  });
  const tickets = open && debounced ? (data?.content ?? []) : [];

  function go(id: string) {
    setOpen(false);
    setQ("");
    setDebounced("");
    navigate({ to: "/app/ticket-management/$id", params: { id } });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm text-muted-foreground hover:text-foreground md:flex"
      >
        <Search className="h-4 w-4" />
        <span>Search</span>
        <span className="ml-2 flex items-center gap-0.5 rounded border border-border px-1.5 py-0.5 text-[10px] font-medium">
          <CommandIcon className="h-2.5 w-2.5" />K
        </span>
      </button>
      <button
        onClick={() => setOpen(true)}
        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
        aria-label="Search"
      >
        <Search className="h-5 w-5" />
      </button>

      <CommandDialog open={open} onOpenChange={setOpen} shouldFilter={false}>
        <CommandInput value={q} onValueChange={setQ} placeholder="Search tickets by title…" />
        <CommandList>
          {!debounced && <CommandEmpty>Type to search tickets.</CommandEmpty>}
          {debounced && !isFetching && tickets.length === 0 && (
            <CommandEmpty>No tickets found.</CommandEmpty>
          )}
          {tickets.length > 0 && (
            <CommandGroup heading="Tickets">
              {tickets.map((t) => (
                <CommandItem
                  key={t.id}
                  value={t.id}
                  onSelect={() => go(t.id)}
                  className="group gap-3"
                >
                  <span className="font-mono text-xs text-muted-foreground group-data-[selected=true]:text-muted">
                    {t.ticketNumber}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-foreground">{t.subject}</span>
                  <span className="shrink-0 truncate text-xs text-muted-foreground group-data-[selected=true]:text-muted">
                    {t.requester.name}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
