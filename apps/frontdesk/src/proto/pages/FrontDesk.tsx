// @ts-nocheck
import { useState, Fragment } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Users,
  Baby,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface Booking {
  id: string;
  guestName: string;
  adults: number;
  children: number;
  startDate: Date;
  endDate: Date;
  status: "confirmed" | "checked-in" | "checked-out" | "reserved";
  roomId: string;
}

interface Room {
  id: string;
  name: string;
  category: string;
}

export default function FrontDesk() {
  // Initialize with today's date
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<string[]>([
    "Delux Suites",
    "Standard room",
  ]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(today);

  const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  // Define room categories and rooms
  const roomCategories = [
    {
      name: "Delux Suites",
      rooms: [
        { id: "D001", name: "Room 001" },
        { id: "D002", name: "Room 002" },
        { id: "D003", name: "Room 003" },
      ],
    },
    {
      name: "Standard room",
      rooms: [
        { id: "S101", name: "Room 101" },
        { id: "S102", name: "Room 102" },
        { id: "S103", name: "Room 103" },
      ],
    },
    {
      name: "Presidential suite",
      rooms: [],
    },
  ];

  // Sample bookings data
  const bookings: Booking[] = [
    {
      id: "1",
      guestName: "James Ruskin",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 1),
      endDate: new Date(2025, 0, 5),
      status: "reserved",
      roomId: "D001",
    },
    {
      id: "2",
      guestName: "Marvie",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 9),
      endDate: new Date(2025, 0, 11),
      status: "confirmed",
      roomId: "D001",
    },
    {
      id: "3",
      guestName: "Maria Stevens",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 8),
      endDate: new Date(2025, 0, 10),
      status: "checked-out",
      roomId: "D001",
    },
    {
      id: "4",
      guestName: "Bob Simons",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 2),
      endDate: new Date(2025, 0, 4),
      status: "reserved",
      roomId: "D002",
    },
    {
      id: "5",
      guestName: "John Smith",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 11),
      endDate: new Date(2025, 0, 13),
      status: "checked-out",
      roomId: "D002",
    },
    {
      id: "6",
      guestName: "Samantha Evans",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 1),
      endDate: new Date(2025, 0, 3),
      status: "reserved",
      roomId: "D003",
    },
    {
      id: "7",
      guestName: "Samantha Evans",
      adults: 2,
      children: 4,
      startDate: new Date(2025, 0, 7),
      endDate: new Date(2025, 0, 11),
      status: "reserved",
      roomId: "D003",
    },
    {
      id: "8",
      guestName: "Maria Stevens",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 12),
      endDate: new Date(2025, 0, 14),
      status: "checked-out",
      roomId: "D003",
    },
    {
      id: "9",
      guestName: "Samantha Evans",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 1),
      endDate: new Date(2025, 0, 3),
      status: "reserved",
      roomId: "S101",
    },
    {
      id: "10",
      guestName: "Sam Thomas",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 7),
      endDate: new Date(2025, 0, 12),
      status: "confirmed",
      roomId: "S101",
    },
    {
      id: "11",
      guestName: "Peter Jones",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 12),
      endDate: new Date(2025, 0, 14),
      status: "checked-out",
      roomId: "S101",
    },
    {
      id: "12",
      guestName: "Peter Jones",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 2),
      endDate: new Date(2025, 0, 4),
      status: "reserved",
      roomId: "S102",
    },
    {
      id: "13",
      guestName: "Mary Richards",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 10),
      endDate: new Date(2025, 0, 12),
      status: "checked-out",
      roomId: "S102",
    },
    {
      id: "14",
      guestName: "David Kemp",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 1),
      endDate: new Date(2025, 0, 3),
      status: "reserved",
      roomId: "S103",
    },
    {
      id: "15",
      guestName: "Marvie",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 7),
      endDate: new Date(2025, 0, 11),
      status: "confirmed",
      roomId: "S103",
    },
    {
      id: "16",
      guestName: "Joan Smith",
      adults: 2,
      children: 2,
      startDate: new Date(2025, 0, 12),
      endDate: new Date(2025, 0, 14),
      status: "checked-out",
      roomId: "S103",
    },
  ];

  // Generate dates for the current month
  const getDaysInMonth = (year: number, month: number) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const days = [];

    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month, i);
      days.push({
        day: i,
        dayOfWeek: date.toLocaleDateString("en-US", { weekday: "short" }),
        date: date,
      });
    }

    return days;
  };

  const days = getDaysInMonth(selectedYear, selectedMonth);

  // Get bookings for a specific room and date
  const getBookingForRoomAndDate = (roomId: string, date: Date) => {
    return bookings.find((booking) => {
      if (booking.roomId !== roomId) return false;

      const bookingStart = new Date(booking.startDate);
      bookingStart.setHours(0, 0, 0, 0);
      const bookingEnd = new Date(booking.endDate);
      bookingEnd.setHours(0, 0, 0, 0);
      const checkDate = new Date(date);
      checkDate.setHours(0, 0, 0, 0);

      const isInRange = checkDate >= bookingStart && checkDate < bookingEnd;
      
      // If a date is selected, only show bookings that include that date
      if (selectedDate) {
        const selectedDateNormalized = new Date(selectedDate);
        selectedDateNormalized.setHours(0, 0, 0, 0);
        const bookingIncludesSelectedDate = 
          selectedDateNormalized >= bookingStart && selectedDateNormalized < bookingEnd;
        return isInRange && bookingIncludesSelectedDate;
      }

      return isInRange;
    });
  };

  // Handle date header click
  const handleDateClick = (date: Date) => {
    // If clicking the same date, deselect it (show all)
    if (selectedDate && 
        selectedDate.getDate() === date.getDate() &&
        selectedDate.getMonth() === date.getMonth() &&
        selectedDate.getFullYear() === date.getFullYear()) {
      setSelectedDate(null);
    } else {
      setSelectedDate(date);
    }
  };

  // Check if a date is selected
  const isDateSelected = (date: Date) => {
    if (!selectedDate) return false;
    return (
      selectedDate.getDate() === date.getDate() &&
      selectedDate.getMonth() === date.getMonth() &&
      selectedDate.getFullYear() === date.getFullYear()
    );
  };

  // Check if a date is the start of a booking
  const isBookingStart = (booking: Booking | undefined, date: Date) => {
    if (!booking) return false;
    const bookingStart = new Date(booking.startDate);
    const checkDate = new Date(date);
    return (
      bookingStart.getDate() === checkDate.getDate() &&
      bookingStart.getMonth() === checkDate.getMonth() &&
      bookingStart.getFullYear() === checkDate.getFullYear()
    );
  };

  // Calculate the span width for a booking
  const getBookingSpan = (booking: Booking, startDate: Date) => {
    const start = new Date(booking.startDate);
    const end = new Date(booking.endDate);
    const monthStart = new Date(selectedYear, selectedMonth, 1);
    const monthEnd = new Date(selectedYear, selectedMonth + 1, 0);

    const actualStart = start < monthStart ? monthStart : start;
    const actualEnd = end > monthEnd ? monthEnd : end;

    const diffTime = actualEnd.getTime() - actualStart.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return Math.max(1, diffDays);
  };

  const toggleCategory = (categoryName: string) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryName)
        ? prev.filter((c) => c !== categoryName)
        : [...prev, categoryName]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed":
        return "bg-green-100 border-green-200";
      case "checked-in":
        return "bg-green-100 border-green-200";
      case "checked-out":
        return "bg-orange-100 border-orange-200";
      case "reserved":
        return "bg-white border-gray-900";
      default:
        return "bg-white border-gray-200";
    }
  };

  const handlePreviousMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Month Selector */}
      <div>
        {/* Year Row */}
        <div className="flex items-stretch">
          <Button
            variant="ghost"
            size="icon"
            className="w-8 self-stretch cursor-pointer bg-teal-700 text-white hover:bg-teal-800 hover:text-white border border-brand rounded-none rounded-tl-lg py-[18px] p-[20px]"
            onClick={() => setSelectedYear(selectedYear - 1)}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="flex-1 text-center py-2 bg-teal-700 border-t border-b border-brand">
            <span className="text-white">{selectedYear}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="w-8 self-stretch cursor-pointer bg-teal-700 text-white hover:bg-teal-800 hover:text-white border border-brand rounded-none rounded-tr-lg py-2 p-[20px]"
            onClick={() => setSelectedYear(selectedYear + 1)}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Month Row */}
        <div className="flex items-stretch">
          <Button
            variant="ghost"
            size="icon"
            className="w-8 self-stretch cursor-pointer bg-white text-brand hover:bg-white hover:text-brand border-l border-t border-b border-gray-200 rounded-none rounded-bl-lg py-2 px-[20px] py-[18px]"
            onClick={handlePreviousMonth}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="flex-1 overflow-x-auto">
            <div className="flex w-full">
              {months.map((month, index) => (
                <button
                  key={month}
                  onClick={() => setSelectedMonth(index)}
                  className={`flex-1 px-2 py-2 text-sm text-center whitespace-nowrap cursor-pointer transition-colors border-y border-r first:border-l ${
                    selectedMonth === index
                      ? "bg-green-50 text-brand border-green-200"
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {month}
                </button>
              ))}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="w-8 self-stretch cursor-pointer bg-white text-brand hover:bg-white hover:text-brand border-r border-t border-b border-gray-200 rounded-none rounded-br-lg py-2 px-[20px] py-[18px]"
            onClick={handleNextMonth}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 border-gray-200"
          />
        </div>
        <Select>
          <SelectTrigger className="w-full sm:w-[180px] border-gray-200 sm:ml-auto">
            <SelectValue placeholder="Room Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Room Types</SelectItem>
            <SelectItem value="delux">Delux Suites</SelectItem>
            <SelectItem value="standard">Standard Room</SelectItem>
            <SelectItem value="presidential">Presidential Suite</SelectItem>
          </SelectContent>
        </Select>
        <Select>
          <SelectTrigger className="w-full sm:w-[180px] border-gray-200">
            <SelectValue placeholder="Booking Channels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            <SelectItem value="direct">Direct</SelectItem>
            <SelectItem value="booking">Booking.com</SelectItem>
            <SelectItem value="airbnb">Airbnb</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Calendar Grid */}
      <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full align-middle">
            <div>
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="sticky left-0 z-20 bg-gray-50 px-4 py-3 text-left text-sm text-gray-600 w-48 relative after:absolute after:right-0 after:top-0 after:bottom-0 after:w-[2px] after:bg-gray-300 after:content-['']">
                      <div className="flex items-center gap-2">
                        <span>Rooms</span>
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </th>
                    {days.map((day, index) => (
                      <th
                        key={index}
                        onClick={() => handleDateClick(day.date)}
                        className={`border-r border-gray-200 px-4 py-3 text-center text-xs min-w-[100px] cursor-pointer hover:bg-teal-700 hover:text-white transition-colors ${
                          isDateSelected(day.date)
                            ? "bg-teal-800 text-white"
                            : "bg-gray-50 text-gray-600"
                        }`}
                      >
                        <div className="flex flex-col">
                          <span>{day.dayOfWeek}</span>
                          <span>{String(day.day).padStart(2, "0")}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {roomCategories.map((category) => (
                    <Fragment key={category.name}>
                      {/* Category Header Row */}
                      <tr className="bg-white border-t border-gray-200">
                        <td
                          className="sticky left-0 z-10 bg-white px-4 py-2 cursor-pointer hover:bg-gray-50"
                          onClick={() => toggleCategory(category.name)}
                        >
                          <div className="flex items-center gap-2 text-sm text-gray-900">
                            {expandedCategories.includes(category.name) ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                            {category.name}
                          </div>
                        </td>
                        <td
                          colSpan={days.length}
                          className="bg-white cursor-pointer hover:bg-gray-50"
                          onClick={() => toggleCategory(category.name)}
                        />
                      </tr>

                      {/* Room Rows */}
                      {expandedCategories.includes(category.name) &&
                        category.rooms.map((room) => (
                          <tr key={room.id} className="border-t border-gray-100">
                            <td className="sticky left-0 z-10 bg-white px-4 py-4 relative after:absolute after:right-0 after:top-0 after:bottom-0 after:w-[2px] after:bg-gray-300 after:content-['']">
                              <div className="text-sm text-gray-900">{category.name}</div>
                              <div className="text-xs text-gray-500">{room.name}</div>
                            </td>
                            {days.map((day, dayIndex) => {
                              const booking = getBookingForRoomAndDate(room.id, day.date);
                              const isStart = isBookingStart(booking, day.date);

                              return (
                                <td
                                  key={dayIndex}
                                  className="border-r border-gray-100 px-2 py-2 relative"
                                >
                                  {isStart && booking ? (
                                    <div
                                      className={`${getStatusColor(booking.status)} border rounded-lg p-2 text-xs absolute left-2 right-2 top-2 z-[5]`}
                                      style={{
                                        width: `calc(${getBookingSpan(booking, day.date)} * 100px + ${(getBookingSpan(booking, day.date) - 1) * 16}px)`,
                                      }}
                                    >
                                      <div className="text-gray-900 mb-1">
                                        {booking.guestName}
                                      </div>
                                      <div className="flex items-center gap-3 text-gray-600">
                                        <div className="flex items-center gap-1">
                                          <Users className="w-3 h-3" />
                                          <span>{booking.adults}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                          <Baby className="w-3 h-3" />
                                          <span>{booking.children}</span>
                                        </div>
                                      </div>
                                    </div>
                                  ) : !booking ? (
                                    <button className="w-full h-full min-h-[60px] flex items-center justify-center text-gray-300 hover:text-gray-400 hover:bg-gray-50 rounded cursor-pointer transition-colors">
                                      <Plus className="w-4 h-4" />
                                    </button>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
