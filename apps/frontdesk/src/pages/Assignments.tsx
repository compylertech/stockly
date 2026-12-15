import { useState } from "react";
import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill, useOutcome } from "../data/ui";
import { addDays, clock, freeRooms, guestOf, roomOf, shortDay, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import type { Booking } from "../data/types";
import { Button, Empty, Section, Select, Td, Th } from "../ui";

/** Giving each coming stay its room: the ones that have none yet, and those that have. */
export function Assignments() {
  const s = useRecords();
  const today = clock.today();
  const { run, node } = useOutcome();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const coming = (b: Booking) => (b.status === "pending" || b.status === "confirmed") && b.checkIn <= addDays(today, 14);
  const need = s.bookings.filter((b) => coming(b) && !b.roomId).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const given = s.bookings.filter((b) => coming(b) && b.roomId).sort((a, b) => a.checkIn.localeCompare(b.checkIn));

  const table = (list: Booking[], verb: string) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px]">
        <thead className="bg-[#FCFCFD]">
          <tr>
            <Th>Guest</Th>
            <Th>Stay</Th>
            <Th>{verb === "Give" ? "Room type" : "Room"}</Th>
            <Th>{verb === "Give" ? "Give" : "Move to"}</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {list.map((b) => {
            const options = freeRooms(s, b.roomTypeId, b.checkIn, b.checkOut, b.id).filter((r) => r.id !== b.roomId);
            const pick = chosen[b.id] ?? "";
            return (
              <tr key={b.id}>
                <Td>
                  <Link to={`/frontdesk/bookings/${b.id}`} className="font-medium hover:underline">
                    {guestOf(s, b.guestId).name}
                  </Link>
                  <div className="mt-0.5">
                    <BookingPill status={b.status} />
                  </div>
                </Td>
                <Td className="whitespace-nowrap">
                  {shortDay(b.checkIn)} → {shortDay(b.checkOut)}
                </Td>
                <Td>{verb === "Give" ? typeOf(s, b.roomTypeId).name : `Room ${roomOf(s, b.roomId)?.number}`}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`pick-${b.id}`} className="sr-only">
                      {verb === "Give" ? "Room for" : "New room for"} {guestOf(s, b.guestId).name}
                    </label>
                    <Select id={`pick-${b.id}`} className="w-44" value={pick} onChange={(e) => setChosen({ ...chosen, [b.id]: e.target.value })}>
                      <option value="">{options.length ? "Choose a room" : "None free"}</option>
                      {options.map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.number}
                          {r.status === "available" ? "" : ` (${r.status})`}
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      disabled={!pick}
                      onClick={() => run(store.assignRoom(b.id, pick), `${guestOf(s, b.guestId).name} is given room ${s.rooms.find((r) => r.id === pick)?.number}.`).ok && setChosen({ ...chosen, [b.id]: "" })}
                    >
                      {verb}
                    </Button>
                  </div>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <Shell title="Room assignments" eyebrow="Next two weeks">
      {node}
      <div className="space-y-6">
        <Section title="Needs a room" sub={`${need.length} coming stay${need.length === 1 ? "" : "s"} with no room`} pad={false}>
          {need.length ? table(need, "Give") : <Empty title="Every coming stay has a room" />}
        </Section>
        <Section title="Has a room" sub="Move a stay to another free room of its type" pad={false}>
          {given.length ? table(given, "Move") : <Empty title="No stay has been given a room yet" />}
        </Section>
      </div>
    </Shell>
  );
}
