// @ts-nocheck
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "./ui/card";
import {
  Calendar,
  ClipboardList,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  X,
  Upload,
  Plus,
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./ui/popover";
import { useState } from "react";
import CreateTaskModal from "./CreateTaskModal";

interface Booking {
  name: string;
  dates: string;
  room: string;
  via: string;
  status: string;
  statusColor: string;
  startDate: Date;
  endDate: Date;
}

interface Task {
  title: string;
  description: string;
  date: Date;
  priority: "high" | "medium" | "low";
  status: "pending" | "completed";
}

interface ScheduleCardProps {
  bookings?: Booking[];
}

export default function ScheduleCard({
  bookings = [],
}: ScheduleCardProps) {
  const [selectedDate, setSelectedDate] = useState(27);
  const [selectedFullDate, setSelectedFullDate] = useState(
    new Date(2025, 0, 27),
  );
  const [activeTab, setActiveTab] = useState<
    "bookings" | "tasks"
  >("bookings");
  const [currentMonth, setCurrentMonth] = useState(
    new Date(2025, 0, 1),
  ); // January 2025
  const [weekOffset, setWeekOffset] = useState(0); // Track which week of days to show
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  
  // Filter states for bookings
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  
  // Filter states for tasks
  const [priorityFilters, setPriorityFilters] = useState<string[]>([]);
  const [taskStatusFilters, setTaskStatusFilters] = useState<string[]>([]);

  // Sample tasks data
  const allTasks: Task[] = [
    {
      title: "Clean Room 201",
      description: "Deep cleaning required",
      date: new Date(2025, 0, 27),
      priority: "high",
      status: "pending",
    },
    {
      title: "Maintenance - AC Unit",
      description: "Room 105 AC repair",
      date: new Date(2025, 0, 27),
      priority: "medium",
      status: "pending",
    },
    {
      title: "Restock Minibar",
      description: "Room 21 minibar",
      date: new Date(2025, 0, 28),
      priority: "low",
      status: "completed",
    },
    {
      title: "Inspect Fire Alarms",
      description: "3rd floor inspection",
      date: new Date(2025, 0, 25),
      priority: "high",
      status: "completed",
    },
    {
      title: "Change Linens",
      description: "All checked-out rooms",
      date: new Date(2025, 0, 26),
      priority: "medium",
      status: "pending",
    },
    {
      title: "Pool Maintenance",
      description: "Water quality check",
      date: new Date(2025, 1, 1),
      priority: "high",
      status: "pending",
    },
    {
      title: "Garden Landscaping",
      description: "Front entrance area",
      date: new Date(2025, 1, 2),
      priority: "low",
      status: "pending",
    },
  ];

  // Generate 5 consecutive dates starting from a base date
  const generateDates = () => {
    const startDate = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      24 + weekOffset,
    );
    const dates = [];
    const dayLabels = [
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ];

    for (let i = 0; i < 5; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      dates.push({
        day: date.getDate(),
        label: dayLabels[date.getDay()],
        fullDate: date,
      });
    }

    return dates;
  };

  const dates = generateDates();

  // Filter bookings that fall on the selected date
  const filteredBookings = bookings.filter((booking) => {
    const selectedDay = selectedFullDate.getDate();
    const selectedMonth = selectedFullDate.getMonth();
    const selectedYear = selectedFullDate.getFullYear();

    const bookingStartDay = booking.startDate.getDate();
    const bookingStartMonth = booking.startDate.getMonth();
    const bookingStartYear = booking.startDate.getFullYear();

    const bookingEndDay = booking.endDate.getDate();
    const bookingEndMonth = booking.endDate.getMonth();
    const bookingEndYear = booking.endDate.getFullYear();

    // Check if selected date is within the booking range
    const selectedDateObj = new Date(
      selectedYear,
      selectedMonth,
      selectedDay,
    );
    const startDateObj = new Date(
      bookingStartYear,
      bookingStartMonth,
      bookingStartDay,
    );
    const endDateObj = new Date(
      bookingEndYear,
      bookingEndMonth,
      bookingEndDay,
    );

    const isInDateRange = selectedDateObj >= startDateObj && selectedDateObj <= endDateObj;
    
    // Apply search filter
    const matchesSearch = searchQuery === "" || 
      booking.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.room.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.via.toLowerCase().includes(searchQuery.toLowerCase());
    
    // Apply status filter
    const matchesStatus = statusFilters.length === 0 || statusFilters.includes(booking.status);

    return isInDateRange && matchesSearch && matchesStatus;
  });

  // Filter tasks that match the selected date
  const filteredTasks = allTasks.filter((task) => {
    const isOnSelectedDate = task.date.getDate() === selectedFullDate.getDate() &&
      task.date.getMonth() === selectedFullDate.getMonth() &&
      task.date.getFullYear() === selectedFullDate.getFullYear();
    
    // Apply search filter
    const matchesSearch = searchQuery === "" ||
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    // Apply priority filter
    const matchesPriority = priorityFilters.length === 0 || priorityFilters.includes(task.priority);
    
    // Apply task status filter
    const matchesTaskStatus = taskStatusFilters.length === 0 || taskStatusFilters.includes(task.status);

    return isOnSelectedDate && matchesSearch && matchesPriority && matchesTaskStatus;
  });

  const handlePreviousMonth = () => {
    setCurrentMonth(
      new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() - 1,
        1,
      ),
    );
    setWeekOffset(0); // Reset week offset when changing months
  };

  const handleNextMonth = () => {
    setCurrentMonth(
      new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + 1,
        1,
      ),
    );
    setWeekOffset(0); // Reset week offset when changing months
  };

  const handlePreviousWeek = () => {
    setWeekOffset(weekOffset - 5);
  };

  const handleNextWeek = () => {
    setWeekOffset(weekOffset + 5);
  };

  const handleDateSelect = (day: number, fullDate: Date) => {
    setSelectedDate(day);
    setSelectedFullDate(fullDate);
  };

  const monthYearText = currentMonth.toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" },
  );

  // Toggle filter handlers
  const toggleStatusFilter = (status: string) => {
    setStatusFilters(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const togglePriorityFilter = (priority: string) => {
    setPriorityFilters(prev =>
      prev.includes(priority)
        ? prev.filter(p => p !== priority)
        : [...prev, priority]
    );
  };

  const toggleTaskStatusFilter = (status: string) => {
    setTaskStatusFilters(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const clearAllFilters = () => {
    setStatusFilters([]);
    setPriorityFilters([]);
    setTaskStatusFilters([]);
  };

  const bookingStatuses = ["Confirmed", "Reserved", "Checked in", "Checked-out", "Under Maintenance", "Cancelled"];
  const taskPriorities = ["high", "medium", "low"];
  const taskStatuses = ["pending", "completed"];

  const activeFiltersCount = statusFilters.length + priorityFilters.length + taskStatusFilters.length;

  return (
    <Card className="border-gray-200 h-full flex flex-col">
      <CardHeader className="pb-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-600" />
            <CardTitle className="text-base">
              Schedule
            </CardTitle>
          </div>
          <Button
            variant="outline"
            className="text-gray-600 px-3 h-8 text-xs border-gray-300 cursor-pointer hover:bg-gray-50"
          >
            See All
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 flex-1 flex flex-col">
        {/* Calendar Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-lg">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 cursor-pointer bg-white hover:bg-gray-200 text-[rgb(255,255,255)]"
            onClick={handlePreviousMonth}
          >
            <ChevronLeft className="w-4 h-4 text-gray-600" />
          </Button>
          <span className="text-sm text-gray-900">
            {monthYearText}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 cursor-pointer bg-white hover:bg-gray-200"
            onClick={handleNextMonth}
          >
            <ChevronRight className="w-4 h-4 text-gray-600" />
          </Button>
        </div>

        {/* Week Navigation */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer hover:bg-gray-100 flex-shrink-0"
            onClick={handlePreviousWeek}
          >
            <ChevronLeft className="w-3 h-3 text-gray-600" />
          </Button>

          {/* Date Cards */}
          <div className="flex-1 grid grid-cols-5 gap-1.5">
            {dates.map((date, index) => (
              <button
                key={`${date.day}-${index}`}
                className={`flex flex-col items-center justify-center p-2 rounded-lg cursor-pointer transition-colors ${
                  selectedDate === date.day
                    ? "bg-brand text-white"
                    : "bg-white border border-gray-200 text-gray-900 hover:bg-gray-50"
                }`}
                onClick={() =>
                  handleDateSelect(date.day, date.fullDate)
                }
              >
                <span
                  className={`text-xs mb-0.5 ${selectedDate === date.day ? "text-white" : "text-gray-500"}`}
                >
                  {date.label}
                </span>
                <span
                  className={`text-sm font-bold ${selectedDate === date.day ? "text-white" : "text-gray-900"}`}
                >
                  {date.day}
                </span>
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 cursor-pointer hover:bg-gray-100 flex-shrink-0"
            onClick={handleNextWeek}
          >
            <ChevronRight className="w-3 h-3 text-gray-600" />
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-9 h-10 border-gray-200 focus-visible:ring-brand"
          />
          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 cursor-pointer">
                <div className="relative">
                  <Filter className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                  {activeFiltersCount > 0 && (
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-brand rounded-full flex items-center justify-center">
                      <span className="text-[8px] text-white">{activeFiltersCount}</span>
                    </div>
                  )}
                </div>
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-64" align="end">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm">Filters</h4>
                  {activeFiltersCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearAllFilters}
                      className="h-auto p-0 text-xs text-brand hover:text-brand/80 cursor-pointer"
                    >
                      Clear all
                    </Button>
                  )}
                </div>

                {activeTab === "bookings" && (
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs text-gray-600 mb-2 block">Status</Label>
                      <div className="space-y-2">
                        {bookingStatuses.map((status) => (
                          <div key={status} className="flex items-center space-x-2">
                            <Checkbox
                              id={`status-${status}`}
                              checked={statusFilters.includes(status)}
                              onCheckedChange={() => toggleStatusFilter(status)}
                            />
                            <label
                              htmlFor={`status-${status}`}
                              className="text-xs cursor-pointer"
                            >
                              {status}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "tasks" && (
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs text-gray-600 mb-2 block">Priority</Label>
                      <div className="space-y-2">
                        {taskPriorities.map((priority) => (
                          <div key={priority} className="flex items-center space-x-2">
                            <Checkbox
                              id={`priority-${priority}`}
                              checked={priorityFilters.includes(priority)}
                              onCheckedChange={() => togglePriorityFilter(priority)}
                            />
                            <label
                              htmlFor={`priority-${priority}`}
                              className="text-xs cursor-pointer capitalize"
                            >
                              {priority}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs text-gray-600 mb-2 block">Status</Label>
                      <div className="space-y-2">
                        {taskStatuses.map((status) => (
                          <div key={status} className="flex items-center space-x-2">
                            <Checkbox
                              id={`task-status-${status}`}
                              checked={taskStatusFilters.includes(status)}
                              onCheckedChange={() => toggleTaskStatusFilter(status)}
                            />
                            <label
                              htmlFor={`task-status-${status}`}
                              className="text-xs cursor-pointer capitalize"
                            >
                              {status}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          <button
            className={`flex items-center gap-2 px-4 py-2 border-b-2 text-sm cursor-pointer transition-colors ${
              activeTab === "bookings"
                ? "border-brand text-brand"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("bookings")}
          >
            <Calendar className="w-4 h-4" />
            Bookings
          </button>
          <button
            className={`flex items-center gap-2 px-4 py-2 border-b-2 text-sm cursor-pointer transition-colors ${
              activeTab === "tasks"
                ? "border-brand text-brand"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("tasks")}
          >
            <ClipboardList className="w-4 h-4" />
            Tasks
          </button>
        </div>

        {/* Add Task Button - Show when on Tasks tab */}
        {activeTab === "tasks" && (
          <div className="w-full">
            <Button
              onClick={() => {
                console.log("Add Task button clicked");
                setIsCreateTaskModalOpen(true);
              }}
              className="bg-[#0E6656] hover:bg-[#0E6656]/90 text-white cursor-pointer w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Task
            </Button>
          </div>
        )}

        {/* Bookings List */}
        <div className="space-y-3 overflow-y-auto" style={{ maxHeight: 'calc(5 * 140px)' }}>
          {activeTab === "bookings" &&
            filteredBookings.length > 0 &&
            filteredBookings.map((booking, index) => (
              <div
                key={index}
                className={`border border-gray-200 rounded-lg p-3 space-y-2 hover:border-gray-300 transition-colors ${
                  booking.status === "Confirmed"
                    ? "bg-brand/10"
                    : booking.status === "Reserved"
                      ? "bg-yellow-50"
                      : booking.status === "Checked in"
                        ? "bg-blue-50"
                        : booking.status === "Checked-out"
                          ? "bg-gray-100"
                          : booking.status ===
                              "Under Maintenance"
                            ? "bg-orange-50"
                            : booking.status === "Cancelled"
                              ? "bg-red-50"
                              : "bg-gray-50"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm">
                        {booking.name}
                      </span>
                      <ChevronDown className="w-4 h-4 text-gray-400 cursor-pointer hover:text-gray-600" />
                    </div>
                    <div className="text-xs text-gray-500">
                      {booking.dates}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded bg-gray-100 flex-shrink-0"></div>
                  <div className="flex-1 text-xs text-gray-600">
                    {booking.room}
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">
                    Via: {booking.via}
                  </span>
                  <Badge
                    className={`${
                      booking.status === "Confirmed"
                        ? "bg-brand/80 text-white hover:bg-brand/80"
                        : booking.status === "Reserved"
                          ? "bg-yellow-600 text-white hover:bg-yellow-600"
                          : booking.status === "Checked in"
                            ? "bg-blue-600 text-white hover:bg-blue-600"
                            : booking.status === "Checked-out"
                              ? "bg-gray-600 text-white hover:bg-gray-600"
                              : booking.status ===
                                  "Under Maintenance"
                                ? "bg-orange-600 text-white hover:bg-orange-600"
                                : booking.status === "Cancelled"
                                  ? "bg-red-600 text-white hover:bg-red-600"
                                  : booking.statusColor
                    }`}
                  >
                    {booking.status}
                  </Badge>
                </div>
              </div>
            ))}
          {activeTab === "bookings" &&
            filteredBookings.length === 0 && (
              <div className="text-center py-8 text-gray-500 text-sm">
                No bookings scheduled for this day
              </div>
            )}
          {activeTab === "tasks" &&
            filteredTasks.length > 0 &&
            filteredTasks.map((task, index) => (
              <div
                key={index}
                className={`border border-gray-200 rounded-lg p-3 space-y-2 hover:border-gray-300 transition-colors ${
                  task.priority === "high"
                    ? "bg-red-50"
                    : task.priority === "medium"
                      ? "bg-yellow-50"
                      : "bg-blue-50"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm">
                        {task.title}
                      </span>
                      <ChevronDown className="w-4 h-4 text-gray-400 cursor-pointer hover:text-gray-600" />
                    </div>
                    <div className="text-xs text-gray-500">
                      {task.description}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <Badge
                    className={`${
                      task.priority === "high"
                        ? "bg-red-600 text-white hover:bg-red-600"
                        : task.priority === "medium"
                          ? "bg-yellow-600 text-white hover:bg-yellow-600"
                          : "bg-blue-600 text-white hover:bg-blue-600"
                    }`}
                  >
                    {task.priority.toUpperCase()}
                  </Badge>
                  <Badge
                    className={`${
                      task.status === "completed"
                        ? "bg-green-600 text-white hover:bg-green-600"
                        : "bg-gray-600 text-white hover:bg-gray-600"
                    }`}
                  >
                    {task.status === "completed"
                      ? "Completed"
                      : "Pending"}
                  </Badge>
                </div>
              </div>
            ))}
          {activeTab === "tasks" &&
            filteredTasks.length === 0 && (
              <div className="text-center py-8 text-gray-500 text-sm">
                No tasks scheduled for this day
              </div>
            )}
        </div>
      </CardContent>

      {/* Create Task Modal */}
      <CreateTaskModal 
        isOpen={isCreateTaskModalOpen}
        onClose={() => setIsCreateTaskModalOpen(false)}
      />
    </Card>
  );
}