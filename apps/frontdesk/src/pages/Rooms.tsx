import { useState } from "react";
import { Link } from "react-router-dom";
import { Shell } from "../layout/Shell";
import { RoomPill, useOutcome } from "../data/ui";
import { ROOM_LABEL, guestOf, longDay, typeOf } from "../data/domain";
import { store, useRecords } from "../data/store";
import type { RoomStatus } from "../data/types";
import { Empty, Select, StatCard } from "../ui";

const MANUAL: RoomStatus[] = ["available", "cleaning", "maintenance"];

/** Every room and what state it is in: free, with a guest, being cleaned, or out of service. */
export function Rooms() {
  const s = useRecords();
  const { run, node } = useOutcome();
  const [type, setType] = useState("");
  const [status, setStatus] = useState<"" | RoomStatus>("");
  const rooms = s.rooms.filter((r) => (!type || r.typeId === type) && (!status || r.status === status));
  const stay = (roomId: string) => s.bookings.find((b) => b.roomId === roomId && b.status === "checked-in");

  return (
    <Shell title="Room status" eyebrow={`${s.rooms.length} rooms`}>
      {node}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {(["available", "occupied", "cleaning", "maintenance"] as RoomStatus[]).map((k) => (
          <StatCard key={k} label={ROOM_LABEL[k]} value={s.rooms.filter((r) => r.status === k).length} />
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <div className="w-full sm:w-52">
          <Select aria-label="Room type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All room types</option>
            {s.roomTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-44">
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as "" | RoomStatus)}>
            <option value="">Any status</option>
            {(Object.keys(ROOM_LABEL) as RoomStatus[]).map((k) => (
              <option key={k} value={k}>
                {ROOM_LABEL[k]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {rooms.length ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Rooms">
          {rooms.map((r) => {
            const guest = stay(r.id);
            return (
              <li key={r.id} aria-label={`Room ${r.number}`} className="card-elevated p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-xl">Room {r.number}</div>
                    <div className="text-xs text-muted-foreground">
                      {typeOf(s, r.typeId).name} · floor {r.floor}
                    </div>
                  </div>
                  <RoomPill status={r.status} />
                </div>
                {guest && (
                  <p className="mt-3 text-sm">
                    <Link to={`/frontdesk/bookings/${guest.id}`} className="font-medium hover:underline">
                      {guestOf(s, guest.guestId).name}
                    </Link>
                    <span className="text-muted-foreground"> · leaves {longDay(guest.checkOut)}</span>
                  </p>
                )}
                <div className="mt-4">
                  <label htmlFor={`status-${r.id}`} className="sr-only">
                    Status of room {r.number}
                  </label>
                  <Select
                    id={`status-${r.id}`}
                    value={r.status}
                    disabled={r.status === "occupied"}
                    onChange={(e) => run(store.setRoomStatus(r.id, e.target.value as RoomStatus), `Room ${r.number} is ${ROOM_LABEL[e.target.value as RoomStatus].toLowerCase()}.`)}
                  >
                    {r.status === "occupied" && <option value="occupied">Occupied</option>}
                    {MANUAL.map((k) => (
                      <option key={k} value={k}>
                        {ROOM_LABEL[k]}
                      </option>
                    ))}
                  </Select>
                  {r.status === "occupied" && <p className="mt-1 text-xs text-muted-foreground">Check the guest out to change this.</p>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-4 card-elevated">
          <Empty title="No room matches that" />
        </div>
      )}
    </Shell>
  );
}
