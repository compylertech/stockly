// @ts-nocheck
import { useNavigate } from "../../compat/router";
import { Bed, Building2, User, Calendar, ChevronRight } from "lucide-react";

interface Room {
  id: string;
  roomNumber: string;
  type: string;
  floor: string;
  status: "Available" | "Occupied" | "Maintenance" | "Cleaning";
  guestName?: string;
  checkoutDate?: string;
}

interface RoomListViewProps {
  rooms: Room[];
}

const statusColors = {
  Available: {
    bg: "bg-green-50",
    border: "border-l-green-500",
    dot: "bg-green-500",
    text: "text-green-600",
  },
  Occupied: {
    bg: "bg-red-50",
    border: "border-l-red-500",
    dot: "bg-red-500",
    text: "text-red-600",
  },
  Maintenance: {
    bg: "bg-orange-50",
    border: "border-l-orange-500",
    dot: "bg-orange-500",
    text: "text-orange-600",
  },
  Cleaning: {
    bg: "bg-blue-50",
    border: "border-l-blue-500",
    dot: "bg-blue-500",
    text: "text-blue-600",
  },
};

export function RoomListView({ rooms }: RoomListViewProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-0">
      {rooms.map((room) => {
        const colors = statusColors[room.status];
        return (
          <div
            key={room.id}
            onClick={() => navigate(`/room/${room.id}`)}
            className={`bg-white border border-gray-200 border-l-4 ${colors.border} p-4 cursor-pointer hover:bg-gray-50 transition-colors`}
          >
            <div className="flex items-center justify-between gap-4">
              {/* Left section - Room info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-4 mb-4">
                  <h3 className="text-gray-900">{room.roomNumber}</h3>
                  <div className="flex items-center gap-1 px-2 py-1 bg-white border border-gray-200 rounded-md">
                    <div className={`w-3 h-3 rounded-full ${colors.dot}`} />
                    <span className={`text-xs ${colors.text}`}>
                      {room.status}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Bed className="w-5 h-5" />
                    <span>{room.type}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Building2 className="w-5 h-5" />
                    <span>{room.floor}</span>
                  </div>
                </div>
              </div>

              {/* Right section - Guest info */}
              <div className="flex items-center gap-4">
                {room.guestName && room.checkoutDate ? (
                  <div className="w-60 space-y-1">
                    <div className="flex items-center gap-3 px-5 py-1">
                      <User className="w-5 h-5 text-gray-500" />
                      <span className="text-sm text-gray-600">
                        {room.guestName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 px-5 py-1">
                      <Calendar className="w-5 h-5 text-gray-500" />
                      <span className="text-sm text-gray-600">
                        Until: {room.checkoutDate}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-60 space-y-1">
                    <div className="flex items-center gap-3 px-5 py-1">
                      <User className="w-5 h-5 text-gray-500" />
                      <span className="text-sm text-gray-600">--</span>
                    </div>
                    <div className="flex items-center gap-3 px-5 py-1">
                      <Calendar className="w-5 h-5 text-gray-500" />
                      <span className="text-sm text-gray-600">--</span>
                    </div>
                  </div>
                )}

                <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronRight className="w-5 h-5 text-gray-900" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}