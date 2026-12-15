// @ts-nocheck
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

          return (
            <div key={status} className="flex flex-col">
              {/* Column Header */}
              <div
                className={`${config.bg} text-white rounded-lg p-3 mb-3 flex items-center gap-2`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{config.label}</span>
              </div>

              {/* Cards */}
              <div className="space-y-3 flex-1">
                {statusRooms.map((room) => (
                  <div
                    key={room.id}
                    onClick={() => navigate(`/room/${room.id}`)}
                    className={`${config.cardBg} bg-white border border-gray-200 rounded-lg p-4 cursor-pointer hover:bg-gray-50 transition-colors`}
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
                        <span>{room.guestName || "-"}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="w-5 h-5" />
                        <span>{room.checkoutDate ? `Until: ${room.checkoutDate}` : "-"}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
      )}
    </div>
  );
}