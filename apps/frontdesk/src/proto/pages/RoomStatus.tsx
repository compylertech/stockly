// @ts-nocheck
import { ChevronRight } from 'lucide-react';
import { pillClass, roomTone } from "../lib/status-tone";
import { useState } from 'react';
import { useNavigate } from '../../compat/router';
import { Search, Building2, DoorOpen, DoorClosed, Wrench, Sparkles, Plus, Grid3x3, List, LayoutGrid, Bed, User, Calendar } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { RoomListView } from '../components/RoomListView';
import { RoomKanbanView } from '../components/RoomKanbanView';

interface Room {
  id: string;
  number: string;
  type: string;
  floor: number;
  status: 'available' | 'occupied' | 'maintenance' | 'cleaning';
  guest?: string;
  checkoutDate?: string;
}

const mockRooms: Room[] = [
  { id: '1', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'available' },
  { id: '2', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'occupied', guest: 'John Smith', checkoutDate: 'Jun 12, 2025' },
  { id: '3', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'maintenance' },
  { id: '4', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'cleaning' },
  { id: '5', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'occupied', guest: 'John Smith', checkoutDate: 'Jun 12, 2025' },
  { id: '6', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'available' },
  { id: '7', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'maintenance' },
  { id: '8', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'cleaning' },
  { id: '9', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'occupied', guest: 'John Smith', checkoutDate: 'Jun 12, 2025' },
  { id: '10', number: 'Suite 101', type: 'Luxury suite', floor: 1, status: 'available' },
  { id: '11', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'maintenance' },
  { id: '12', number: 'Room 102', type: 'Standard Room', floor: 1, status: 'cleaning' },
];

// Counted from the rooms themselves, so the tiles always add up.
const count = (status: Room['status']) => mockRooms.filter((r) => r.status === status).length;
const stats = [
  { label: 'Total rooms', value: String(mockRooms.length), description: 'Across all floors', icon: Building2, tone: 'brand' as const },
  { label: 'Occupied', value: String(count('occupied')), description: 'Guest checked in', icon: DoorClosed, tone: 'danger' as const },
  { label: 'Available', value: String(count('available')), description: 'Ready for check-in', icon: DoorOpen, tone: 'success' as const },
  { label: 'Maintenance', value: String(count('maintenance')), description: 'Needs attention', icon: Wrench, tone: 'warning' as const },
  { label: 'Cleaning', value: String(count('cleaning')), description: 'Housekeeping', icon: Sparkles, tone: 'info' as const },
];
const ICON_TILE = {
  brand: 'bg-pill-brand-bg text-pill-brand-fg',
  danger: 'bg-pill-danger-bg text-pill-danger-fg',
  success: 'bg-pill-success-bg text-pill-success-fg',
  warning: 'bg-pill-warning-bg text-pill-warning-fg',
  info: 'bg-pill-info-bg text-pill-info-fg',
};

export default function RoomStatus() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'kanban'>('grid');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'border-green-500';
      case 'occupied':
        return 'border-red-500';
      case 'maintenance':
        return 'border-orange-500';
      case 'cleaning':
        return 'border-blue-500';
      default:
        return 'border-gray-300';
    }
  };

  const getStatusDotColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'bg-green-500';
      case 'occupied':
        return 'bg-red-500';
      case 'maintenance':
        return 'bg-orange-500';
      case 'cleaning':
        return 'bg-blue-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  // Transform rooms for list and kanban views
  const transformedRooms = mockRooms.map((room) => ({
    id: room.id,
    roomNumber: room.number,
    type: room.type,
    floor: `Floor ${room.floor}`,
    status: getStatusText(room.status) as "Available" | "Occupied" | "Maintenance" | "Cleaning",
    guestName: room.guest,
    checkoutDate: room.checkoutDate,
  }));

  return (
    <div className="p-6 bg-background min-h-screen">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-card rounded-xl border border-border px-5 py-4 flex items-start justify-between">
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-medium text-muted-foreground">{stat.label}</span>
              <span className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">{stat.value}</span>
              <span className="text-xs text-muted-foreground">{stat.description}</span>
            </div>
            <div className={`${ICON_TILE[stat.tone]} h-9 w-9 rounded-lg flex items-center justify-center`}>
              <stat.icon className="w-[18px] h-[18px]" />
            </div>
          </div>
        ))}
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white border-gray-300"
          />
        </div>
      </div>

      {/* Filters and View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Select value={roomTypeFilter} onValueChange={setRoomTypeFilter}>
            <SelectTrigger className="w-[180px] bg-white border-gray-300">
              <SelectValue placeholder="Room Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Room Types</SelectItem>
              <SelectItem value="luxury">Luxury Suite</SelectItem>
              <SelectItem value="standard">Standard Room</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px] bg-white border-gray-300">
              <SelectValue placeholder="Room Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="occupied">Occupied</SelectItem>
              <SelectItem value="maintenance">Maintenance</SelectItem>
              <SelectItem value="cleaning">Cleaning</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="bg-gray-100 rounded-lg p-1 flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('grid')}
            className={`cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white text-gray-900'
                : 'text-gray-500 hover:bg-transparent'
            }`}
          >
            Grid
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('list')}
            className={`cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-gray-900'
                : 'text-gray-500 hover:bg-transparent'
            }`}
          >
            List
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('kanban')}
            className={`cursor-pointer ${
              viewMode === 'kanban'
                ? 'bg-white text-gray-900'
                : 'text-gray-500 hover:bg-transparent'
            }`}
          >
            Kanban
          </Button>
        </div>
      </div>

      {/* Rooms Display - Grid/List/Kanban Views */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {mockRooms.map((room) => (
            <div
              key={room.id}
              onClick={() => navigate(`/room/${room.id}`)}
              className="bg-card rounded-xl border border-border overflow-hidden flex flex-col hover:border-[#d0d5dd] hover:shadow-sm transition cursor-pointer"
            >
              <div className="p-4 flex flex-col gap-3">
              {/* Header with Room Number and Status */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">{room.number}</span>
                <span className={pillClass(roomTone(room.status))}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                  {getStatusText(room.status)}
                </span>
              </div>

              <div className="flex items-center gap-4 text-[13px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><Bed className="w-4 h-4" />{room.type}</span>
                <span className="flex items-center gap-1.5"><Building2 className="w-4 h-4" />Floor {room.floor}</span>
              </div>
              </div>

              {/* Guest, or why the room is free */}
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-background px-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <span className={room.guest ? 'truncate text-[13px] font-medium text-foreground' : 'text-[13px] text-muted-foreground'}>
                    {room.guest || 'No guest'}
                  </span>
                  <span className="text-xs text-muted-foreground">{room.checkoutDate ? `Until ${room.checkoutDate}` : '—'}</span>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden />
              </div>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'list' && <RoomListView rooms={transformedRooms} />}

      {viewMode === 'kanban' && <RoomKanbanView rooms={transformedRooms} />}
    </div>
  );
}