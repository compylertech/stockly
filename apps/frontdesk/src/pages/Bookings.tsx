import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill } from "../data/ui";
import { STATUS_LABEL, costOf, guestOf, money, nights, roomOf, shortDay, typeOf } from "../data/domain";
import { useRecords } from "../data/store";
import type { BookingStatus, Source } from "../data/types";
import { Empty, Input, Pager, Select, Td, Th, usePaged } from "../ui";

const SOURCES: Source[] = ["Website", "Phone", "Walk-in", "Airbnb", "Expedia"];

/** Every booking, newest first, to search and filter. */
export function Bookings() {
  const s = useRecords();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | BookingStatus>("");
  const [source, setSource] = useState<"" | Source>("");
  const [type, setType] = useState("");
  const words = query.trim().toLowerCase();
  const rows = s.bookings
    .filter((b) => !status || b.status === status)
    .filter((b) => !source || b.source === source)
    .filter((b) => !type || b.roomTypeId === type)
    .filter((b) => !words || `${b.id} ${guestOf(s, b.guestId).name} ${roomOf(s, b.roomId)?.number ?? ""}`.toLowerCase().includes(words))
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn) || b.id.localeCompare(a.id));
  const page = usePaged(rows, "main", `${query}|${status}|${source}|${type}`);

  return (
    <Shell
      title="Bookings"
      eyebrow={`${s.bookings.length} in all`}
      actions={
        <Link to="/frontdesk/bookings/new" className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-ink">
          <Plus className="h-4 w-4" /> New booking
        </Link>
      }
    >
      <div className="card-elevated">
        <div className="flex flex-wrap gap-3 px-4 py-4 sm:px-6">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search bookings" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search guest, booking number or room" className="pl-9" />
          </div>
          <div className="w-full sm:w-48">
            <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as "" | BookingStatus)}>
              <option value="">Any status</option>
              {(Object.keys(STATUS_LABEL) as BookingStatus[]).map((k) => (
                <option key={k} value={k}>
                  {STATUS_LABEL[k]}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-44">
            <Select aria-label="Room type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All room types</option>
              {s.roomTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-full sm:w-40">
            <Select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value as "" | Source)}>
              <option value="">All sources</option>
              {SOURCES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </div>
        </div>
        {rows.length ? (
          <>
            <div className="overflow-x-auto border-t border-border">
              <table className="w-full min-w-[820px]">
                <thead className="bg-[#FCFCFD]">
                  <tr>
                    <Th>Booking</Th>
                    <Th>Guest</Th>
                    <Th>Room</Th>
                    <Th>Stay</Th>
                    <Th>Source</Th>
                    <Th right>Amount</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {page.rows.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FCFCFD]">
                      <Td className="whitespace-nowrap font-mono text-xs">
                        <Link to={`/frontdesk/bookings/${b.id}`} className="text-primary-ink underline">
                          {b.id}
                        </Link>
                      </Td>
                      <Td className="whitespace-nowrap font-medium">{guestOf(s, b.guestId).name}</Td>
                      <Td>
                        {roomOf(s, b.roomId) ? `Room ${roomOf(s, b.roomId)!.number}` : <span className="text-muted-foreground">Not given</span>}
                        <div className="text-xs text-muted-foreground">{typeOf(s, b.roomTypeId).name}</div>
                      </Td>
                      <Td className="whitespace-nowrap">
                        {shortDay(b.checkIn)} → {shortDay(b.checkOut)}
                        <div className="text-xs text-muted-foreground">
                          {nights(b)} night{nights(b) === 1 ? "" : "s"}
                        </div>
                      </Td>
                      <Td>{b.source}</Td>
                      <Td right>{money(costOf(b, typeOf(s, b.roomTypeId)).total)}</Td>
                      <Td>
                        <BookingPill status={b.status} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...page.pager} />
          </>
        ) : (
          <Empty title="No booking matches that" />
        )}
      </div>
    </Shell>
  );
}
