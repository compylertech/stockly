// @ts-nocheck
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

const stats = [
  { label: 'Total Rooms', value: '15', description: 'All available rooms', icon: Building2, color: 'bg-gray-50', iconColor: 'text-gray-600' },
  { label: 'Occupied Rooms', value: '14', description: 'Currently in use', icon: DoorClosed, color: 'bg-red-50', iconColor: 'text-red-500' },
  { label: 'Available Rooms', value: '45', description: 'Ready for use', icon: DoorOpen, color: 'bg-green-50', iconColor: 'text-green-500' },
  { label: 'Maintenance', value: '20', description: 'Needs attention', icon: Wrench, color: 'bg-orange-50', iconColor: 'text-orange-500' },
  { label: 'Cleaning', value: '20', description: 'Housekeeping', icon: Sparkles, color: 'bg-blue-50', iconColor: 'text-blue-500' },
];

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
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-gray-900 mb-1">{stat.value}</div>
                <div className="text-sm text-gray-600">{stat.label}</div>
              </div>
              <div className={`${stat.color} p-2 rounded-lg`}>
                <stat.icon className={`w-5 h-5 ${stat.iconColor}`} />
              </div>
            </div>
            <div className="text-xs text-gray-500">{stat.description}</div>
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
              className={`bg-white rounded-lg border-2 ${getStatusColor(room.status)} p-4 hover:bg-gray-50 transition-colors cursor-pointer`}
            >
              {/* Header with Room Number and Status */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-gray-900">{room.number}</span>
                <div className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full ${getStatusDotColor(room.status)}`}></div>
                  <span className="text-sm text-gray-600">{getStatusText(room.status)}</span>
                </div>
              </div>

              {/* Room Details */}
              <div className="space-y-2.5">
                {/* Room Type */}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Bed className="w-4 h-4" />
                  <span>{room.type}</span>
                </div>

                {/* Floor */}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Building2 className="w-4 h-4" />
                  <span>Floor {room.floor}</span>
                </div>

                {/* Guest Name */}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <User className="w-4 h-4" />
                  <span>{room.guest || '--'}</span>
                </div>

                {/* Checkout Date */}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Calendar className="w-4 h-4" />
                  <span>{room.checkoutDate || '--'}</span>
                </div>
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