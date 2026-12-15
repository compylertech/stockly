// @ts-nocheck
import { useState, useMemo } from "react";
import { useNavigate } from "../../compat/router";
import { Search, Calendar, Check, X, MoreVertical } from "lucide-react";
import { Input } from "../components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Checkbox } from "../components/ui/checkbox";
import { Badge } from "../components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { Pagination } from "../components/Pagination";

interface Guest {
  id: string;
  name: string;
  room: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  amount: string;
  source: string;
  status: "Awaiting confirmation" | "Confirmed" | "Due in" | "Checked out" | "Cancelled" | "Check in";
  selfCheckIn: boolean;
  selfCheckOut: boolean;
}

const mockGuests: Guest[] = [
  {
    id: "2000",
    name: "Barbara Amoako",
    room: "Family Bung...",
    roomNumber: "453",
    checkIn: "2020-08-08",
    checkOut: "-",
    amount: "GH₵ 100.00",
    source: "Walk-in",
    status: "Check in",
    selfCheckIn: true,
    selfCheckOut: false
  },
  {
    id: "12270",
    name: "John Smith",
    room: "Honeymoon...",
    roomNumber: "600",
    checkIn: "-",
    checkOut: "-",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Awaiting confirmation",
    selfCheckIn: false,
    selfCheckOut: false
  },
  {
    id: "12118",
    name: "David Kemp",
    room: "Ocean View...",
    roomNumber: "492",
    checkIn: "-",
    checkOut: "-",
    amount: "GH₵ 100.00",
    source: "Booking",
    status: "Confirmed",
    selfCheckIn: false,
    selfCheckOut: false
  },
  {
    id: "14997",
    name: "Bob Simons",
    room: "Cityscape S...",
    roomNumber: "647",
    checkIn: "2020-08-08",
    checkOut: "-",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Due in",
    selfCheckIn: true,
    selfCheckOut: false
  },
  {
    id: "14216",
    name: "James Ruskin",
    room: "Adjoining R...",
    roomNumber: "447",
    checkIn: "2025-12-12",
    checkOut: "2025-12-12",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Checked out",
    selfCheckIn: true,
    selfCheckOut: true
  },
  {
    id: "12959",
    name: "Joan Smith",
    room: "Romantic Spa V...",
    roomNumber: "583",
    checkIn: "2021-01-01",
    checkOut: "2020-08-08",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Cancelled",
    selfCheckIn: false,
    selfCheckOut: false
  },
  {
    id: "12960",
    name: "Sarah Johnson",
    room: "Ocean View Villa",
    roomNumber: "234",
    checkIn: "2021-01-01",
    checkOut: "2020-08-08",
    amount: "GH₵ 100.00",
    source: "Airbnb",
    status: "Check in",
    selfCheckIn: true,
    selfCheckOut: false
  },
];

const getStatusVariant = (status: Guest["status"]) => {
  switch (status) {
    case "Awaiting confirmation":
      return "bg-orange-50 text-orange-600 border-orange-200";
    case "Confirmed":
      return "bg-gray-50 text-gray-600 border-gray-200";
    case "Due in":
      return "bg-orange-50 text-orange-600 border-orange-200";
    case "Checked out":
      return "bg-red-50 text-red-600 border-red-200";
    case "Cancelled":
      return "bg-red-50 text-red-600 border-red-200";
    case "Check in":
      return "bg-green-50 text-green-600 border-green-200";
    default:
      return "bg-gray-50 text-gray-600 border-gray-200";
  }
};

