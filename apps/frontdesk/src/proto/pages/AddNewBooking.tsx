// @ts-nocheck
import { createBooking, useBookingOptions, useProperty } from "../../data/frontdesk";
import { COUNTRIES, dialOf } from "../../countries";
import { useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '../../compat/router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import { Calendar, Plus, X } from 'lucide-react';

const todayIso = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const nightsOf = (from, to) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
const money = (currency, amount) => (currency || "GHS") + " " + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SELECT = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 disabled:opacity-60";
const NO_ROOM = { key: 0, kind: "", unitId: "", adults: "2" };
// Opens the calendar from a click anywhere on the field; typing a date still works.
const openPicker = (e) => { try { e.currentTarget.showPicker(); } catch { /* the browser has no picker, or it is already open */ } };

export default function AddNewBooking() {
  const navigate = useNavigate();
  const { current } = useProperty();
  // A day chosen on the calendar arrives as the check-in, for one night, with its room.
  const [asked] = useSearchParams();
  const [checkInDate, setCheckInDate] = useState(asked.get("checkIn") || "");
  const [checkOutDate, setCheckOutDate] = useState(asked.get("checkIn") ? addDays(asked.get("checkIn"), 1) : "");
  const [rooms, setRooms] = useState([{ ...NO_ROOM, key: 1 }]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [checkInTime, setCheckInTime] = useState("14:00");
  const [checkOutTime, setCheckOutTime] = useState("12:00");
  const [countryCode, setCountryCode] = useState("GH");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("");
  const [requests, setRequests] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [made, setMade] = useState(null);

  const nights = checkInDate && checkOutDate && checkOutDate > checkInDate ? nightsOf(checkInDate, checkOutDate) : 0;
  // The rooms offered are the property's, and which of them are free once the dates are known.
  const options = useBookingOptions(nights > 0 ? checkInDate : "", nights > 0 ? checkOutDate : "");
  const kinds = options.data;
  const kindOf = (id) => kinds.find((k) => k.id === id);
  // With dates the room type carries what the rates make of the stay; without, its base rate a night.
  const costOf = (id) => (kindOf(id) ? (kindOf(id).total ?? kindOf(id).rate * nights) : 0);
  const roomOf = (row) => kindOf(row.kind)?.rooms.find((r) => r.id === row.unitId);
  const wantedRoom = useRef(asked.get("room"));
  useEffect(() => {
    const kind = kinds.find((k) => k.rooms.some((r) => r.id === wantedRoom.current));
    if (!kind) return;
    setRooms([{ ...NO_ROOM, key: 1, kind: kind.id, unitId: wantedRoom.current }]);
    wantedRoom.current = null;
  }, [kinds]);

  const setCheckIn = (value) => {
    setCheckInDate(value);
    if (checkOutDate && value && checkOutDate <= value) setCheckOutDate("");
  };
  const setDuration = (value) => {
    const n = parseInt(value, 10);
    if (checkInDate && n > 0) setCheckOutDate(addDays(checkInDate, n));
  };
  // A room type that sleeps fewer than the guests entered lowers them to what it sleeps.
  const change = (key, field, value) => setRooms((all) => all.map((r) => {
    if (r.key !== key) return r;
    const next = { ...r, [field]: value, ...(field === "kind" && { unitId: "" }) };
    const sleeps = field === "kind" && kindOf(value) ? kindOf(value).maxGuests : 0;
    if (sleeps > 0 && (parseInt(next.adults, 10) || 0) > sleeps) next.adults = String(sleeps);
    return next;
  }));
  const addRoom = () => setRooms((all) => [...all, { ...NO_ROOM, key: Math.max(...all.map((r) => r.key)) + 1 }]);
  const removeRoom = (key) => setRooms((all) => (all.length > 1 ? all.filter((r) => r.key !== key) : all));

  const reset = () => {
    setCheckInDate("");
    setCheckOutDate("");
    setRooms([{ ...NO_ROOM, key: 1 }]);
    setFirstName("");
    setLastName("");
    setEmail("");
    setCheckInTime("14:00");
    setCheckOutTime("12:00");
    setCountryCode("GH");
    setPhoneNumber("");
    setAddress("");
    setCity("");
    setRegion("");
    setPostalCode("");
    setCountry("");
    setRequests("");
    setProblem("");
    setMade(null);
  };

  const subtotal = rooms.reduce((sum, r) => sum + (kindOf(r.kind) && r.unitId ? costOf(r.kind) : 0), 0);
  const currency = (kinds.find((k) => k.currency) || {}).currency;
  const guests = rooms.reduce((sum, r) => sum + (parseInt(r.adults, 10) || 0), 0);

  const mistake = () => {
    if (!checkInDate || !checkOutDate) return "Choose the check-in and check-out dates.";
    if (checkInDate < todayIso()) return "The check-in date can't be in the past.";
    if (nights < 1) return "Check-out must be after check-in.";
    if (nights > 60) return "A stay can be up to 60 nights.";
    for (const r of rooms) if (r.unitId && kindOf(r.kind)?.minStay > nights) return roomOf(r).name + " needs at least " + kindOf(r.kind).minStay + " nights from " + checkInDate + ".";
    for (const r of rooms) {
      if (!r.unitId) return "Choose a room for each row.";
      const adults = parseInt(r.adults, 10);
      const sleeps = kindOf(r.kind) ? kindOf(r.kind).maxGuests : 0;
      if (!(adults >= 1)) return "Each room needs at least one guest.";
      if (sleeps > 0 && adults > sleeps) return roomOf(r).name + " sleeps " + sleeps + ".";
      if (roomOf(r) && !roomOf(r).free) return roomOf(r).name + " is already booked in those dates.";
    }
    if (!firstName.trim() || !lastName.trim()) return "Enter the guest's first and last name.";
    if (!phoneNumber.trim()) return "Enter the guest's phone number.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "That email address isn't valid. Fix it, or leave it blank.";
    return "";
  };

  const save = async () => {
    const message = mistake();
    setProblem(message);
    if (message) return;
    setBusy(true);
    try {
      const phone = phoneNumber.trim() ? (dialOf(countryCode) + " " + phoneNumber.trim()).slice(0, 20) : "";
      setMade(
        await createBooking({
          property: current ? current.id : undefined,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          checkInTime,
          checkOutTime,
          rooms: rooms.map((r) => ({ unitId: r.unitId, adults: parseInt(r.adults, 10) })),
          guest: { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phone, address: address.trim(), city: city.trim(), region: region.trim(), postalCode: postalCode.trim(), country },
          specialRequests: requests,
        }),
      );
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };

  // The header's Save and Reset buttons tell the page by an event; the latest handlers are used.
  const latest = useRef({ save, reset });
  latest.current = { save, reset };
  useEffect(() => {
    const onSave = () => latest.current.save();
    const onReset = () => latest.current.reset();
    window.addEventListener("save-booking-form", onSave);
    window.addEventListener("reset-booking-form", onReset);
    return () => {
      window.removeEventListener("save-booking-form", onSave);
      window.removeEventListener("reset-booking-form", onReset);
    };
  }, []);

  if (made)
    return (
      <div className="p-6">
        <div role="status" className="max-w-xl rounded-lg border border-gray-200 bg-white p-8">
          <h3 className="text-gray-900 mb-2">Booking made</h3>
          <p className="text-sm text-gray-600">
            {"Booking " + made.number + " is confirmed for " + made.guest + "."}
            {made.newGuest ? " They have been added as a guest; nothing was sent to them." : ""}
          </p>
          <div className="mt-6 flex gap-3">
            <Button className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer" onClick={() => navigate("/bookings")}>View bookings</Button>
            <Button variant="outline" className="cursor-pointer" onClick={reset}>Add another booking</Button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="p-6">
      {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <Label htmlFor="check-in" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Check in</Label>
                <Input id="check-in" type="date" min={todayIso()} value={checkInDate} onChange={(e) => setCheckIn(e.target.value)} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-out" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Check out</Label>
                <Input id="check-out" type="date" min={checkInDate ? addDays(checkInDate, 1) : todayIso()} value={checkOutDate} onChange={(e) => setCheckOutDate(e.target.value)} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="duration" className="text-gray-700 text-sm mb-2 block">Duration (nights)</Label>
                <Input id="duration" type="number" min="1" max="60" value={nights > 0 ? nights : ""} onChange={(e) => setDuration(e.target.value)} placeholder="0" className="border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-in-time" className="text-gray-700 text-sm mb-2 block">Check-in time</Label>
                <Input id="check-in-time" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value || "14:00")} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-out-time" className="text-gray-700 text-sm mb-2 block">Check-out time</Label>
                <Input id="check-out-time" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value || "12:00")} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-900">Rooms</h3>
              <Button onClick={addRoom} className="cursor-pointer bg-[#E5F0EE] hover:bg-[#D0E5E1] text-brand border-0" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add another room
              </Button>
            </div>
            {nights === 0 && <p className="mb-4 text-sm text-gray-500">Choose the dates first, to see which rooms are free.</p>}
            {options.error && kinds.length === 0 && <p role="alert" className="mb-4 text-sm text-pill-danger-fg">{options.error}</p>}
            <div className="space-y-4">
              {rooms.map((row) => {
                const kind = kindOf(row.kind);
                const taken = rooms.filter((r) => r.key !== row.key).map((r) => r.unitId);
                return (
                  <div key={row.key} className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] gap-4 items-end">
                    <div>
                      <Label htmlFor={"kind-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Room Type</Label>
                      <select id={"kind-" + row.key} value={row.kind} onChange={(e) => change(row.key, "kind", e.target.value)} className={SELECT}>
                        <option value="">Select room type</option>
                        {kinds.map((k) => <option key={k.id} value={k.id}>{k.rate ? k.name + " (" + money(k.currency, k.rate) + ")" : k.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor={"room-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Room</Label>
                      <select id={"room-" + row.key} value={row.unitId} onChange={(e) => change(row.key, "unitId", e.target.value)} disabled={!kind} className={SELECT}>
                        <option value="">Select room</option>
                        {kind && kind.rooms.map((r) => (
                          <option key={r.id} value={r.id} disabled={!r.free || taken.includes(r.id)}>{r.free ? r.name : r.name + (r.occupied && nights === 0 ? " (occupied)" : " (booked)")}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor={"adults-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Number of Guests</Label>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="outline" size="sm" aria-label="One fewer guest" disabled={(parseInt(row.adults, 10) || 1) <= 1} onClick={() => change(row.key, "adults", String(Math.max(1, (parseInt(row.adults, 10) || 1) - 1)))} className="cursor-pointer h-9 w-9 p-0">-</Button>
                        <Input id={"adults-" + row.key} inputMode="numeric" value={row.adults} onChange={(e) => change(row.key, "adults", e.target.value.replace(/\D/g, "").slice(0, 2))} className="border border-gray-300 text-center" />
                        <Button type="button" variant="outline" size="sm" aria-label="One more guest" disabled={(parseInt(row.adults, 10) || 1) >= (kind && kind.maxGuests ? kind.maxGuests : 20)} onClick={() => change(row.key, "adults", String((parseInt(row.adults, 10) || 0) + 1))} className="cursor-pointer h-9 w-9 p-0">+</Button>
                      </div>
                    </div>
                    <div>
                      {rooms.length > 1 && (
                        <Button onClick={() => removeRoom(row.key)} variant="ghost" size="sm" className="cursor-pointer text-red-500 hover:text-red-700 hover:bg-red-50">
                          <X className="w-4 h-4 mr-2" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Guest Information</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="first-name" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">First name</Label>
                  <Input id="first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={100} placeholder="Enter first name" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="last-name" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Last name</Label>
                  <Input id="last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={100} placeholder="Enter last name" className="border border-gray-300" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="guest-email" className="text-gray-700 text-sm mb-2 block">Email <span className="text-gray-400 font-normal">(optional)</span></Label>
                  <Input id="guest-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} placeholder="Enter email address" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-phone" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Phone number</Label>
                  <div className="flex gap-2">
                    <select aria-label="Country code" value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className={SELECT + " w-52"}>
                      {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.name} ({c.dial})</option>)}
                    </select>
                    <Input id="guest-phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} maxLength={14} placeholder="Enter phone number" className="border border-gray-300" />
                  </div>
                </div>
              </div>
              <div>
                <Label htmlFor="guest-address" className="text-gray-700 text-sm mb-2 block">Address <span className="text-gray-400 font-normal">(optional)</span></Label>
                <Input id="guest-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} placeholder="Street and number" className="border border-gray-300" />
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="guest-city" className="text-gray-700 text-sm mb-2 block">City</Label>
                  <Input id="guest-city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={100} placeholder="City" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-region" className="text-gray-700 text-sm mb-2 block">Region or state</Label>
                  <Input id="guest-region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={100} placeholder="Region or state" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-postal" className="text-gray-700 text-sm mb-2 block">Postal code</Label>
                  <Input id="guest-postal" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} maxLength={20} placeholder="Postal code" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-country" className="text-gray-700 text-sm mb-2 block">Country</Label>
                  <select id="guest-country" value={country} onChange={(e) => setCountry(e.target.value)} className={SELECT}>
                    <option value="">Select country</option>
                    {COUNTRIES.map((c) => <option key={c.iso} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <Label htmlFor="requests" className="text-gray-700 text-sm mb-2 block">Special requests <span className="text-gray-400 font-normal">(optional)</span></Label>
                <textarea id="requests" rows={3} value={requests} onChange={(e) => setRequests(e.target.value)} maxLength={1000} placeholder="Anything the guest has asked for" className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Booking Summary</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Guest Name</p>
                <p className="text-sm text-gray-900">{(firstName + " " + lastName).trim() || "Not specified"}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Check-in</p>
                <p className="text-sm text-gray-900">{checkInDate ? new Date(checkInDate + "T00:00:00").toLocaleDateString() : "Not selected"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Check-out</p>
                <p className="text-sm text-gray-900">{checkOutDate ? new Date(checkOutDate + "T00:00:00").toLocaleDateString() : "Not selected"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Duration</p>
                <p className="text-sm text-gray-900">{nights > 0 ? nights + " night" + (nights > 1 ? "s" : "") : "Not calculated"}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Rooms</p>
                <p className="text-sm text-gray-900">{rooms.map((r) => (roomOf(r) ? roomOf(r).name : "")).filter(Boolean).join(", ") || "None chosen"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Guests</p>
                <p className="text-sm text-gray-900">{guests + " guest" + (guests === 1 ? "" : "s")}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Price Summary</h3>
            <div className="space-y-2">
              {rooms.filter((r) => r.unitId && kindOf(r.kind)).map((r) => (
                <div key={r.key} className="flex justify-between text-sm">
                  <span className="text-gray-600">{roomOf(r).name + " x " + nights + " night" + (nights === 1 ? "" : "s")}</span>
                  <span className="text-gray-900">{money(kindOf(r.kind).currency, costOf(r.kind))}</span>
                </div>
              ))}
              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="text-gray-900">Total</span>
                  <span className="text-gray-900">{money(currency, subtotal)}</span>
                </div>
              </div>
            </div>
          </div>

          <Button disabled={busy} className="w-full bg-teal-700 hover:bg-teal-800 text-white cursor-pointer" onClick={save}>
            {busy ? "Booking…" : "Book Room"}
          </Button>
          <Button type="button" variant="outline" disabled={busy} className="w-full cursor-pointer" onClick={reset}>
            Clear form
          </Button>
          <p className="text-xs text-gray-500">Fields marked * are required.</p>
        </div>
      </div>
    </div>
  );
}
