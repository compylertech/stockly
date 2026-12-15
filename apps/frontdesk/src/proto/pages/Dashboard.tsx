// @ts-nocheck
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Calendar,
  ClipboardList,
  TrendingDown,
  Star,
  ChevronDown,
  Globe,
  Users,
  Monitor,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import Cards from "../components/Cards";
import {
  Avatar,
  AvatarFallback,
} from "../components/ui/avatar";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import ScheduleCard from "../components/ScheduleCard";

export default function Dashboard() {
  // Room Availability Chart Data
  const roomAvailabilityData = [
    {
      id: "room-available",
      name: "Total rooms available",
      value: 20,
      color: "#FF9F40",
    },
    { id: "room-booked", name: "Booked", value: 20, color: "#C939D6" },
    { id: "room-maintenance", name: "Under maintenance", value: 20, color: "#4ADE80" },
  ];

  // Bookings Chart Data
  const bookingsData = [
    { id: "booking-new", name: "New", value: 20, color: "#2196F3" },
    { id: "booking-confirmed", name: "Confirmed", value: 20, color: "#4FC3F7" },
    { id: "booking-checkin", name: "Check In", value: 20, color: "#FF9F40" },
    { id: "booking-checkout", name: "Check Out", value: 20, color: "#4ADE80" },
  ];

  // Housekeeping Progress Chart Data
  const housekeepingData = [
    { id: "housekeeping-cleaned", name: "Cleaned", value: 85, color: "#4ADE80" },
    { id: "housekeeping-pending", name: "Pending", value: 15, color: "#7C3AED" },
  ];

  // Revenue Chart Data
  const revenueData = [
    { id: "rev-jan", month: "Jan", value: 55 },
    { id: "rev-feb", month: "Feb", value: 63 },
    { id: "rev-mar", month: "Mar", value: 78 },
    { id: "rev-apr", month: "Apr", value: 82 },
    { id: "rev-may", month: "May", value: 70 },
    { id: "rev-jun", month: "Jun", value: 38 },
    { id: "rev-jul", month: "Jul", value: 42 },
    { id: "rev-aug", month: "Aug", value: 40 },
    { id: "rev-sep", month: "Sep", value: 40 },
    { id: "rev-oct", month: "Oct", value: 42 },
    { id: "rev-nov", month: "Nov", value: 38 },
    { id: "rev-dec", month: "Dec", value: 40 },
  ];

  // Booking Channels Data
  const bookingChannelsData = [
    {
      id: "channel-ota",
      name: "OTA (External links)",
      value: 10,
      color: "#4169E1",
      icon: (
        <Globe
          className="w-6 h-6"
          style={{ color: "#4169E1" }}
        />
      ),
    },
    {
      id: "channel-walkin",
      name: "Walk-ins",
      value: 5,
      color: "#60D5EC",
      icon: (
        <Users
          className="w-6 h-6"
          style={{ color: "#60D5EC" }}
        />
      ),
    },
    {
      id: "channel-website",
      name: "Website",
      value: 15,
      color: "#4ADE80",
      icon: (
        <Monitor
          className="w-6 h-6"
          style={{ color: "#4ADE80" }}
        />
      ),
    },
  ];

  // Guest Reviews Data
  const guestReviews = [
    {
      name: "James Brown",
      initial: "J",
      review: "Had a great stay at the hotel",
      avatar: "#FFB800",
    },
    {
      name: "Lena Miller",
      initial: "L",
      review: "Nice reception and hosting 👍",
      avatar: "#60D5EC",
    },
    {
      name: "Juma Omone",
      initial: "J",
      review: "Sky is the limit, well deserved ✨",
      avatar: "#FF9F40",
    },
  ];

  // Bookings List Data
  const bookingsList = [
    {
      name: "Daniel Ovaidoo",
      dates: "27.01.25 - 30.01.25 (3 NIGHTS)",
      room: "President suite ( Room 21)",
      via: "Website",
      status: "Confirmed",
      statusColor: "bg-gray-200 text-gray-700",
      startDate: new Date(2025, 0, 27),
      endDate: new Date(2025, 0, 30),
    },
    {
      name: "Franciene Vandyne",
      dates: "27.01.25 - 30.01.25 (3 NIGHTS)",
      room: "Delux suite ( Room 001)",
      via: "Walk-in",
      status: "Reserved",
      statusColor: "bg-orange-100 text-orange-600",
      startDate: new Date(2025, 0, 27),
      endDate: new Date(2025, 0, 30),
    },
    {
      name: "Jenny Wilson",
      dates: "27.01.25 - 30.01.25 (3 NIGHTS)",
      room: "Standard room ( Room 201)",
      via: "Booking.com",
      status: "Checked in",
      statusColor: "bg-green-100 text-green-600",
      startDate: new Date(2025, 0, 27),
      endDate: new Date(2025, 0, 30),
    },
    {
      name: "Robert Fox",
      dates: "24.01.25 - 27.01.25 (3 NIGHTS)",
      room: "Executive suite ( Room 105)",
      via: "Website",
      status: "Checked-out",
      statusColor: "bg-gray-600 text-white",
      startDate: new Date(2025, 0, 24),
      endDate: new Date(2025, 0, 27),
    },
    {
      name: "Savannah Nguyen",
      dates: "28.01.25 - 31.01.25 (3 NIGHTS)",
      room: "Luxury suite ( Room 302)",
      via: "Booking.com",
      status: "Under Maintenance",
      statusColor: "bg-orange-600 text-white",
      startDate: new Date(2025, 0, 28),
      endDate: new Date(2025, 0, 31),
    },
    {
      name: "Kristin Watson",
      dates: "27.01.25 - 29.01.25 (2 NIGHTS)",
      room: "Standard room ( Room 115)",
      via: "Walk-in",
      status: "Cancelled",
      statusColor: "bg-red-600 text-white",
      startDate: new Date(2025, 0, 27),
      endDate: new Date(2025, 0, 29),
    },
    {
      name: "Michael Brown",
      dates: "25.01.25 - 28.01.25 (3 NIGHTS)",
      room: "Deluxe suite ( Room 210)",
      via: "Booking.com",
      status: "Confirmed",
      statusColor: "bg-gray-200 text-gray-700",
      startDate: new Date(2025, 0, 25),
      endDate: new Date(2025, 0, 28),
    },
    {
      name: "Sarah Johnson",
      dates: "26.01.25 - 29.01.25 (3 NIGHTS)",
      room: "Standard room ( Room 305)",
      via: "Website",
      status: "Reserved",
      statusColor: "bg-orange-100 text-orange-600",
      startDate: new Date(2025, 0, 26),
      endDate: new Date(2025, 0, 29),
    },
    {
      name: "David Lee",
      dates: "01.02.25 - 04.02.25 (3 NIGHTS)",
      room: "Executive suite ( Room 108)",
      via: "Walk-in",
      status: "Confirmed",
      statusColor: "bg-gray-200 text-gray-700",
      startDate: new Date(2025, 1, 1),
      endDate: new Date(2025, 1, 4),
    },
    {
      name: "Emily Chen",
      dates: "02.02.25 - 05.02.25 (3 NIGHTS)",
      room: "President suite ( Room 22)",
      via: "Booking.com",
      status: "Checked in",
      statusColor: "bg-green-100 text-green-600",
      startDate: new Date(2025, 1, 2),
      endDate: new Date(2025, 1, 5),
    },
  ];

  const renderCustomLabel = (value: number) => {
    return (
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="middle"
        className="text-4xl font-semibold fill-gray-900"
      >
        80
      </text>
    );
  };

  return (
    <div className="p-6 space-y-6">
      {/* Stats Cards */}
      <Cards />

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Room Availability Chart */}
        <Card className="border-gray-200">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-600" />
              <CardTitle className="text-base">
                Room Availability
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-48 h-48 relative flex-shrink-0" style={{ minHeight: '192px', minWidth: '192px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roomAvailabilityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      {roomAvailabilityData.map(
                        (entry) => (
                          <Cell
                            key={entry.id}
                            fill={entry.color}
                          />
                        ),
                      )}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    80
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {roomAvailabilityData.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      ></div>
                      <span className="text-gray-600">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-gray-900 font-medium">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bookings Chart */}
        <Card className="border-gray-200">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-600" />
              <CardTitle className="text-base">
                Bookings
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-48 h-48 relative flex-shrink-0" style={{ minHeight: '192px', minWidth: '192px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bookingsData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      {bookingsData.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={entry.color}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    80
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {bookingsData.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      ></div>
                      <span className="text-gray-600">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-gray-900 font-medium">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Housekeeping Progress Chart */}
        <Card className="border-gray-200">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-gray-600" />
              <CardTitle className="text-base">
                Housekeeping Progress
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="w-48 h-48 relative flex-shrink-0" style={{ minHeight: '192px', minWidth: '192px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={housekeepingData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                    >
                      {housekeepingData.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={entry.color}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    85%
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {housekeepingData.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      ></div>
                      <span className="text-gray-600">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-gray-900 font-medium">
                      {item.value}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue & Financial Summary and Schedule Section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Revenue & Financial Summary - Takes 2 columns */}
        <div className="xl:col-span-2 space-y-6">
          <Card className="border-gray-200">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-gray-600" />
                  <CardTitle className="text-base">
                    Revenue & Financial Summary
                  </CardTitle>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-blue-600"></div>
                    <span className="text-sm text-gray-600">
                      Income
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 cursor-pointer"
                  >
                    Last Year{" "}
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                      <TrendingDown className="w-4 h-4 text-red-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-400 uppercase mb-2">
                        Total Pending Payments
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">
                          $96,000.00
                        </span>
                        <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded">
                          -5%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                      <TrendingDown className="w-4 h-4 text-red-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-400 uppercase mb-2">
                        Overdue Invoices
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">
                          $24,000.00
                        </span>
                        <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded">
                          -3%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bar Chart */}
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={revenueData}
                    margin={{
                      top: 10,
                      right: 10,
                      left: -20,
                      bottom: 0,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#F3F4F6"
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#9CA3AF", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#9CA3AF", fontSize: 11 }}
                      ticks={[0, 20, 40, 60, 80, 100]}
                    />
                    <Bar
                      dataKey="value"
                      fill="#5B7FFF"
                      radius={[4, 4, 0, 0]}
                      barSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Guest Satisfaction and Booking Channels Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Guest Satisfaction Rating */}
            <Card className="border-gray-200">
              <CardHeader className="pb-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <svg
                      className="w-5 h-5 text-gray-700"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    <CardTitle className="text-base">
                      Guest satisfaction rating
                    </CardTitle>
                  </div>
                  <Button
                    variant="outline"
                    className="text-gray-600 px-3 h-8 text-xs border-gray-300 cursor-pointer hover:bg-gray-50"
                  >
                    Details
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Rating with Chart */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">
                      Total Rating
                    </div>
                    <div className="flex items-center gap-2">
                      <Star className="w-6 h-6 fill-yellow-400 text-yellow-400" />
                      <span className="text-3xl">3.6/5</span>
                      <span className="text-sm text-gray-400 ml-1">
                        (Overall 4.5)
                      </span>
                    </div>
                  </div>
                  {/* Simple wave visualization */}
                  <svg
                    className="w-32 h-16"
                    viewBox="0 0 120 60"
                    fill="none"
                  >
                    <path
                      d="M0 40 Q15 25, 30 30 T60 25 T90 30 T120 20"
                      stroke="#3B82F6"
                      strokeWidth="2.5"
                      fill="none"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Recent Reviews */}
                <div>
                  <div className="text-xs text-gray-400 uppercase tracking-wide mb-4">
                    Recent Review
                  </div>
                  <div className="space-y-4">
                    {guestReviews.map((review, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-3 pb-4 border-b border-gray-100 last:border-0 last:pb-0"
                      >
                        <Avatar
                          className="w-10 h-10 flex-shrink-0"
                          style={{
                            backgroundColor: review.avatar,
                          }}
                        >
                          <AvatarFallback className="text-white text-sm">
                            {review.initial}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-gray-900 mb-1">
                            {review.name}
                          </div>
                          <div className="text-sm text-gray-600">
                            {review.review}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Booking Channels */}
            <Card className="border-gray-200 flex flex-col h-full">
              <CardHeader className="pb-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <svg
                      className="w-5 h-5 text-gray-700"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"
                      />
                    </svg>
                    <CardTitle className="text-base">
                      Booking Channels
                    </CardTitle>
                  </div>
                  <Button
                    variant="outline"
                    className="h-8 gap-1 cursor-pointer text-sm border-gray-300 text-gray-600 hover:bg-gray-50"
                  >
                    Last Week{" "}
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-6 flex-1 flex flex-col justify-between">
                <div className="flex flex-col items-center gap-6">
                  {/* Gauge Chart */}
                  <div className="w-full max-w-[280px] h-40 relative">
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <PieChart>
                        <Pie
                          data={bookingChannelsData}
                          cx="50%"
                          cy="75%"
                          startAngle={180}
                          endAngle={0}
                          innerRadius={45}
                          outerRadius={70}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {bookingChannelsData.map(
                            (entry) => (
                              <Cell
                                key={entry.id}
                                fill={entry.color}
                              />
                            ),
                          )}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-center">
                      <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">
                        Total
                      </div>
                      <div className="text-4xl">30</div>
                    </div>
                  </div>

                  {/* Channel Stats - Horizontal Grid */}
                  <div className="w-full border-t border-gray-200 pt-6">
                    <div className="grid grid-cols-3 divide-x divide-gray-200">
                      {bookingChannelsData.map(
                        (channel, index) => (
                          <div
                            key={index}
                            className="flex flex-col items-center gap-3 px-4"
                          >
                            <div
                              className="w-12 h-12 rounded-xl flex items-center justify-center"
                              style={{
                                backgroundColor: `${channel.color}20`,
                              }}
                            >
                              {channel.icon}
                            </div>
                            <div className="text-center">
                              <div className="text-sm text-gray-600 mb-1">
                                {channel.name}
                              </div>
                              <div className="text-2xl">
                                {channel.value}
                              </div>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Schedule Section - Takes 1 column */}
        <div>
          <ScheduleCard bookings={bookingsList} />
        </div>
      </div>
    </div>
  );
}