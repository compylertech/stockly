import { Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill } from "../data/ui";
import { longDay, roomOf } from "../data/domain";
import { useRecords } from "../data/store";
import { Avatar, Empty, Input, Pager, Pill, Td, Th, usePaged } from "../ui";

/** Everyone who has stayed or is booked to, with where they are now. */
export function Guests() {
  const s = useRecords();
  const [query, setQuery] = useState("");
  const words = query.trim().toLowerCase();
  const rows = s.guests
    .map((g) => {
      const stays = s.bookings.filter((b) => b.guestId === g.id);
      const current = stays.find((b) => b.status === "checked-in");
      const next = stays.filter((b) => b.status === "confirmed" || b.status === "pending").sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
      return { g, stays, current, next };
    })
    .filter(({ g }) => !words || `${g.name} ${g.email} ${g.phone}`.toLowerCase().includes(words))
    .sort((a, b) => a.g.name.localeCompare(b.g.name));
  const page = usePaged(rows, "main", query);

  return (
    <Shell title="Guests" eyebrow={`${s.guests.length} on file`}>
      <div className="card-elevated">
        <div className="px-4 py-4 sm:px-6">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search guests" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or phone" className="pl-9" />
          </div>
        </div>
        {rows.length ? (
          <>
            <div className="overflow-x-auto border-t border-border">
              <table className="w-full min-w-[720px]">
                <thead className="bg-[#FCFCFD]">
                  <tr>
                    <Th>Guest</Th>
                    <Th>Contact</Th>
                    <Th right>Stays</Th>
                    <Th>Now</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {page.rows.map(({ g, stays, current, next }) => (
                    <tr key={g.id} className="hover:bg-[#FCFCFD]">
                      <Td>
                        <Link to={`/frontdesk/guests/${g.id}`} className="flex items-center gap-3 font-medium text-foreground hover:underline">
                          <Avatar name={g.name} /> {g.name}
                        </Link>
                      </Td>
                      <Td>
                        <div>{g.email || "—"}</div>
                        <div className="text-xs text-muted-foreground">{g.phone}</div>
                      </Td>
                      <Td right>{stays.filter((b) => b.status !== "cancelled").length}</Td>
                      <Td>
                        {current ? (
                          <span className="flex items-center gap-2">
                            <Pill tone="success">In the house</Pill>
                            <span className="text-xs text-muted-foreground">Room {roomOf(s, current.roomId)?.number}</span>
                          </span>
                        ) : next ? (
                          <span className="flex items-center gap-2">
                            <BookingPill status={next.status} />
                            <span className="text-xs text-muted-foreground">{longDay(next.checkIn)}</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...page.pager} noun="guests" />
          </>
        ) : (
          <Empty title="No guest matches that" />
        )}
      </div>
    </Shell>
  );
}

