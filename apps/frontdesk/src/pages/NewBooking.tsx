import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { EXTRAS, addDays, clock, costOf, money, nights, openCount, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import type { Source } from "../data/types";
import { Button, Checkbox, Field, FormError, Input, Section, Select } from "../ui";

const SOURCES: Source[] = ["Phone", "Walk-in", "Website", "Airbnb", "Expedia"];

/** Taking a booking: the dates and the room type, who the guest is, what is extra, and what it comes to. */
export function NewBooking() {
  const s = useRecords();
  const navigate = useNavigate();
  const today = clock.today();
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [roomTypeId, setRoomTypeId] = useState(s.roomTypes[0].id);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [source, setSource] = useState<Source>("Phone");
  const [extras, setExtras] = useState<string[]>([]);
  const [existing, setExisting] = useState("");
  const [guest, setGuest] = useState({ name: "", email: "", phone: "", address: "" });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const type = typeOf(s, roomTypeId);
  const valid = nights({ checkIn, checkOut }) >= 1;
  const free = valid ? openCount(s, roomTypeId, checkIn, checkOut) : 0;
  const cost = useMemo(() => (valid ? costOf({ checkIn, checkOut, extras, adults, children }, type) : null), [valid, checkIn, checkOut, extras, adults, children, type]);

  return (
    <Shell title="New booking" eyebrow="Reservations">
      <form
        className="grid gap-6 xl:grid-cols-[1fr_22rem]"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const result = store.createBooking({ guestId: existing || undefined, guest: existing ? undefined : guest, roomTypeId, checkIn, checkOut, adults, children, source, extras, notes });
          if (!result.ok) return setError(result.message);
          navigate(`/frontdesk/bookings/${result.value.id}`, { state: { created: true } });
        }}
      >
        <div className="space-y-6">
          <Section title="The stay">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Check-in" htmlFor="nb-in">
                <Input id="nb-in" type="date" min={today} value={checkIn} onChange={(e) => (setCheckIn(e.target.value), setError(""))} />
              </Field>
              <Field label="Check-out" htmlFor="nb-out">
                <Input id="nb-out" type="date" min={addDays(checkIn || today, 1)} value={checkOut} onChange={(e) => (setCheckOut(e.target.value), setError(""))} />
              </Field>
              <Field label="Room type" htmlFor="nb-type" hint={valid ? (free ? `${free} free for those dates` : "None free for those dates") : "Choose the dates first"}>
                <Select id="nb-type" value={roomTypeId} onChange={(e) => (setRoomTypeId(e.target.value), setError(""))}>
                  {s.roomTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {money(t.rate)} a night
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Booked through" htmlFor="nb-source">
                <Select id="nb-source" value={source} onChange={(e) => setSource(e.target.value as Source)}>
                  {SOURCES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Adults" htmlFor="nb-adults">
                <Input id="nb-adults" type="number" min={1} max={type.capacity} value={adults} onChange={(e) => setAdults(Number(e.target.value))} />
              </Field>
              <Field label="Children" htmlFor="nb-children" hint={`${type.name} sleeps ${type.capacity}`}>
                <Input id="nb-children" type="number" min={0} max={type.capacity} value={children} onChange={(e) => setChildren(Number(e.target.value))} />
              </Field>
            </div>
          </Section>

          <Section title="The guest">
            <div className="space-y-4">
              <Field label="Guest on file" htmlFor="nb-existing" hint="Or leave this and enter a new guest below.">
                <Select id="nb-existing" value={existing} onChange={(e) => setExisting(e.target.value)}>
                  <option value="">A new guest</option>
                  {s.guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {!existing && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" htmlFor="nb-name">
                    <Input id="nb-name" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
                  </Field>
                  <Field label="Email" htmlFor="nb-email">
                    <Input id="nb-email" type="email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
                  </Field>
                  <Field label="Phone number" htmlFor="nb-phone">
                    <Input id="nb-phone" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} />
                  </Field>
                  <Field label="Address" htmlFor="nb-address">
                    <Input id="nb-address" value={guest.address} onChange={(e) => setGuest({ ...guest, address: e.target.value })} />
                  </Field>
                </div>
              )}
            </div>
          </Section>

          <Section title="Extras and notes">
            <fieldset className="space-y-2">
              <legend className="sr-only">Extras</legend>
              {EXTRAS.map((x) => (
                <label key={x.key} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={extras.includes(x.key)} onChange={(e) => setExtras(e.target.checked ? [...extras, x.key] : extras.filter((k) => k !== x.key))} />
                  {x.label}
                  <span className="text-muted-foreground">
                    · {money(x.price)} {x.per === "night" ? (x.key === "breakfast" ? "a night, each" : "a night") : "once"}
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4">
              <Field label="Notes" htmlFor="nb-notes">
                <Input id="nb-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the desk should know" />
              </Field>
            </div>
          </Section>
        </div>

        <aside aria-label="Summary" className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <Section title="Summary">
            {cost ? (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    {type.name} · {cost.nights} night{cost.nights === 1 ? "" : "s"}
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
            ) : (
              <p className="text-sm text-muted-foreground">Choose the dates to see what the stay comes to.</p>
            )}
          </Section>
          <FormError>{error}</FormError>
          <Button type="submit" className="w-full">
            Create booking
          </Button>
        </aside>
      </form>
    </Shell>
  );
}
