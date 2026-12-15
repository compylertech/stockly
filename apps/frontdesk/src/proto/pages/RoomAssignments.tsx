// @ts-nocheck
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';

const YEARS = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Mock data for room assignments (represented as gray blocks in the calendar)
const mockAssignments = [
  { day: 1, row: 0 },
  { day: 1, row: 1 },
  { day: 3, row: 0 },
  { day: 3, row: 1 },
  { day: 3, row: 2 },
  { day: 4, row: 0 },
  { day: 5, row: 1 },
  { day: 5, row: 2 },
  { day: 7, row: 0 },
  { day: 7, row: 1 },
  { day: 8, row: 2 },
];

export default function RoomAssignments() {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [searchTerm, setSearchTerm] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('');

  // Calculate the number of days in the selected month
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(selectedYear, selectedMonth, 1).getDay();

  // Generate calendar days
  const calendarDays = [];
  for (let i = 1; i <= daysInMonth; i++) {
    const date = new Date(selectedYear, selectedMonth, i);
    const dayOfWeek = date.getDay();
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayOfWeek];
    calendarDays.push({ day: i, dayName, dayOfWeek });
  }

  const handlePreviousYear = () => {
    const currentIndex = YEARS.indexOf(selectedYear);
    if (currentIndex > 0) {
      setSelectedYear(YEARS[currentIndex - 1]);
    }
  };

  const handleNextYear = () => {
    const currentIndex = YEARS.indexOf(selectedYear);
    if (currentIndex < YEARS.length - 1) {
      setSelectedYear(YEARS[currentIndex + 1]);
    }
  };

  const handlePreviousMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      if (YEARS.indexOf(selectedYear) > 0) {
        setSelectedYear(YEARS[YEARS.indexOf(selectedYear) - 1]);
      }
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      if (YEARS.indexOf(selectedYear) < YEARS.length - 1) {
        setSelectedYear(YEARS[YEARS.indexOf(selectedYear) + 1]);
      }
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Page Header - Fixed */}
      <div className="bg-white border-b px-6 flex-shrink-0 min-h-[72px] sm:h-[72px] flex items-center">
        <div>
          <h2 className="text-[#0e121b] mb-1">Room Assignments</h2>
          <p className="text-[#525866] text-sm">Assign rooms to guests, manage preferences, and optimize booking efficiency.</p>
        </div>
      </div>

      {/* Main Content - Scrollable */}
      <div className="flex-1 overflow-auto p-6 space-y-6">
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
                {MONTHS.map((month, index) => (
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
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 border-gray-200"
            />
          </div>
          <Select value={roomTypeFilter} onValueChange={setRoomTypeFilter}>
            <SelectTrigger className="w-full sm:w-[180px] border-gray-200 sm:ml-auto">
              <SelectValue placeholder="Room Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Room Types</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="deluxe">Deluxe</SelectItem>
              <SelectItem value="suite">Suite</SelectItem>
              <SelectItem value="presidential">Presidential</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Calendar Grid */}
        <div className="border border-gray-200 rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <div className="inline-block min-w-full align-middle">
              {/* Calendar Header - Days of Week */}
              <div className="flex border-b border-gray-200">
                {calendarDays.map((day, index) => {
                  const currentDate = new Date(selectedYear, selectedMonth, day.day);
                  const isCurrentDay = 
                    currentDate.toDateString() === new Date().toDateString();
                  
                  return (
                    <div
                      key={index}
                      className={`flex flex-col items-center justify-center p-3 border-r border-gray-200 last:border-r-0 min-w-[100px] ${
                        isCurrentDay ? 'bg-teal-800 text-white' : 'bg-gray-50 text-gray-600'
                      }`}
                    >
                      <span className="text-sm mb-1">{day.dayName}</span>
                      <span className="text-sm">{String(day.day).padStart(2, '0')}</span>
                    </div>
                  );
                })}
              </div>

              {/* Calendar Body - Room Rows */}
              <div className="divide-y divide-gray-100">
                {[0, 1, 2, 3].map((rowIndex) => (
                  <div key={rowIndex} className="flex">
                    {calendarDays.map((day, colIndex) => {
                      const hasAssignment = mockAssignments.some(
                        (a) => a.day === day.day && a.row === rowIndex
                      );
                      
                      return (
                        <div
                          key={`${rowIndex}-${colIndex}`}
                          className="h-20 border-r border-gray-100 last:border-r-0 p-2 hover:bg-gray-50 cursor-pointer transition-colors min-w-[100px]"
                        >
                          {hasAssignment && (
                            <div 
                              className={`w-full h-full rounded ${
                                day.day === 4 && rowIndex === 1 
                                  ? 'bg-[rgba(14,102,86,0.1)]' 
                                  : 'bg-gray-200'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}