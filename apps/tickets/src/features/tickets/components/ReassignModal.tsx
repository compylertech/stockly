import { useState } from "react";
import { Button } from "../../../components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../../components/ui/dialog";
import { cn } from "../../../lib/utils";
import { avatarColor, initials } from "../../../lib/avatar-color";
import { usePeople, type Person } from "../../people";

function fullName(person: Person) {
  return [person.firstName, person.lastName].filter(Boolean).join(" ") || person.email || person.userNumber || person.userId;
}

export function ReassignModal({
  open, onOpenChange, ticketId, ticketLabel, currentAssignee, onReassign,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ticketId: string;
  ticketLabel?: string;
  currentAssignee: string;
  onReassign: (assignee: { id: string; fullName: string }) => void;
}) {
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const peopleQuery = usePeople({
    search: query,
    isActive: true,
    page: 0,
    size: 100,
    enabled: open,
  });
  const people = peopleQuery.data?.content ?? [];

  function close(o: boolean) {
    onOpenChange(o);
    if (!o) { setPick(null); setQuery(""); }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
        <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
          <DialogTitle className="font-display text-xl">Reassign ticket</DialogTitle>
          <DialogDescription>
            Currently assigned to <span className="text-foreground">{currentAssignee}</span> · select a new assignee for{" "}
            <span className="font-mono text-foreground">{ticketLabel ?? ticketId}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 pt-4 pb-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or ID…"
            className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <ul className="max-h-[340px] divide-y divide-border overflow-y-auto px-2 pb-2">
          {people.map((person) => {
              const name = fullName(person);
              const c = avatarColor(person.userId + name);
              const selected = pick === person.userId;
              const isCurrent = currentAssignee === name;
              return (
                <li key={person.userId}>
                  <button
                    onClick={() => setPick(person.userId)}
                    disabled={isCurrent}
                    className={cn(
                      "flex w-full items-center gap-4 rounded-lg px-4 py-3 text-left transition-colors",
                      selected ? "bg-[#EFF4FF]" : "hover:bg-[#F9FAFB]",
                      isCurrent && "opacity-60 cursor-not-allowed",
                    )}
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
                      {initials(name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-foreground">
                        {name}
                        {isCurrent && <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Current</span>}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {person.userNumber ?? person.userId} · {person.openTicketCount} active tickets
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: person.availabilityStatus === "AVAILABLE" ? "#ECFDF3" : "#F2F4F7",
                        color: person.availabilityStatus === "AVAILABLE" ? "#067647" : "#475467",
                      }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: person.availabilityStatus === "AVAILABLE" ? "#12B76A" : "#98A2B3" }} />
                      {person.availabilityStatus === "AVAILABLE" ? "Available" : "Off duty"}
                    </span>
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        selected ? "border-primary" : "border-[#D0D5DD]",
                      )}
                      aria-hidden
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </span>
                  </button>
                </li>
              );
            })}
          {people.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground">
              {peopleQuery.isLoading ? "Loading users..." : "No users found."}
            </li>
          )}
        </ul>
        <DialogFooter className="border-t border-border bg-[#FAFBFC] px-6 py-4">
          <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
          <Button
            disabled={!pick}
            onClick={() => {
              const picked = people.find((x) => x.userId === pick);
              if (!picked) return;
              onReassign({ id: picked.userId, fullName: fullName(picked) });
              close(false);
            }}
          >
            Reassign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
