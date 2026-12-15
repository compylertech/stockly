// @ts-nocheck
import { useState, useMemo } from "react";
import { useNavigate } from "../../compat/router";
import { Search, Calendar } from "lucide-react";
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
import { Pagination } from "../components/Pagination";

interface Booking {
  id: string;
  name: string;
  room: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  amount: string;
  source: string;
  status: "Awaiting confirmation" | "Confirmed" | "Due out" | "Checked out" | "Cancelled" | "Check in";
}

const mockBookings: Booking[] = [
  {
    id: "12270",
    name: "John Smith",
    room: "Honeymoon Hid...",
    roomNumber: "-",
    checkIn: "2020-08-08",
    checkOut: "2020-08-08",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Awaiting confirmation"
  },
  {
    id: "12118",
    name: "David Kemp",
    room: "Ocean View Villa",
    roomNumber: "347",
    checkIn: "2020-08-08",
    checkOut: "2020-08-08",
    amount: "GH₵ 100.00",
    source: "Booking",
    status: "Confirmed"
  },
  {
    id: "14997",
    name: "Bob Simons",
    room: "Cityscape Studio",
    roomNumber: "985",
    checkIn: "2020-08-08",
    checkOut: "2020-08-08",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Due out"
  },
  {
    id: "14216",
    name: "James Ruskin",
    room: "Adjoining Rooms",
    roomNumber: "756",
    checkIn: "2025-12-12",
    checkOut: "2025-12-12",
    amount: "GH₵ 100.00",
    source: "Website",
    status: "Checked out"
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
    status: "Cancelled"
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
    status: "Check in"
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
    status: "Check in"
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
    status: "Check in"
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
    status: "Check in"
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
    status: "Check in"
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
    status: "Check in"
  },
];

const getStatusVariant = (status: Booking["status"]) => {
  switch (status) {
    case "Awaiting confirmation":
      return "bg-orange-50 text-orange-600 border-orange-200";
    case "Confirmed":
      return "bg-gray-50 text-gray-600 border-gray-200";
    case "Due out":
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

export default function Bookings() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [roomType, setRoomType] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channel, setChannel] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(7);

  // Filter bookings based on all filter criteria
  const filteredBookings = useMemo(() => {
    return mockBookings.filter((booking) => {
      // Search filter - searches across multiple fields
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || 
        booking.id.toLowerCase().includes(searchLower) ||
        booking.name.toLowerCase().includes(searchLower) ||
        booking.room.toLowerCase().includes(searchLower) ||
        booking.roomNumber.toLowerCase().includes(searchLower) ||
        booking.source.toLowerCase().includes(searchLower);

      // Room type filter
      const matchesRoomType = !roomType || roomType === "all" || 
        booking.room.toLowerCase().includes(roomType.toLowerCase());

      // Status filter
      const matchesStatus = !statusFilter || statusFilter === "all" ||
        booking.status.toLowerCase().replace(" ", "") === statusFilter.toLowerCase();

      // Channel/Source filter
      const matchesChannel = !channel || channel === "all" ||
        booking.source.toLowerCase() === channel.toLowerCase() ||
        (channel === "booking" && booking.source.toLowerCase() === "booking");

      // Date filter - matches check-in or check-out date
      const matchesDate = !dateFilter ||
        booking.checkIn.includes(dateFilter) ||
        booking.checkOut.includes(dateFilter);

      return matchesSearch && matchesRoomType && matchesStatus && matchesChannel && matchesDate;
    });
  }, [searchQuery, roomType, statusFilter, channel, dateFilter]);

  // Paginated bookings
  const paginatedBookings = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredBookings.slice(startIndex, endIndex);
  }, [filteredBookings, currentPage, itemsPerPage]);

  // Calculate total pages based on filtered results
  const totalPages = Math.ceil(filteredBookings.length / itemsPerPage) || 1;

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
              <SelectItem value="due">Due out</SelectItem>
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedBookings.length > 0 ? (
                paginatedBookings.map((booking, index) => (
                  <TableRow key={`${booking.id}-${index}`} className="h-[58px]">
                    <TableCell className="py-4 pl-6">
                      <Checkbox />
                    </TableCell>
                    <TableCell 
                      className="py-4 text-[#0e6656] cursor-pointer hover:underline"
                      onClick={() => navigate(`/booking/${booking.id}`)}
                    >
                      {booking.id}
                    </TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.name}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.room}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.roomNumber}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.checkIn}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.checkOut}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.amount}</TableCell>
                    <TableCell className="py-4 text-[#0e121b] text-sm">{booking.source}</TableCell>
                    <TableCell className="py-4">
                      <Badge 
                        variant="outline" 
                        className={`${getStatusVariant(booking.status)} text-xs`}
                      >
                        • {booking.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="py-8 text-center text-gray-500">
                    No bookings found matching your filters.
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