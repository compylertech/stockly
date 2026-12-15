// @ts-nocheck
import { MonthPicker, RoomTimeline } from "@stockly/ui";
import { toneSurface } from "../lib/status-tone";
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
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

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
      startDate: new Date(today.getFullYear(), today.getMonth(), 1),
      endDate: new Date(today.getFullYear(), today.getMonth(), 5),
      status: "reserved",
      roomId: "D001",
    },
    {
      id: "2",
      guestName: "Marvie",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 9),
      endDate: new Date(today.getFullYear(), today.getMonth(), 11),
      status: "confirmed",
      roomId: "D001",
    },
    {
      id: "3",
      guestName: "Maria Stevens",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 8),
      endDate: new Date(today.getFullYear(), today.getMonth(), 10),
      status: "checked-out",
      roomId: "D001",
    },
    {
      id: "4",
      guestName: "Bob Simons",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 2),
      endDate: new Date(today.getFullYear(), today.getMonth(), 4),
      status: "reserved",
      roomId: "D002",
    },
    {
      id: "5",
      guestName: "John Smith",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 11),
      endDate: new Date(today.getFullYear(), today.getMonth(), 13),
      status: "checked-out",
      roomId: "D002",
    },
    {
      id: "6",
      guestName: "Samantha Evans",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 1),
      endDate: new Date(today.getFullYear(), today.getMonth(), 3),
      status: "reserved",
      roomId: "D003",
    },
    {
      id: "7",
      guestName: "Samantha Evans",
      adults: 2,
      children: 4,
      startDate: new Date(today.getFullYear(), today.getMonth(), 7),
      endDate: new Date(today.getFullYear(), today.getMonth(), 11),
      status: "reserved",
      roomId: "D003",
    },
    {
      id: "8",
      guestName: "Maria Stevens",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 12),
      endDate: new Date(today.getFullYear(), today.getMonth(), 14),
      status: "checked-out",
      roomId: "D003",
    },
    {
      id: "9",
      guestName: "Samantha Evans",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 1),
      endDate: new Date(today.getFullYear(), today.getMonth(), 3),
      status: "reserved",
      roomId: "S101",
    },
    {
      id: "10",
      guestName: "Sam Thomas",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 7),
      endDate: new Date(today.getFullYear(), today.getMonth(), 12),
      status: "confirmed",
      roomId: "S101",
    },
    {
      id: "11",
      guestName: "Peter Jones",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 12),
      endDate: new Date(today.getFullYear(), today.getMonth(), 14),
      status: "checked-out",
      roomId: "S101",
    },
    {
      id: "12",
      guestName: "Peter Jones",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 2),
      endDate: new Date(today.getFullYear(), today.getMonth(), 4),
      status: "reserved",
      roomId: "S102",
    },
    {
      id: "13",
      guestName: "Mary Richards",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 10),
      endDate: new Date(today.getFullYear(), today.getMonth(), 12),
      status: "checked-out",
      roomId: "S102",
    },
    {
      id: "14",
      guestName: "David Kemp",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 1),
      endDate: new Date(today.getFullYear(), today.getMonth(), 3),
      status: "reserved",
      roomId: "S103",
    },
    {
      id: "15",
      guestName: "Marvie",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 7),
      endDate: new Date(today.getFullYear(), today.getMonth(), 11),
      status: "confirmed",
      roomId: "S103",
    },
    {
      id: "16",
      guestName: "Joan Smith",
      adults: 2,
      children: 2,
      startDate: new Date(today.getFullYear(), today.getMonth(), 12),
      endDate: new Date(today.getFullYear(), today.getMonth(), 14),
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
        return toneSurface("success");
      case "checked-in":
        return toneSurface("info");
      case "checked-out":
        return toneSurface("neutral");
      case "reserved":
        return toneSurface("warning");
      default:
        return toneSurface("neutral");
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
      <div>
        <MonthPicker
          year={selectedYear}
          month={selectedMonth}
          onYear={(step) => setSelectedYear(selectedYear + step)}
          onMonth={(m, y) => (setSelectedMonth(m), setSelectedYear(y))}
          yearClassName="border-brand bg-teal-700 text-white hover:bg-teal-800"
          monthClassName="border-green-200 bg-green-50 text-brand"
          arrowClassName="text-brand"
        />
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

      <RoomTimeline
        year={selectedYear}
        month={selectedMonth}
        categories={roomCategories}
        expanded={expandedCategories}
        onToggle={toggleCategory}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        selectedDayClassName="bg-teal-800 text-white"
        hoverDayClassName="hover:bg-teal-700 hover:text-white"
        stays={bookings.map((booking) => ({
          id: booking.id,
          roomId: booking.roomId,
          start: booking.startDate,
          end: booking.endDate,
          className: getStatusColor(booking.status),
          children: (
            <>
              <div className="text-gray-900 mb-1">{booking.guestName}</div>
              <div className="flex items-center gap-3 text-gray-600">
                <div className="flex items-center gap-1"><Users className="w-3 h-3" /><span>{booking.adults}</span></div>
                <div className="flex items-center gap-1"><Baby className="w-3 h-3" /><span>{booking.children}</span></div>
              </div>
            </>
          ),
        }))}
      />
    </div>
  );
}
