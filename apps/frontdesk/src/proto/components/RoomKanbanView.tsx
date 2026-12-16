// @ts-nocheck
import { useState } from "react";
import { roomTone, toneClass } from "../lib/status-tone";
import { useNavigate } from "../../compat/router";
import { Bed, Building2, User, Calendar, LayoutGrid } from "lucide-react";

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  floor: string;
  status: "Available" | "Occupied" | "Maintenance" | "Cleaning";
  guestName?: string;
  checkoutDate?: string;
}

interface RoomKanbanViewProps {
  rooms: Room[];
}

const statusConfig = {
  Available: {
    label: "Available",
    bg: "bg-green-500",
    cardBg: "bg-green-50",
    icon: LayoutGrid,
  },
  Occupied: {
    label: "Occupied",
    bg: "bg-red-500",
    cardBg: "bg-red-50",
    icon: LayoutGrid,
  },
  Maintenance: {
    label: "Maintenance",
    bg: "bg-orange-500",
    cardBg: "bg-orange-50",
    icon: LayoutGrid,
  },
  Cleaning: {
    label: "Cleaning",
    bg: "bg-blue-500",
    cardBg: "bg-blue-50",
    icon: LayoutGrid,
  },
};

export function RoomKanbanView({ rooms }: RoomKanbanViewProps) {
  const navigate = useNavigate();
  const [pages, setPages] = useState({});

  const groupedRooms = {
    Available: rooms.filter((r) => r.status === "Available"),
    Occupied: rooms.filter((r) => r.status === "Occupied"),
    Maintenance: rooms.filter((r) => r.status === "Maintenance"),
    Cleaning: rooms.filter((r) => r.status === "Cleaning"),
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {(Object.keys(statusConfig) as Array<keyof typeof statusConfig>).map(
        (status) => {
          const config = statusConfig[status];
          const Icon = config.icon;
          const statusRooms = groupedRooms[status];
          const total = Math.max(1, Math.ceil(statusRooms.length / 5));
          const current = Math.min(pages[status] ?? 1, total);
          const go = (n) => setPages({ ...pages, [status]: n });

          return (
            <div key={status} className="flex flex-col rounded-xl bg-muted p-2.5">
              {/* Column Header */}
              <div
                className={`${toneClass(roomTone(status))} rounded-lg px-3 py-2.5 mb-3 flex items-center gap-2`}
              >
                <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
                <span className="font-medium">{config.label}</span>
                <span className="ml-auto rounded-full bg-white/80 px-2 text-xs font-medium">{statusRooms.length}</span>
              </div>

              {/* Cards */}
              <div className="space-y-3 flex-1">
                {statusRooms.slice((current - 1) * 5, current * 5).map((room) => (
                  <div
                    key={room.id}
                    onClick={() => navigate(`/room/${room.id}`)}
                    className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:border-[#d0d5dd] hover:shadow-sm transition"
                  >
                    <h4 className="text-gray-900 mb-3">{room.roomNumber}</h4>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Bed className="w-5 h-5" />
                        <span>{room.type}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Building2 className="w-5 h-5" />
                        <span>{room.floor}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="w-5 h-5" />
                        <span>{room.guestName || "No guest"}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="w-5 h-5" />
                        <span>{room.checkoutDate ? `Until ${room.checkoutDate}` : "—"}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {total > 1 && (
                <nav aria-label={config.label + " pages"} className="mt-3 flex items-center justify-between text-sm text-gray-600">
                  <button type="button" aria-label={"Previous " + config.label + " rooms"} disabled={current === 1} onClick={() => go(current - 1)} className="rounded border border-gray-200 bg-white px-2.5 py-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">Previous</button>
                  <span>{current + " of " + total}</span>
                  <button type="button" aria-label={"Next " + config.label + " rooms"} disabled={current === total} onClick={() => go(current + 1)} className="rounded border border-gray-200 bg-white px-2.5 py-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">Next</button>
                </nav>
              )}
            </div>
          );
        }
      )}
    </div>
  );
}