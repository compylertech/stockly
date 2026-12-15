import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { BookingPill, useOutcome } from "../data/ui";
import { costOf, money, nights, roomOf, shortDay, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import { Button, Empty, Field, Input, Section, Td, Th } from "../ui";

/** One guest: how to reach them, what to remember about them, and every stay. */
export function GuestDetails() {
  const { id = "" } = useParams();
  const s = useRecords();
  const g = s.guests.find((x) => x.id === id);
  const { run, node } = useOutcome();
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", notes: "" });
  useEffect(() => {
    if (g) setForm({ name: g.name, email: g.email, phone: g.phone, address: g.address, notes: g.notes });
  }, [g?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g)
    return (
      <Shell title="Guest">
        <Empty title="There is no such guest">
          <Link to="/frontdesk/guests" className="text-sm font-medium text-primary-ink underline">
            Back to guests
          </Link>
        </Empty>
      </Shell>
    );
  const stays = s.bookings.filter((b) => b.guestId === g.id).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <Shell title={g.name} eyebrow="Guest">
      {node}
      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        <Section title="Details">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(store.updateGuest(g.id, form), "The guest's details are saved.");
            }}
          >
            <Field label="Full name" htmlFor="gd-name">
              <Input id="gd-name" value={form.name} onChange={set("name")} />
            </Field>
            <Field label="Email" htmlFor="gd-email">
              <Input id="gd-email" type="email" value={form.email} onChange={set("email")} />
            </Field>
            <Field label="Phone" htmlFor="gd-phone">
              <Input id="gd-phone" value={form.phone} onChange={set("phone")} />
            </Field>
            <Field label="Address" htmlFor="gd-address">
              <Input id="gd-address" value={form.address} onChange={set("address")} />
            </Field>
            <Field label="Notes for the desk" htmlFor="gd-notes">
              <Input id="gd-notes" value={form.notes} onChange={set("notes")} placeholder="Preferences, allergies, anything to remember" />
            </Field>
            <Button type="submit" className="w-full">
              Save
            </Button>
          </form>
        </Section>
        <Section title="Stays" sub={`${stays.length} in all`} pad={false}>
          {stays.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="bg-[#FCFCFD]">
                  <tr>
                    <Th>Booking</Th>
                    <Th>Stay</Th>
                    <Th>Room</Th>
                    <Th right>Amount</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {stays.map((b) => (
                    <tr key={b.id}>
                      <Td className="font-mono text-xs">
                        <Link to={`/frontdesk/bookings/${b.id}`} className="text-primary-ink underline">
                          {b.id}
                        </Link>
                      </Td>
                      <Td className="whitespace-nowrap">
                        {shortDay(b.checkIn)} → {shortDay(b.checkOut)}
                        <div className="text-xs text-muted-foreground">{nights(b)} nights</div>
                      </Td>
                      <Td>
                        {roomOf(s, b.roomId) ? `Room ${roomOf(s, b.roomId)!.number}` : typeOf(s, b.roomTypeId).name}
                      </Td>
                      <Td right>{money(costOf(b, typeOf(s, b.roomTypeId)).total)}</Td>
                      <Td>
                        <BookingPill status={b.status} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No stays yet" />
          )}
        </Section>
      </div>
    </Shell>
  );
}
