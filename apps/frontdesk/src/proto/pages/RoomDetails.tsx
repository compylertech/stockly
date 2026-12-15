// @ts-nocheck
import { Pending, setHousekeeping, setRoomStatus, useRoomDetail } from "../../data/frontdesk";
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

function RoomDetailsView({ room, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!room) return null;
  const act = async (run) => {
    setBusy(true);
    setProblem("");
    try {
      await run();
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  const occupied = room.status === "occupied";
  const status = room.status.charAt(0).toUpperCase() + room.status.slice(1);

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
              <DropdownMenuTrigger asChild>
                <Button disabled={busy} variant="outline" className="border-teal-700 text-teal-700 hover:bg-teal-50 cursor-pointer">
                  Change Status
                  <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 20 20">
                    <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Button>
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

        {room.images.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
            <div className="grid grid-cols-3 md:grid-cols-6 gap-6">
              {room.images.map((image, index) => (
                <a key={image} href={image} target="_blank" rel="noreferrer" className="aspect-square rounded-lg overflow-hidden bg-gray-100 block">
                  <ImageWithFallback src={image} alt={room.type + " photo " + (index + 1)} className="w-full h-full object-cover" />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-gray-900 mb-6">Room Details</h2>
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
          {(room.slogan || room.description) && (
            <div className="mt-6 border-t border-gray-100 pt-6">
              {room.slogan && <p className="text-gray-900 mb-1">{room.slogan}</p>}
              {room.description && <p className="text-sm text-gray-600">{room.description}</p>}
            </div>
          )}
          {room.highlights.length > 0 && (
            <ul className="mt-4 list-disc pl-5 text-sm text-gray-600 space-y-1">
              {room.highlights.map((h) => <li key={h}>{h}</li>)}
            </ul>
          )}
        </div>

        {room.amenities.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <h2 className="text-gray-900 mb-6">Room Amenities</h2>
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
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Guest Details</h2>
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
        </div>
      </div>
    </div>
  );
}