export default function Guests() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [roomType, setRoomType] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channel, setChannel] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(7);

  // Filter guests based on all filter criteria
  const filteredGuests = useMemo(() => {
    return mockGuests.filter((guest) => {
      // Search filter - searches across multiple fields
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || 
        guest.id.toLowerCase().includes(searchLower) ||
        guest.name.toLowerCase().includes(searchLower) ||
        guest.room.toLowerCase().includes(searchLower) ||
        guest.roomNumber.toLowerCase().includes(searchLower) ||
        guest.source.toLowerCase().includes(searchLower);

      // Room type filter
      const matchesRoomType = !roomType || roomType === "all" || 
        guest.room.toLowerCase().includes(roomType.toLowerCase());

      // Status filter
      const matchesStatus = !statusFilter || statusFilter === "all" ||
        guest.status.toLowerCase().replace(" ", "") === statusFilter.toLowerCase();

      // Channel/Source filter
      const matchesChannel = !channel || channel === "all" ||
        guest.source.toLowerCase() === channel.toLowerCase() ||
        (channel === "booking" && guest.source.toLowerCase() === "booking");

      // Date filter - matches check-in or check-out date
      const matchesDate = !dateFilter ||
        guest.checkIn.includes(dateFilter) ||
        guest.checkOut.includes(dateFilter);

      return matchesSearch && matchesRoomType && matchesStatus && matchesChannel && matchesDate;
    });
  }, [searchQuery, roomType, statusFilter, channel, dateFilter]);

  // Paginated guests
  const paginatedGuests = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredGuests.slice(startIndex, endIndex);
  }, [filteredGuests, currentPage, itemsPerPage]);

  // Calculate total pages based on filtered results
  const totalPages = Math.ceil(filteredGuests.length / itemsPerPage) || 1;

  // Reset to page 1 when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchQuery, roomType, statusFilter, channel, dateFilter]);

  return (
    <div className="p-6 space-y-6">
      {/* Filters Section */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white border border-gray-200"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap gap-3 items-center w-full sm:w-auto">
          <Select value={roomType} onValueChange={setRoomType}>
            <SelectTrigger className="w-full sm:w-36 bg-white border border-gray-200">
              <SelectValue placeholder="Room Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Rooms</SelectItem>
              <SelectItem value="honeymoon">Honeymoon Suite</SelectItem>
              <SelectItem value="ocean">Ocean View Villa</SelectItem>
              <SelectItem value="cityscape">Cityscape Studio</SelectItem>
              <SelectItem value="adjoining">Adjoining Rooms</SelectItem>
              <SelectItem value="spa">Romantic Spa Villa</SelectItem>
              <SelectItem value="family">Family Bungalow</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-32 bg-white border border-gray-200">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="awaiting">Awaiting confirmation</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="duein">Due in</SelectItem>
              <SelectItem value="checked">Checked out</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="checkin">Check in</SelectItem>
            </SelectContent>
          </Select>

          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger className="w-full sm:w-44 bg-white border border-gray-200">
              <SelectValue placeholder="Booking Channels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Channels</SelectItem>
              <SelectItem value="website">Website</SelectItem>
              <SelectItem value="booking">Booking.com</SelectItem>
              <SelectItem value="airbnb">Airbnb</SelectItem>
              <SelectItem value="expedia">Expedia</SelectItem>
              <SelectItem value="walk-in">Walk-in</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-40">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              type="text"
              placeholder="DD / MM / YYYY"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="pl-10 bg-white border border-gray-200"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 py-4 pl-6">
                  <Checkbox />
                </TableHead>
                <TableHead className="py-4 text-[#525866]">Booking ID</TableHead>
                <TableHead className="py-4 text-[#525866]">Name</TableHead>
                <TableHead className="py-4 text-[#525866]">Room</TableHead>
                <TableHead className="py-4 text-[#525866]">Room number</TableHead>
                <TableHead className="py-4 text-[#525866]">Check in</TableHead>
                <TableHead className="py-4 text-[#525866]">Check out</TableHead>
                <TableHead className="py-4 text-[#525866]">Amount</TableHead>
                <TableHead className="py-4 text-[#525866]">Source</TableHead>
                <TableHead className="py-4 text-[#525866]">Status</TableHead>
                <TableHead className="py-4 text-[#525866]">Self check in/out</TableHead>
                <TableHead className="w-12 py-4"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedGuests.length > 0 ? (
                paginatedGuests.map((guest, index) => (
                  <TableRow key={`${guest.id}-${index}`} className="h-[58px]">
                    <TableCell className="py-4 pl-6">
                      <Checkbox />
                    </TableCell>
                    <TableCell 
                      className="py-4 text-[#0e6656] cursor-pointer hover:underline"
                      onClick={() => navigate(`/guest/${guest.id}`)}
                    >
                      {guest.id}
                    </TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.name}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.room}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.roomNumber}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.checkIn}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.checkOut}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.amount}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{guest.source}</TableCell>
                    <TableCell className="py-4">
                      <Badge 
                        variant="outline" 
                        className={`${getStatusVariant(guest.status)} text-xs`}
                      >
                        • {guest.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-4">
                      <div className="flex items-center gap-2">
                        {guest.selfCheckIn && (
                          <div className="w-6 h-6 rounded-full bg-green-50 border border-green-200 flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 text-green-600" />
                          </div>
                        )}
                        {guest.selfCheckOut && (
                          <div className="w-6 h-6 rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
                            <X className="w-3.5 h-3.5 text-red-600" />
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="py-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="cursor-pointer hover:bg-gray-100 rounded p-1">
                          <MoreVertical className="w-4 h-4 text-gray-600" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem 
                            className="cursor-pointer"
                            onClick={() => navigate(`/guest/${guest.id}`)}
                          >
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer">
                            Room details
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={12} className="py-8 text-center text-gray-500">
                    No guests found matching your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        itemsPerPage={itemsPerPage}
        onItemsPerPageChange={setItemsPerPage}
      />
    </div>
  );
}