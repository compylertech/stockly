import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill, RoomPill, useOutcome } from "../data/ui";
import { arrivalsOn, clock, departuresOn, guestOf, inHouse, longDay, occupancy, roomOf, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import { Button, Empty, Section, StatCard, Td, Th } from "../ui";
import type { RoomStatus } from "../data/types";

const ROOM_ORDER: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];

/** The day at the desk: who is arriving, who is leaving, how full the house is, and what needs someone's attention. */
export function Today() {
  const s = useRecords();
  const today = clock.today();
  const { run, node } = useOutcome();
  const arriving = arrivalsOn(s, today).filter((b) => b.status !== "checked-in");
  const arrived = arrivalsOn(s, today).filter((b) => b.status === "checked-in");
  const leaving = departuresOn(s, today).filter((b) => b.status === "checked-in");
  const waiting = s.bookings.filter((b) => b.status === "pending");
  const needRoom = s.bookings.filter((b) => !b.roomId && b.status === "confirmed" && b.checkIn <= today);

  return (
    <Shell title="Today" eyebrow={longDay(today)}>
      {node}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Arriving today" value={arriving.length + arrived.length} sub={`${arrived.length} checked in`} />
        <StatCard label="Leaving today" value={leaving.length + departuresOn(s, today).filter((b) => b.status === "checked-out").length} sub={`${leaving.length} still in the house`} />
        <StatCard label="In the house" value={inHouse(s).reduce((n, b) => n + b.adults + b.children, 0)} sub={`${inHouse(s).length} stays`} />
        <StatCard label="Occupancy" value={`${occupancy(s)}%`} sub="of the rooms in service" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Section title="Arriving today" sub={arriving.length ? `${arriving.length} still to check in` : "Everyone expected has arrived"} pad={false}>
          {arriving.length ? (
            <table className="w-full">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>Guest</Th>
                  <Th>Room</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {arriving.map((b) => (
                  <tr key={b.id}>
                    <Td>
                      <Link to={`/frontdesk/bookings/${b.id}`} className="font-medium text-foreground hover:underline">
                        {guestOf(s, b.guestId).name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{typeOf(s, b.roomTypeId).name}</div>
                    </Td>
                    <Td>{roomOf(s, b.roomId)?.number ?? <Link to="/frontdesk/assignments" className="text-primary-ink underline">Give a room</Link>}</Td>
                    <Td>
                      <BookingPill status={b.status} />
                    </Td>
                    <Td right>
                      {b.status === "pending" ? (
                        <Button size="sm" variant="outline" onClick={() => run(store.confirm(b.id), `${guestOf(s, b.guestId).name}'s booking is confirmed.`)}>
                          Confirm
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => run(store.checkIn(b.id), `${guestOf(s, b.guestId).name} is checked in.`)}>
                          Check in
                        </Button>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Nobody left to check in" />
          )}
        </Section>

        <Section title="Leaving today" sub={leaving.length ? `${leaving.length} to check out` : "Everyone has left"} pad={false}>
          {leaving.length ? (
            <table className="w-full">
              <thead className="bg-[#FCFCFD]">
                <tr>
                  <Th>Guest</Th>
                  <Th>Room</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaving.map((b) => (
                  <tr key={b.id}>
                    <Td>
                      <Link to={`/frontdesk/bookings/${b.id}`} className="font-medium text-foreground hover:underline">
                        {guestOf(s, b.guestId).name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{b.id}</div>
                    </Td>
                    <Td>{roomOf(s, b.roomId)?.number ?? "—"}</Td>
                    <Td right>
                      <Button size="sm" onClick={() => run(store.checkOut(b.id), `${guestOf(s, b.guestId).name} is checked out. Room ${roomOf(s, b.roomId)?.number} is being cleaned.`)}>
                        Check out
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Nobody left to check out" />
          )}
        </Section>

        <Section title="Rooms right now" sub={`${s.rooms.length} rooms`} action={<Link to="/frontdesk/rooms" className="text-sm font-medium text-primary-ink underline">All rooms</Link>}>
          <ul className="divide-y divide-border" aria-label="Rooms by status">
            {ROOM_ORDER.map((status) => (
              <li key={status} className="flex items-center justify-between py-2.5 text-sm">
                <RoomPill status={status} />
                <span className="font-display text-lg">{s.rooms.filter((r) => r.status === status).length}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Needs attention">
          {!waiting.length && !needRoom.length ? (
            <Empty title="Nothing waiting" />
          ) : (
            <ul className="space-y-3 text-sm">
              {waiting.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3">
                  <span>
                    <Link to={`/frontdesk/bookings/${b.id}`} className="font-medium hover:underline">
                      {guestOf(s, b.guestId).name}
                    </Link>{" "}
                    <span className="text-muted-foreground">· booking awaiting confirmation</span>
                  </span>
                  <Button size="sm" variant="outline" onClick={() => run(store.confirm(b.id), `${guestOf(s, b.guestId).name}'s booking is confirmed.`)}>
                    Confirm
                  </Button>
                </li>
              ))}
              {needRoom.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3">
                  <span>
                    <Link to={`/frontdesk/bookings/${b.id}`} className="font-medium hover:underline">
                      {guestOf(s, b.guestId).name}
                    </Link>{" "}
                    <span className="text-muted-foreground">· arrives with no room yet</span>
                  </span>
                  <Link to="/frontdesk/assignments" className="text-sm font-medium text-primary-ink underline">
                    Give a room
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Shell>
  );
}
