import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill, useOutcome } from "../data/ui";
import { costOf, freeRooms, guestOf, longDay, money, nights, roomOf, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import { Button, Dialog, Empty, Field, FormError, Input, Notice, Section, Select } from "../ui";

/** One booking: who, when, which room, what it costs, and what can be done with it next. */
export function BookingDetails() {
  const { id = "" } = useParams();
  const s = useRecords();
  const created = (useLocation().state as { created?: boolean } | null)?.created;
  const { run, node } = useOutcome();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [room, setRoom] = useState("");
  const b = s.bookings.find((x) => x.id === id);

  if (!b)
    return (
      <Shell title="Booking">
        <Empty title="There is no such booking">
          <Link to="/frontdesk/bookings" className="text-sm font-medium text-primary-ink underline">
            Back to bookings
          </Link>
        </Empty>
      </Shell>
    );

  const guest = guestOf(s, b.guestId);
  const type = typeOf(s, b.roomTypeId);
  const given = roomOf(s, b.roomId);
  const cost = costOf(b, type);
  const live = b.status === "pending" || b.status === "confirmed";
  const options = live || b.status === "checked-in" ? freeRooms(s, b.roomTypeId, b.checkIn, b.checkOut, b.id).filter((r) => r.id !== b.roomId) : [];

  return (
    <Shell title={b.id} eyebrow={guest.name} actions={<BookingPill status={b.status} />}>
      {created && (
        <div className="mb-4" role="status">
          <Notice>Booking {b.id} is made.{b.status === "pending" ? " It is waiting for someone to confirm it." : ""}</Notice>
        </div>
      )}
      {node}
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Section title="Stay">
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <Item label="Check-in" value={longDay(b.checkIn)} />
              <Item label="Check-out" value={longDay(b.checkOut)} />
              <Item label="Nights" value={String(nights(b))} />
              <Item label="Guests" value={`${b.adults} adult${b.adults === 1 ? "" : "s"}${b.children ? `, ${b.children} child${b.children === 1 ? "" : "ren"}` : ""}`} />
              <Item label="Room type" value={type.name} />
              <Item label="Room" value={given ? `Room ${given.number}, floor ${given.floor}` : "Not given yet"} />
              <Item label="Booked through" value={b.source} />
              <Item label="Extras" value={cost.extras.length ? cost.extras.map((e) => e.extra.label).join(", ") : "None"} />
              {b.notes && <Item label="Notes" value={b.notes} />}
              {b.cancelReason && <Item label="Cancelled because" value={b.cancelReason} />}
            </dl>
          </Section>
          <Section title="Guest" action={<Link to={`/frontdesk/guests/${guest.id}`} className="text-sm font-medium text-primary-ink underline">Guest record</Link>}>
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <Item label="Name" value={guest.name} />
              <Item label="Email" value={guest.email || "—"} />
              <Item label="Phone" value={guest.phone || "—"} />
              <Item label="Address" value={guest.address || "—"} />
              {guest.notes && <Item label="About the guest" value={guest.notes} />}
            </dl>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Cost">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  {type.name} · {cost.nights} night{cost.nights === 1 ? "" : "s"} at {money(type.rate)}
                </dt>
                <dd>{money(cost.room)}</dd>
              </div>
              {cost.extras.map((e) => (
                <div key={e.extra.key} className="flex justify-between">
                  <dt className="text-muted-foreground">{e.extra.label}</dt>
                  <dd>{money(e.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-3 font-display text-lg">
                <dt>Total</dt>
                <dd>{money(cost.total)}</dd>
              </div>
              <p className="text-xs text-muted-foreground">Taxes are added at the till.</p>
            </dl>
          </Section>

          <Section title="What next">
            <div className="space-y-3">
              {b.status === "pending" && (
                <Button className="w-full" onClick={() => run(store.confirm(b.id), "The booking is confirmed.")}>
                  Confirm booking
                </Button>
              )}
              {options.length > 0 && (
                <div className="space-y-2">
                  <Field label={given ? "Move to another room" : "Give a room"} htmlFor="bd-room">
                    <Select id="bd-room" value={room} onChange={(e) => setRoom(e.target.value)}>
                      <option value="">Choose a room</option>
                      {options.map((r) => (
                        <option key={r.id} value={r.id}>
                          Room {r.number} · floor {r.floor}
                          {r.status === "available" ? "" : ` (${r.status})`}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button variant="outline" className="w-full" disabled={!room} onClick={() => run(store.assignRoom(b.id, room), `Room ${s.rooms.find((r) => r.id === room)?.number} is given to the stay.`).ok && setRoom("")}>
                    {given ? "Move" : "Give room"}
                  </Button>
                </div>
              )}
              {b.status === "confirmed" && (
                <Button className="w-full" onClick={() => run(store.checkIn(b.id), `${guest.name} is checked in.`)}>
                  Check in
                </Button>
              )}
              {b.status === "checked-in" && (
                <Button className="w-full" onClick={() => run(store.checkOut(b.id), `${guest.name} is checked out. The room is being cleaned.`)}>
                  Check out
                </Button>
              )}
              {live && (
                <Button variant="danger" className="w-full" onClick={() => (setReason(""), setCancelError(""), setCancelling(true))}>
                  Cancel booking
                </Button>
              )}
              {(b.status === "checked-out" || b.status === "cancelled") && <p className="text-sm text-muted-foreground">This booking is finished.</p>}
            </div>
          </Section>
        </div>
      </div>

      <Dialog open={cancelling} onClose={() => setCancelling(false)} title="Cancel this booking?" description={`${guest.name}, ${longDay(b.checkIn)} to ${longDay(b.checkOut)}. The room is freed for those dates.`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const result = store.cancel(b.id, reason);
            if (!result.ok) return setCancelError(result.message);
            setCancelling(false);
            run(result, "The booking is cancelled.");
          }}
        >
          <Field label="Why is it cancelled?" htmlFor="bd-reason">
            <Input id="bd-reason" value={reason} onChange={(e) => (setReason(e.target.value), setCancelError(""))} autoFocus />
          </Field>
          <FormError>{cancelError}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelling(false)}>
              Keep it
            </Button>
            <Button type="submit" variant="danger">
              Cancel booking
            </Button>
          </div>
        </form>
      </Dialog>
    </Shell>
  );
}

const Item = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-foreground">{value}</dd>
  </div>
);
