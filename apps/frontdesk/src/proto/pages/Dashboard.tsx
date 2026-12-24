// @ts-nocheck
import { useEffect, useState } from "react";
import { Pending, TASKS_CHANGED, useBookings, useDashboard } from "../../data/frontdesk";
import { BarsChart } from "@stockly/ui/BarsChart";
import { DonutChart } from "@stockly/ui/DonutChart";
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
import { CardModal } from "../../dashboardExtras";

export default function Dashboard() {
  const live = useDashboard();
  return (
    <Pending live={live} what="the dashboard">
      <DashboardView dash={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

const dayLabel = (iso) => iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(2, 4);
const nightsBetween = (from, to) => Math.max(1, Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000));
const localDate = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const AVATARS = ["#FFB800", "#60D5EC", "#FF9F40"];
const CHANNEL_LOOK = { ota: ["#4169E1", Globe], walkin: ["#60D5EC", Users], website: ["#4ADE80", Monitor] };
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The left axis marks five steps up to the largest month, rounded up to a round figure. */
const niceTicks = (values) => {
  const top = Math.max(...values, 0);
  const unit = Math.pow(10, Math.max(0, String(Math.ceil(top)).length - 1));
  const max = Math.max(unit, Math.ceil(top / unit) * unit);
  return [0, 1, 2, 3, 4, 5].map((i) => (max / 5) * i);
};

function DashboardView({ dash, reload }) {
  const [openCard, setOpenCard] = useState(null);
  const bookingRows = useBookings().data;
  // A task added from anywhere in the app is read again here.
  useEffect(() => {
    window.addEventListener(TASKS_CHANGED, reload);
    return () => window.removeEventListener(TASKS_CHANGED, reload);
  }, [reload]);
  const { rooms, bookings, money, tasks, reviews } = dash;
  const roomAvailabilityData = [
    { id: "room-available", name: "Total rooms available", value: rooms.available, color: "#FF9F40" },
    { id: "room-booked", name: "Booked", value: rooms.occupied, color: "#C939D6" },
    { id: "room-maintenance", name: "Under maintenance", value: rooms.outOfService, color: "#4ADE80" },
  ];
  const bookingsData = [
    { id: "booking-new", name: "New", value: bookings.awaiting, color: "#2196F3" },
    { id: "booking-confirmed", name: "Confirmed", value: bookings.confirmed, color: "#4FC3F7" },
    { id: "booking-checkin", name: "Check In", value: bookings.inHouse, color: "#FF9F40" },
    { id: "booking-checkout", name: "Check Out", value: bookings.departedLastWeek, color: "#4ADE80" },
  ];
  const cleanedPct = rooms.clean + rooms.pending === 0 ? 0 : Math.round((rooms.clean * 100) / (rooms.clean + rooms.pending));
  const housekeepingData = [
    { id: "housekeeping-cleaned", name: "Cleaned", value: cleanedPct, color: "#4ADE80" },
    { id: "housekeeping-pending", name: "Pending", value: rooms.clean + rooms.pending === 0 ? 0 : 100 - cleanedPct, color: "#7C3AED" },
  ];
  const revenueData = money.months.map((value, i) => ({ id: "rev-" + MONTH_NAMES[i], month: MONTH_NAMES[i], value }));
  const channelTotal = dash.channels.reduce((sum, c) => sum + c.value, 0);
  const bookingChannelsData = dash.channels.map((c) => {
    const [color, Icon] = CHANNEL_LOOK[c.key];
    return { id: "channel-" + c.key, name: c.name, value: c.value, color, icon: <Icon style={{ color }} /> };
  });
  const guestReviews = reviews.recent.map((r, i) => ({ name: r.guest, initial: r.guest.charAt(0).toUpperCase(), review: r.text, avatar: AVATARS[i % AVATARS.length] }));
  const bookingsList = bookingRows
    .filter((b) => b.status !== "Cancelled")
    .map((b) => ({
      name: b.name,
      dates: dayLabel(b.checkIn) + " - " + dayLabel(b.checkOut) + " (" + nightsBetween(b.checkIn, b.checkOut) + " NIGHTS)",
      room: b.room + (b.roomNumber && b.roomNumber !== "-" ? " (" + b.roomNumber + ")" : ""),
      via: b.source,
      status: b.status,
      startDate: localDate(b.checkIn),
      endDate: localDate(b.checkOut),
    }));
  const taskCards = tasks.items.map((x) => ({ title: x.title, description: x.due ? "Due " + dayLabel(x.due) : "No due date", date: x.due ? localDate(x.due) : null, priority: x.priority, status: x.status }));
  const cards = [
    { value: String(bookings.arrivalsToday), title: "Arrivals Today", note: bookings.inHouse + " in the house" },
    { value: String(rooms.available), title: "Available Rooms", note: "of " + rooms.total + " rooms" },
    { value: String(rooms.occupied), title: "Occupied Rooms", note: rooms.outOfService + " out of service" },
    { value: String(tasks.open), title: "Pending Tasks", note: "open tasks" },
    { value: money.today, title: "Revenue Today", note: "payments received" },
  ];
  // Room Availability Chart Data

  // Bookings Chart Data

  // Housekeeping Progress Chart Data

  // Revenue Chart Data

  // Booking Channels Data

  // Guest Reviews Data

  // Bookings List Data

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
      <Cards cards={cards} onOpen={setOpenCard} />
      {openCard !== null && <CardModal card={openCard} dash={dash} onClose={() => setOpenCard(null)} />}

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
                <DonutChart data={roomAvailabilityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                     />
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    {rooms.total - rooms.outOfService}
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
                <DonutChart data={bookingsData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                     />
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    {bookingsData.reduce((sum, x) => sum + x.value, 0)}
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
                <DonutChart data={housekeepingData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={0}
                      dataKey="value"
                     />
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                  <div className="text-4xl font-semibold text-gray-900">
                    {cleanedPct}%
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
                    This year{" "}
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
                          {money.owing}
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
                        Owing from past stays
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">
                          {money.owingPast}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bar Chart */}
              <div className="h-72">
                <BarsChart data={revenueData} ticks={niceTicks(money.months)} />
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
                      <span className="text-3xl">{reviews.average == null ? "-" : reviews.average + "/5"}</span>
                      <span className="text-sm text-gray-400 ml-1">
                        ({reviews.count} {reviews.count === 1 ? "review" : "reviews"})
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
                    {guestReviews.length === 0 && <p className="text-sm text-gray-500">No reviews yet.</p>}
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
                    Last 30 days{" "}
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-6 flex-1 flex flex-col justify-between">
                <div className="flex flex-col items-center gap-6">
                  {/* Gauge Chart */}
                  <div className="w-full max-w-[280px] h-40 relative">
                    <DonutChart data={bookingChannelsData}
                          cx="50%"
                          cy="75%"
                          startAngle={180}
                          endAngle={0}
                          innerRadius={45}
                          outerRadius={70}
                          paddingAngle={2}
                          dataKey="value"
                         />
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-center">
                      <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">
                        Total
                      </div>
                      <div className="text-4xl">{channelTotal}</div>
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
          <ScheduleCard bookings={bookingsList} tasks={taskCards} />
        </div>
      </div>
    </div>
  );
}