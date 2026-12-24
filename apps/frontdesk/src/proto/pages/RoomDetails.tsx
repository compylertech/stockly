// @ts-nocheck
import { Pending, addRoomTypePhoto, loadAmenities, removeRoomTypePhoto, saveRoom, saveRoomType, setHousekeeping, setRoomStatus, useAccess, useRoomDetail } from "../../data/frontdesk";
import { Textarea } from "../components/ui/textarea";
import { X } from "lucide-react";
import { pillClass, roomTone } from "../lib/status-tone";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { useState } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { ChevronLeft, Upload } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Checkbox } from '../components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';

// The grid shows small copies; the full photo opens on click. Photos kept on Cloudinary are resized there.
const thumb = (url) => url.replace("/image/upload/", "/image/upload/w_480,h_480,c_fill,q_auto,f_auto/");

const HOUSEKEEPING = { CLEAN: "Clean", DIRTY: "Dirty", CLEANING: "Being cleaned", INSPECTED: "Inspected" };

export default function RoomDetails() {
  const { roomId } = useParams();
  const live = useRoomDetail(roomId);
  return (
    <Pending live={live} what="the room">
      <RoomDetailsView room={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <p className="block text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-gray-900">{children || "-"}</p>
    </div>
  );
}

function Card({ title, note, action, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-gray-900">{title}</h2>
          {note && <p className="text-sm text-gray-500 mt-1">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Buttons({ busy, onSave, onCancel }) {
  return (
    <div className="mt-6 flex gap-3">
      <Button disabled={busy} onClick={onSave} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Save</Button>
      <Button disabled={busy} variant="outline" onClick={onCancel} className="cursor-pointer">Cancel</Button>
    </div>
  );
}

function RoomDetailsView({ room, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Which part is being edited: "room", "type" or "amenities".
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [catalog, setCatalog] = useState([]);
  if (!room) return null;
  const kind = room.kind;
  const sharedNote = kind ? "Shared by every " + kind.name + " room." : undefined;

  const act = async (run) => {
    setBusy(true);
    setProblem("");
    try {
      await run();
      reload();
      return true;
    } catch (e) {
      setProblem(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const change = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const begin = (part) => {
    setProblem("");
    if (part === "room")
      setForm({
        name: room.number,
        floor: room.floor ? String(room.floor) : "",
        kind: kind ? kind.id : "",
        availability: room.status === "maintenance" ? "MAINTENANCE" : "AVAILABLE",
        housekeeping: room.housekeeping ?? "CLEAN",
        ...(kind && { basePrice: String(kind.basePrice), maxGuests: String(kind.maxGuests), bedName: kind.bed.name, bedCount: String(kind.bed.count) }),
      });
    if (part === "type")
      setForm({ slogan: kind.slogan, description: kind.description, highlights: kind.highlights.join("\n"), basePrice: String(kind.basePrice), maxGuests: String(kind.maxGuests), bedName: kind.bed.name, bedCount: String(kind.bed.count) });
    if (part === "amenities") {
      setForm({ amenityIds: kind.amenityIds });
      act(async () => setCatalog(await loadAmenities()));
    }
    setEditing(part);
  };
  const finish = async (run) => {
    if (await act(run)) setEditing(null);
  };
  const saveRoomForm = () =>
    finish(async () => {
      const moved = kind && form.kind !== kind.id;
      // Rate, guests and bed belong to the room type: only what was changed is sent there, and never while the room is changing type.
      const shared = {};
      if (kind && !moved) {
        const rate = Number(form.basePrice);
        const sleeps = Number(form.maxGuests);
        const beds = Number(form.bedCount);
        if (rate !== Number(kind.basePrice)) {
          if (form.basePrice.trim() === "" || !(rate >= 0)) throw new Error("Enter the rate a night.");
          shared.basePrice = rate;
        }
        if (sleeps !== Number(kind.maxGuests)) {
          if (!Number.isInteger(sleeps) || sleeps < 1 || sleeps > 50) throw new Error("Sleeps must be a whole number from 1 to 50.");
          shared.maxGuests = sleeps;
        }
        if (form.bedName !== kind.bed.name || beds !== Number(kind.bed.count)) {
          if (form.bedName.trim() === "" || !Number.isInteger(beds) || beds < 1 || beds > 10) throw new Error("Enter the bed and how many there are (1 to 10).");
          shared.bed = { name: form.bedName.trim(), count: beds };
        }
      }
      await saveRoom(room.id, { name: form.name, ...(form.floor.trim() !== "" && { floor: Number(form.floor) }), ...(moved && { kind: form.kind }) });
      if (!occupied && form.availability !== (room.status === "maintenance" ? "MAINTENANCE" : "AVAILABLE")) await setRoomStatus(room.id, form.availability);
      if (form.housekeeping !== (room.housekeeping ?? "CLEAN") && form.housekeeping !== "DIRTY") await setHousekeeping(room.id, form.housekeeping);
      if (Object.keys(shared).length) await saveRoomType(kind.id, shared);
    });
  const saveTypeForm = () =>
    finish(() =>
      saveRoomType(kind.id, {
        slogan: form.slogan,
        description: form.description,
        highlights: form.highlights.split("\n"),
        basePrice: Number(form.basePrice),
        maxGuests: Number(form.maxGuests),
        bed: { name: form.bedName, count: Number(form.bedCount) },
      }),
    );
  const saveAmenities = () => finish(() => saveRoomType(kind.id, { amenityIds: form.amenityIds }));
  const toggle = (id) => setForm({ ...form, amenityIds: form.amenityIds.includes(id) ? form.amenityIds.filter((x) => x !== id) : [...form.amenityIds, id] });
  const onPhoto = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (file) act(() => addRoomTypePhoto(kind.id, file));
  };
  const access = useAccess();
  const editButton = (part, label) => !access.editRooms ? null : (
    <Button variant="outline" size="sm" disabled={busy || editing !== null} onClick={() => begin(part)} className="cursor-pointer">{label}</Button>
  );

  const occupied = room.status === "occupied";
  const status = room.status.charAt(0).toUpperCase() + room.status.slice(1);
  const groups = [];
  for (const a of catalog) {
    let g = groups.find((x) => x.group === a.group);
    if (!g) groups.push((g = { group: a.group, items: [] }));
    g.items.push(a);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/room-status")} aria-label="Back to rooms" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-gray-900">{room.number}</h1>
              <p className="text-sm text-gray-600">{room.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={pillClass(roomTone(room.status))}>{"• " + status}</span>
            <DropdownMenu>
              {/* A plain trigger: the prototype's Button does not pass the menu its ref, so as the trigger it left the menu off-screen. */}
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">
                Change Status
                <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                  <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {!occupied && room.status !== "available" && <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setRoomStatus(room.id, "AVAILABLE"))}>Back in service</DropdownMenuItem>}
                {!occupied && room.status !== "maintenance" && <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setRoomStatus(room.id, "MAINTENANCE"))}>Out of service</DropdownMenuItem>}
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "CLEANING"))}>Cleaning started</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "CLEAN"))}>Marked clean</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "INSPECTED"))}>Inspected</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="p-8 max-w-7xl">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}

        {(room.images.length > 0 || kind) && (
          <Card
            title="Photos"
            note={sharedNote}
            action={
              kind && (
                <label className={"inline-flex items-center gap-2 rounded-md border border-gray-200 px-3 py-1.5 text-sm text-gray-900 " + (busy ? "opacity-50" : "cursor-pointer hover:bg-gray-50")}>
                  <Upload className="w-4 h-4" />
                  Add photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={onPhoto} className="sr-only" />
                </label>
              )
            }
          >
            <div className="grid grid-cols-3 md:grid-cols-6 gap-6">
              {room.images.map((image, index) => (
                <div key={image.id} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                  <a href={image.url} target="_blank" rel="noreferrer" className="block w-full h-full">
                    <ImageWithFallback src={thumb(image.url)} alt={room.type + " photo " + (index + 1)} className="w-full h-full object-cover" />
                  </a>
                  {kind && room.images.length > 1 && (
                    <button
                      aria-label={"Remove photo " + (index + 1)}
                      disabled={busy}
                      onClick={() => window.confirm("Remove this photo from every " + kind.name + " room?") && act(() => removeRoomTypePhoto(kind.id, image.id))}
                      className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-gray-700 shadow hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card title="Room Details" note={kind ? "Sleeps, bed and rate are shared by every " + kind.name + " room." : undefined} action={editing === null && editButton("room", "Edit room")}>
          {editing === "room" ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl">
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-name">Room name</label>
                  <Input id="room-name" value={form.name} onChange={change("name")} maxLength={150} className="bg-white border-gray-200" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-floor">Floor</label>
                  <Input id="room-floor" type="number" min="-5" max="200" step="1" value={form.floor} onChange={change("floor")} className="bg-white border-gray-200" />
                </div>
                {kind && (
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="room-kind">Room type</label>
                    <select id="room-kind" value={form.kind} onChange={change("kind")} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900">
                      {room.kinds.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                    </select>
                    {form.kind !== kind.id && <p className="mt-1 text-xs text-gray-500">The room takes on the new type's rate, guests and bed.</p>}
                  </div>
                )}
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-availability">Availability status</label>
                  <select id="room-availability" value={form.availability} onChange={change("availability")} disabled={occupied} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 disabled:opacity-60">
                    <option value="AVAILABLE">Available</option>
                    <option value="MAINTENANCE">Out of service</option>
                  </select>
                  {occupied && <p className="mt-1 text-xs text-gray-500">A guest is in this room. Check them out first.</p>}
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-housekeeping">Housekeeping</label>
                  <select id="room-housekeeping" value={form.housekeeping} onChange={change("housekeeping")} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900">
                    {room.housekeeping === "DIRTY" && <option value="DIRTY" disabled>Dirty</option>}
                    <option value="CLEANING">Being cleaned</option>
                    <option value="CLEAN">Clean</option>
                    <option value="INSPECTED">Inspected</option>
                  </select>
                </div>
              </div>
              {kind && (
                <fieldset disabled={form.kind !== kind.id} className="mt-6 max-w-xl border-t border-gray-200 pt-4 disabled:opacity-60">
                  <p className="mb-4 text-sm text-gray-600">
                    {form.kind !== kind.id ? "Save the new room type first to change its rate, guests or bed." : "Changing these changes every " + kind.name + " room, not only this one."}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-price">{"Rate a night (" + kind.currency + ")"}</label>
                      <Input id="room-price" type="number" min="0" step="0.01" value={form.basePrice} onChange={change("basePrice")} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-guests">Sleeps (guests)</label>
                      <Input id="room-guests" type="number" min="1" max="50" step="1" value={form.maxGuests} onChange={change("maxGuests")} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-bed">Bed</label>
                      <Input id="room-bed" value={form.bedName} onChange={change("bedName")} maxLength={50} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-beds">Number of beds</label>
                      <Input id="room-beds" type="number" min="1" max="10" step="1" value={form.bedCount} onChange={change("bedCount")} className="bg-white border-gray-200" />
                    </div>
                  </div>
                </fieldset>
              )}
              <Buttons busy={busy} onSave={saveRoomForm} onCancel={() => setEditing(null)} />
            </>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Field label="Room">{room.number}</Field>
              <Field label="Room type">{room.type}</Field>
              <Field label="Floor">{room.floor ? String(room.floor) : ""}</Field>
              <Field label="Availability status">{status}</Field>
              <Field label="Housekeeping">{HOUSEKEEPING[room.housekeeping] ?? ""}</Field>
              <Field label="Sleeps">{room.maxGuests ? room.maxGuests + (room.maxGuests === 1 ? " guest" : " guests") : ""}</Field>
              <Field label="Bed">{room.bed}</Field>
              <Field label="Rate">{room.rate}</Field>
            </div>
          )}
        </Card>

        {(room.slogan || room.description || room.highlights.length > 0 || kind) && (
          <Card title={kind ? "About " + kind.name : "About this room"} note={sharedNote} action={kind && editing === null && editButton("type", "Edit room type")}>
            {editing === "type" ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl mb-6">
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-price">{"Rate a night (" + kind.currency + ")"}</label>
                    <Input id="type-price" type="number" min="0" step="0.01" value={form.basePrice} onChange={change("basePrice")} className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-guests">Sleeps (guests)</label>
                    <Input id="type-guests" type="number" min="1" max="50" step="1" value={form.maxGuests} onChange={change("maxGuests")} className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-bed">Bed</label>
                    <Input id="type-bed" value={form.bedName} onChange={change("bedName")} maxLength={50} placeholder="King-size" className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-beds">Number of beds</label>
                    <Input id="type-beds" type="number" min="1" max="10" step="1" value={form.bedCount} onChange={change("bedCount")} className="bg-white border-gray-200" />
                  </div>
                </div>
                <div className="mb-6">
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-slogan">Tagline</label>
                  <Input id="type-slogan" value={form.slogan} onChange={change("slogan")} maxLength={200} className="bg-white border-gray-200" />
                </div>
                <div className="mb-6">
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-description">Description</label>
                  <Textarea id="type-description" rows={4} value={form.description} onChange={change("description")} maxLength={2000} className="bg-white border-gray-200" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-highlights">Highlights (one on each line, up to 10)</label>
                  <Textarea id="type-highlights" rows={4} value={form.highlights} onChange={change("highlights")} className="bg-white border-gray-200" />
                </div>
                <Buttons busy={busy} onSave={saveTypeForm} onCancel={() => setEditing(null)} />
              </>
            ) : (
              <>
                {room.slogan && <p className="text-gray-900 mb-1">{room.slogan}</p>}
                {room.description && <p className="text-sm text-gray-600">{room.description}</p>}
                {room.highlights.length > 0 && (
                  <ul className="mt-4 list-disc pl-5 text-sm text-gray-600 space-y-1">
                    {room.highlights.map((h) => <li key={h}>{h}</li>)}
                  </ul>
                )}
              </>
            )}
          </Card>
        )}

        {(room.amenities.length > 0 || kind) && (
          <Card title="Room Amenities" note={sharedNote} action={kind && editing === null && editButton("amenities", "Edit amenities")}>
            {editing === "amenities" ? (
              <>
                {catalog.length === 0 ? (
                  <p className="text-sm text-gray-600">Loading the amenities…</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {groups.map((g) => (
                      <fieldset key={g.group}>
                        <legend className="text-sm text-gray-900 mb-2">{g.group}</legend>
                        <div className="space-y-2">
                          {g.items.map((a) => (
                            <label key={a.id} className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                              <Checkbox checked={form.amenityIds.includes(a.id)} onCheckedChange={() => toggle(a.id)} />
                              {a.name}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                )}
                <Buttons busy={busy || catalog.length === 0} onSave={saveAmenities} onCancel={() => setEditing(null)} />
              </>
            ) : room.amenities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {room.amenities.map((group) => (
                  <div key={group.category}>
                    <p className="text-sm text-gray-900 mb-2">{group.category}</p>
                    <ul className="space-y-1 text-sm text-gray-600">
                      {group.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-600">No amenities have been added yet.</p>
            )}
          </Card>
        )}

        <Card title="Guest Details">
          {room.stay ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Field label="Full name">{room.stay.name}</Field>
              <Field label="Email">{room.stay.email}</Field>
              <Field label="Phone number">{room.stay.phone}</Field>
              <Field label="Booking">{room.stay.booking}</Field>
              <Field label="Check-in">{room.stay.checkIn}</Field>
              <Field label="Check-out">{room.stay.checkOut}</Field>
            </div>
          ) : (
            <p className="text-sm text-gray-600">No guest is staying in this room.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
