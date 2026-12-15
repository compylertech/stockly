// @ts-nocheck
import { pillClass } from "../lib/status-tone";
import { useState } from 'react';
import { useOutletContext } from '../../compat/router';
import { Calendar, Download, TrendingUp, Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, FileText } from 'lucide-react';
import { Button } from '../components/ui/button';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const revenueByRoomType = [
  { name: 'Deluxe', value: 70 },
  { name: 'Standard', value: 70 },
  { name: 'Suite', value: 70 },
  { name: 'Executive', value: 70 },
  { name: 'Penthouse', value: 70 },
];

const expensesByRoomType = [
  { name: 'Deluxe', value: 68 },
  { name: 'Standard', value: 68 },
  { name: 'Suite', value: 68 },
  { name: 'Executive', value: 68 },
  { name: 'Penthouse', value: 68 },
];

const profitLossSummary = [
  { name: 'Revenue', revenue: 70, expenses: 85 },
  { name: 'RPA', revenue: 75, expenses: 100 },
  { name: 'ADR-1', revenue: 75, expenses: 100 },
  { name: 'ADR-2', revenue: 75, expenses: 100 },
  { name: 'ADR-3', revenue: 75, expenses: 100 },
  { name: 'ADR-4', revenue: 75, expenses: 100 },
  { name: 'ADR-5', revenue: 75, expenses: 100 },
  { name: 'ADR-6', revenue: 75, expenses: 100 },
  { name: 'ADR-7', revenue: 75, expenses: 100 },
  { name: 'ADR-8', revenue: 75, expenses: 100 },
  { name: 'ADR-9', revenue: 75, expenses: 100 },
  { name: 'ADR-10', revenue: 80, expenses: 100 },
];

const revenueTrends = [
  { month: 'Jan', revenue: 60, expenses: 70 },
  { month: 'Feb', revenue: 65, expenses: 90 },
  { month: 'Mar', revenue: 80, expenses: 100 },
  { month: 'Apr', revenue: 75, expenses: 100 },
  { month: 'May', revenue: 78, expenses: 100 },
  { month: 'Jun', revenue: 76, expenses: 100 },
  { month: 'Jul', revenue: 78, expenses: 100 },
  { month: 'Aug', revenue: 82, expenses: 100 },
  { month: 'Sep', revenue: 80, expenses: 100 },
  { month: 'Oct', revenue: 78, expenses: 100 },
  { month: 'Nov', revenue: 80, expenses: 100 },
  { month: 'Dec', revenue: 85, expenses: 100 },
];

const monthlyOccupancyTrend = [
  { month: 'Jan', occupancy: 55 },
  { month: 'Feb', occupancy: 65 },
  { month: 'Mar', occupancy: 75 },
  { month: 'Apr', occupancy: 72 },
  { month: 'May', occupancy: 75 },
  { month: 'Jun', occupancy: 78 },
  { month: 'Jul', occupancy: 75 },
  { month: 'Aug', occupancy: 76 },
  { month: 'Sep', occupancy: 75 },
  { month: 'Oct', occupancy: 77 },
  { month: 'Nov', occupancy: 75 },
  { month: 'Dec', occupancy: 73 },
];

const occupancyByDayOfWeek = [
  { day: 'Mon', occupancy: 68 },
  { day: 'Tue', occupancy: 68 },
  { day: 'Wed', occupancy: 68 },
  { day: 'Thur', occupancy: 68 },
  { day: 'Frid', occupancy: 68 },
  { day: 'Sat', occupancy: 68 },
  { day: 'Sun', occupancy: 68 },
];

const occupancyByRoomType = [
  { name: 'Deluxe', occupancy: 68 },
  { name: 'Standard', occupancy: 68 },
  { name: 'Suite', occupancy: 68 },
  { name: 'Executive', occupancy: 68 },
  { name: 'Penthouse', occupancy: 68 },
];

const roomRevenueAnalysis = [
  { name: 'Revenue', occupancy: 55, revenue: 70 },
  { name: 'RPA', occupancy: 65, revenue: 80 },
  { name: 'ADP-1', occupancy: 75, revenue: 95 },
  { name: 'ADP-2', occupancy: 75, revenue: 95 },
  { name: 'ADP-3', occupancy: 75, revenue: 95 },
  { name: 'ADP-4', occupancy: 75, revenue: 95 },
];

const roomTypeInventory = [
  { roomType: 'Standard', totalRooms: 100, occupied: 78, available: 10, outOfOrder: 6 },
  { roomType: 'Deluxe', totalRooms: 100, occupied: 78, available: 10, outOfOrder: 6 },
  { roomType: 'Suite', totalRooms: 100, occupied: 78, available: 10, outOfOrder: 6 },
  { roomType: 'Executive', totalRooms: 100, occupied: 78, available: 10, outOfOrder: 6 },
  { roomType: 'Penthouse', totalRooms: 100, occupied: 78, available: 10, outOfOrder: 6 },
];

const occupancyData = [
  { date: '01/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '02/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '03/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '04/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '05/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '06/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
  { date: '07/12/2025', occupancy: '77%', roomsSold: 78, avgRate: '$230.00', revPAR: '$100.00' },
];

const roomStatusData = [
  { id: 'room-status-frontdesk', name: 'Front desk', value: 20, color: '#3B82F6' },
  { id: 'room-status-bookings', name: 'Bookings.com', value: 20, color: '#06B6D4' },
  { id: 'room-status-expedia', name: 'Expedia', value: 20, color: '#FB923C' },
];

const cleaningTimeByDay = [
  { day: 'Mon', time: 68 },
  { day: 'Tue', time: 65 },
  { day: 'Wed', time: 67 },
  { day: 'Thur', time: 66 },
  { day: 'Frid', time: 68 },
  { day: 'Sat', time: 65 },
  { day: 'Sun', time: 67 },
];

const cleaningProgressData = [
  { floor: 'Floor 1', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
  { floor: 'Floor 2', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
  { floor: 'Floor 3', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
  { floor: 'Floor 4', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
  { floor: 'Floor 5', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
  { floor: 'Floor 6', totalRooms: 77, cleaned: 78, inProgress: '$230.00', pending: '$100.00', completion: '$100.00' },
];

const maintenanceRequestsTrend = [
  { day: 'Mon', requests: 68 },
  { day: 'Tue', requests: 68 },
  { day: 'Wed', requests: 68 },
  { day: 'Thur', requests: 68 },
  { day: 'Frid', requests: 68 },
  { day: 'Sat', requests: 68 },
  { day: 'Sun', requests: 68 },
];

const maintenanceByCategory = [
  { id: 'maintenance-electrical', name: 'Electrical', value: 20, color: '#3B82F6' },
  { id: 'maintenance-plumbing', name: 'Plumbing', value: 20, color: '#06B6D4' },
  { id: 'maintenance-hvac', name: 'HVAC', value: 20, color: '#FB923C' },
];

const openMaintenanceRequests = [
  { id: 'MNT-1045', room: '302', issueType: 'Plumbing', reported: 'Jun 15, 2023', status: 'In Progress', assignedTo: 'Michael T.', priority: 'High' },
  { id: 'MNT-1046', room: '77', issueType: '78', reported: '$230.00', status: '$100.00', assignedTo: '$100.00', priority: '$100.00' },
  { id: 'MNT-1047', room: '77', issueType: '78', reported: '$230.00', status: '$100.00', assignedTo: '$100.00', priority: '$100.00' },
  { id: 'MNT-1048', room: '77', issueType: '78', reported: '$230.00', status: '$100.00', assignedTo: '$100.00', priority: '$100.00' },
  { id: 'MNT-1049', room: '77', issueType: '78', reported: '$230.00', status: '$100.00', assignedTo: '$100.00', priority: '$100.00' },
  { id: 'Total', room: '77', issueType: '78', reported: '$230.00', status: '$100.00', assignedTo: '81%', priority: '' },
];

interface OutletContext {
  selectedReport: string;
}

export default function Reports() {
  const { selectedReport } = useOutletContext<OutletContext>();
  const [activeTab, setActiveTab] = useState('Revenue');
  const [occupancyTab, setOccupancyTab] = useState('Trends');
  const [housekeepingTab, setHousekeepingTab] = useState('Cleaning');
  const [inventoryTab, setInventoryTab] = useState('Stock Levels');
  const [dailySection, setDailySection] = useState('Front Desk');
  const [dailyDate, setDailyDate] = useState('2026-03-27');
  const [currentPage, setCurrentPage] = useState(2);
  const [rowsPerPage, setRowsPerPage] = useState(7);
  const totalPages = 16;

  // If no report is selected, show a message
  if (!selectedReport || selectedReport === 'Select report') {
    return (
      <div className="p-6 bg-white min-h-full flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-gray-900 mb-2">No Report Selected</h3>
          <p className="text-sm text-gray-500">Please select a report from the dropdown above</p>
        </div>
      </div>
    );
  }

  // Render Occupancy Report
  if (selectedReport === 'Occupancy Report') {
    return (
      <div className="p-6 bg-white min-h-full">
        {/* Header Section */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-gray-900">Occupancy Report</h2>
              <p className="text-sm text-gray-500">View all the details occupancy reports</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 18, 2025
              </Button>
              <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-9">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="Current Occupancy"
            value="14"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="Average Length of Stay"
            value="2.7 Nights"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="RevPAR"
            value="$205.8"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="Guests In House"
            value="14"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-8 border-b border-gray-200 mb-6">
          <TabButton
            label="Trends"
            isActive={occupancyTab === 'Trends'}
            onClick={() => setOccupancyTab('Trends')}
          />
          <TabButton
            label="Room Analysis"
            isActive={occupancyTab === 'Room Analysis'}
            onClick={() => setOccupancyTab('Room Analysis')}
          />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {occupancyTab === 'Trends' && (
            <>
              {/* Monthly Occupancy Trend */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-5 h-5 text-gray-700">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                      <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                      <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                    </svg>
                  </div>
                  <h3 className="text-gray-900">Monthly Occupancy Trend</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={monthlyOccupancyTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <Tooltip />
                    <Legend 
                      iconType="circle"
                      wrapperStyle={{ paddingTop: '20px' }}
                    />
                    <Bar dataKey="occupancy" fill="#6366F1" radius={[4, 4, 0, 0]} name="Occupancy" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Occupancy by Day of Week */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-5 h-5 text-gray-700">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                      <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                      <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                    </svg>
                  </div>
                  <h3 className="text-gray-900">Occupancy by Day of Week</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={occupancyByDayOfWeek}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <Tooltip />
                    <Bar dataKey="occupancy" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {occupancyTab === 'Room Analysis' && (
            <>
              {/* Occupancy by Room Type */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Occupancy by Room Type</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={occupancyByRoomType}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <Tooltip />
                    <Bar dataKey="occupancy" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Room Revenue Analysis */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Room Revenue Analysis</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={roomRevenueAnalysis}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis yAxisId="left" axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <Tooltip />
                    <Legend 
                      iconType="circle"
                      wrapperStyle={{ paddingTop: '20px' }}
                    />
                    <Bar yAxisId="left" dataKey="occupancy" fill="#6366F1" radius={[4, 4, 0, 0]} name="Occupancy" />
                    <Bar yAxisId="right" dataKey="revenue" fill="#FB923C" radius={[4, 4, 0, 0]} name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>

        {/* Daily Occupancy Details Table - Only show on Trends tab */}
        {occupancyTab === 'Trends' && (
          <div className="mt-8 bg-white border border-gray-200 rounded-lg">
          {/* Table Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">Daily Occupancy Details</h3>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 18, 2025
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Date</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Occupancy</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Rooms Sold</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Avg. Rate</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">RevPAR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {occupancyData.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{row.date}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.occupancy}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.roomsSold}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.avgRate}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.revPAR}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              
              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1 rounded text-sm cursor-pointer ${
                      currentPage === page
                        ? 'bg-brand text-white'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <span className="px-2 text-gray-500">...</span>
                <button
                  onClick={() => setCurrentPage(16)}
                  className={pillClass("neutral")}
                >
                  16
                </button>
              </div>

              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer"
              >
                <option value={7}>7</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span className="text-sm text-gray-500">/ page</span>
            </div>
          </div>
        </div>
        )}

        {/* Room Type Inventory Table - Only show on Room Analysis tab */}
        {occupancyTab === 'Room Analysis' && (
          <div className="mt-8 bg-white border border-gray-200 rounded-lg">
            {/* Table Header */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Room Type Inventory</h3>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search..."
                    className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <Button variant="outline" className="cursor-pointer h-9">
                  <Calendar className="w-4 h-4 mr-2" />
                  Mar 1 - Mar 18, 2025
                </Button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Room Type</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Total Rooms</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Occupied</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Available</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Out of Order</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {roomTypeInventory.map((row, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">{row.roomType}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.totalRooms}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.occupied}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.available}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.outOfOrder}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsLeft className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                
                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 rounded text-sm cursor-pointer ${
                        currentPage === page
                          ? 'bg-brand text-white'
                          : 'hover:bg-gray-100 text-gray-700'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <span className="px-2 text-gray-500">...</span>
                  <button
                    onClick={() => setCurrentPage(16)}
                    className={pillClass("neutral")}
                  >
                    16
                  </button>
                </div>

                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsRight className="w-5 h-5 text-gray-600" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer"
                >
                  <option value={7}>7</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <span className="text-sm text-gray-500">/ page</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Housekeeping Reports  
  if (selectedReport === 'Housekeeping Reports') {
    return (
      <div className="p-6 bg-white min-h-full">
        {/* Header Section */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-gray-900">Housekeeping Reports</h2>
              <p className="text-sm text-gray-500">Analysis of room cleaning operations, maintenance, and inventory</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 18, 2025
              </Button>
              <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-9">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="Room Cleaning Completion"
            value="95%"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="Avg. Cleaning Time"
            value="2.7 Nights"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="Open Maintenance Requests"
            value="$205.8"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
          <MetricCard
            title="Direct Bookings"
            value="14"
            change="+0.49%"
            subValue="3.1"
            subtitle="last month"
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-8 border-b border-gray-200 mb-6">
          <TabButton
            label="Cleaning"
            isActive={housekeepingTab === 'Cleaning'}
            onClick={() => setHousekeepingTab('Cleaning')}
          />
          <TabButton
            label="Maintenance"
            isActive={housekeepingTab === 'Maintenance'}
            onClick={() => setHousekeepingTab('Maintenance')}
          />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {housekeepingTab === 'Cleaning' && (
            <>
              {/* Current Room Status */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-6">
              <Calendar className="w-5 h-5 text-gray-700" />
              <h3 className="text-gray-900">Current Room Status</h3>
            </div>
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={roomStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={120}
                    paddingAngle={0}
                    dataKey="value"
                  >
                    {roomStatusData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              {/* Center Text */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-4xl text-gray-900">80</span>
              </div>
              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-4">
                {roomStatusData.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                    <span className="text-sm text-gray-700">{item.name}</span>
                    <span className="text-sm text-gray-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Avg. Cleaning Time by Room Type */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-6">
              <FileText className="w-5 h-5 text-gray-700" />
              <h3 className="text-gray-900">Avg. Cleaning Time by Room Type</h3>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={cleaningTimeByDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis 
                  dataKey="day" 
                  axisLine={false} 
                  tickLine={false}
                  tick={{ fontSize: 12 }}
                />
                <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                <Tooltip />
                <Bar dataKey="time" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
            </>
          )}

          {housekeepingTab === 'Maintenance' && (
            <>
              {/* Maintenance Requests Trend */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Maintenance Requests Trend</h3>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={maintenanceRequestsTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                    <Tooltip />
                    <Bar dataKey="requests" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Maintenance by Category */}
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Calendar className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Maintenance by Category</h3>
                </div>
                <div className="flex flex-col items-center">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={maintenanceByCategory}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={120}
                        paddingAngle={0}
                        dataKey="value"
                      >
                        {maintenanceByCategory.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Text */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-4xl text-gray-900">80</span>
                  </div>
                  {/* Legend */}
                  <div className="flex items-center justify-center gap-6 mt-4">
                    {maintenanceByCategory.map((item, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                        <span className="text-sm text-gray-700">{item.name}</span>
                        <span className="text-sm text-gray-900">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Cleaning Progress Table - Only show on Cleaning tab */}
        {housekeepingTab === 'Cleaning' && (
          <div className="mt-8 bg-white border border-gray-200 rounded-lg">
          {/* Table Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">Cleaning Progress</h3>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 18, 2025
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Floor</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Total Rooms</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Cleaned</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">In Progress</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Pending</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {cleaningProgressData.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{row.floor}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.totalRooms}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.cleaned}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.inProgress}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.pending}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.completion}</td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr className="bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">Total</td>
                  <td className="px-6 py-4 text-sm text-gray-900">77</td>
                  <td className="px-6 py-4 text-sm text-gray-900">78</td>
                  <td className="px-6 py-4 text-sm text-gray-900">$230.00</td>
                  <td className="px-6 py-4 text-sm text-gray-900">$100.00</td>
                  <td className="px-6 py-4 text-sm text-gray-900">81%</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              
              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1 rounded text-sm cursor-pointer ${
                      currentPage === page
                        ? 'bg-brand text-white'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <span className="px-2 text-gray-500">...</span>
                <button
                  onClick={() => setCurrentPage(16)}
                  className={pillClass("neutral")}
                >
                  16
                </button>
              </div>

              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer"
              >
                <option value={7}>7</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span className="text-sm text-gray-500">/ page</span>
            </div>
          </div>
        </div>
        )}

        {/* Open Maintenance Requests Table - Only show on Maintenance tab */}
        {housekeepingTab === 'Maintenance' && (
          <div className="mt-8 bg-white border border-gray-200 rounded-lg">
            {/* Table Header */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Open Maintenance Requests</h3>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search..."
                    className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <Button variant="outline" className="cursor-pointer h-9">
                  <Calendar className="w-4 h-4 mr-2" />
                  Mar 1 - Mar 18, 2025
                </Button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">ID</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Room</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Issue Type</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Reported</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Status</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Assigned To</th>
                    <th className="text-left px-6 py-3 text-sm text-gray-500">Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {openMaintenanceRequests.map((row, index) => (
                    <tr key={index} className={row.id === 'Total' ? 'bg-gray-50' : 'hover:bg-gray-50'}>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.id}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.room}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.issueType}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.reported}</td>
                      <td className="px-6 py-4 text-sm">
                        {row.status === 'In Progress' ? (
                          <span className={pillClass("info")}>
                            {row.status}
                          </span>
                        ) : (
                          <span className="text-gray-900">{row.status}</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{row.assignedTo}</td>
                      <td className="px-6 py-4 text-sm">
                        {row.priority === 'High' ? (
                          <span className={pillClass("danger")}>
                            {row.priority}
                          </span>
                        ) : (
                          <span className="text-gray-900">{row.priority}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsLeft className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                
                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 rounded text-sm cursor-pointer ${
                        currentPage === page
                          ? 'bg-brand text-white'
                          : 'hover:bg-gray-100 text-gray-700'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <span className="px-2 text-gray-500">...</span>
                  <button
                    onClick={() => setCurrentPage(16)}
                    className={pillClass("neutral")}
                  >
                    16
                  </button>
                </div>

                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronsRight className="w-5 h-5 text-gray-600" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer"
                >
                  <option value={7}>7</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <span className="text-sm text-gray-500">/ page</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Inventory Report
  if (selectedReport === 'Inventory Report') {
    const inventoryStockData = [
      { id: 'is-1', name: 'Kitchen', inStock: 89, lowStock: 24, outOfStock: 11 },
      { id: 'is-2', name: 'Spa', inStock: 52, lowStock: 10, outOfStock: 5 },
      { id: 'is-3', name: 'Restaurant', inStock: 68, lowStock: 15, outOfStock: 6 },
      { id: 'is-4', name: 'Bar', inStock: 120, lowStock: 22, outOfStock: 14 },
      { id: 'is-5', name: 'Housekeeping', inStock: 35, lowStock: 7, outOfStock: 3 },
    ];

    const inventoryValueByUnit = [
      { id: 'iv-1', name: 'Kitchen', value: 12400 },
      { id: 'iv-2', name: 'Spa', value: 8600 },
      { id: 'iv-3', name: 'Restaurant', value: 9200 },
      { id: 'iv-4', name: 'Bar', value: 15800 },
      { id: 'iv-5', name: 'Housekeeping', value: 4200 },
    ];

    const inventoryTurnoverTrend = [
      { id: 'it-1', month: 'Jan', turnover: 4.2 },
      { id: 'it-2', month: 'Feb', turnover: 3.8 },
      { id: 'it-3', month: 'Mar', turnover: 4.5 },
      { id: 'it-4', month: 'Apr', turnover: 4.1 },
      { id: 'it-5', month: 'May', turnover: 4.8 },
      { id: 'it-6', month: 'Jun', turnover: 5.2 },
      { id: 'it-7', month: 'Jul', turnover: 4.9 },
      { id: 'it-8', month: 'Aug', turnover: 5.0 },
      { id: 'it-9', month: 'Sep', turnover: 4.7 },
      { id: 'it-10', month: 'Oct', turnover: 4.3 },
      { id: 'it-11', month: 'Nov', turnover: 4.6 },
      { id: 'it-12', month: 'Dec', turnover: 5.1 },
    ];

    const wastageByCategory = [
      { id: 'wc-1', name: 'Perishables', value: 35, color: '#EF4444' },
      { id: 'wc-2', name: 'Beverages', value: 20, color: '#3B82F6' },
      { id: 'wc-3', name: 'Supplies', value: 15, color: '#FB923C' },
      { id: 'wc-4', name: 'Amenities', value: 30, color: '#06B6D4' },
    ];

    const lowStockItems = [
      { id: 'ls-1', item: 'Tomatoes', sku: 'KIT-002', unit: 'Kitchen', current: 8, min: 15, supplier: 'Fresh Foods Ltd' },
      { id: 'ls-2', item: 'Shampoo', sku: 'SPA-011', unit: 'Spa', current: 5, min: 20, supplier: 'Luxury Amenities Co' },
      { id: 'ls-3', item: 'Red Wine', sku: 'BAR-045', unit: 'Bar', current: 3, min: 10, supplier: 'Wine Imports Ltd' },
      { id: 'ls-4', item: 'Napkins', sku: 'RST-022', unit: 'Restaurant', current: 50, min: 100, supplier: 'Paper Supplies Inc' },
      { id: 'ls-5', item: 'Bleach', sku: 'HK-008', unit: 'Housekeeping', current: 2, min: 10, supplier: 'CleanPro Ltd' },
      { id: 'ls-6', item: 'Olive Oil', sku: 'KIT-001', unit: 'Kitchen', current: 12, min: 20, supplier: 'Fresh Foods Ltd' },
      { id: 'ls-7', item: 'Body Lotion', sku: 'SPA-003', unit: 'Spa', current: 8, min: 25, supplier: 'Luxury Amenities Co' },
    ];

    const consumptionTrend = [
      { id: 'ct-1', month: 'Jan', consumed: 3200, restocked: 3800 },
      { id: 'ct-2', month: 'Feb', consumed: 2800, restocked: 3200 },
      { id: 'ct-3', month: 'Mar', consumed: 3500, restocked: 4000 },
      { id: 'ct-4', month: 'Apr', consumed: 3100, restocked: 3400 },
      { id: 'ct-5', month: 'May', consumed: 3800, restocked: 4200 },
      { id: 'ct-6', month: 'Jun', consumed: 4100, restocked: 4500 },
    ];

    return (
      <div className="p-6 bg-white min-h-full">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-gray-900">Inventory Report</h2>
              <p className="text-sm text-gray-500">Analysis of inventory levels, consumption, and wastage across business units</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 27, 2026
              </Button>
              <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-9">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard title="Total Inventory Value" value="$50,200" change="+2.3%" subValue="$49,100" subtitle="last month" />
          <MetricCard title="Low Stock Items" value="34" change="-12%" subValue="39" subtitle="last month" />
          <MetricCard title="Avg. Turnover Rate" value="4.6x" change="+0.8%" subValue="4.2x" subtitle="last month" />
          <MetricCard title="Total Wastage Cost" value="$1,240" change="-5.2%" subValue="$1,308" subtitle="last month" />
        </div>

        {/* Tabs */}
        <div className="flex gap-8 border-b border-gray-200 mb-6">
          <TabButton label="Stock Levels" isActive={inventoryTab === 'Stock Levels'} onClick={() => setInventoryTab('Stock Levels')} />
          <TabButton label="Consumption" isActive={inventoryTab === 'Consumption'} onClick={() => setInventoryTab('Consumption')} />
          <TabButton label="Wastage" isActive={inventoryTab === 'Wastage'} onClick={() => setInventoryTab('Wastage')} />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {inventoryTab === 'Stock Levels' && (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Stock Levels by Business Unit</h3>
                </div>
                <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                  <BarChart data={inventoryStockData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                    <Bar dataKey="inStock" fill="#22C55E" radius={[4, 4, 0, 0]} name="In Stock" />
                    <Bar dataKey="lowStock" fill="#EAB308" radius={[4, 4, 0, 0]} name="Low Stock" />
                    <Bar dataKey="outOfStock" fill="#EF4444" radius={[4, 4, 0, 0]} name="Out of Stock" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Inventory Value by Unit</h3>
                </div>
                <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                  <BarChart data={inventoryValueByUnit}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
          {inventoryTab === 'Consumption' && (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Consumption vs Restocking Trend</h3>
                </div>
                <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                  <BarChart data={consumptionTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                    <Bar dataKey="consumed" fill="#EF4444" radius={[4, 4, 0, 0]} name="Consumed" />
                    <Bar dataKey="restocked" fill="#22C55E" radius={[4, 4, 0, 0]} name="Restocked" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Inventory Turnover Rate</h3>
                </div>
                <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                  <BarChart data={inventoryTurnoverTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="turnover" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={40} name="Turnover Rate" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
          {inventoryTab === 'Wastage' && (
            <>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Calendar className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Wastage by Category</h3>
                </div>
                <div className="flex flex-col items-center">
                  <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                    <PieChart>
                      <Pie data={wastageByCategory} cx="50%" cy="50%" innerRadius={80} outerRadius={120} paddingAngle={2} dataKey="value">
                        {wastageByCategory.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex items-center justify-center gap-6 mt-4">
                    {wastageByCategory.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                        <span className="text-sm text-gray-700">{item.name}</span>
                        <span className="text-sm text-gray-900">{item.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-6">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Monthly Wastage Cost</h3>
                </div>
                <ResponsiveContainer width="100%" height={300} minWidth={200} minHeight={200}>
                  <BarChart data={[
                    { id: 'mw-1', month: 'Jan', cost: 1450 },
                    { id: 'mw-2', month: 'Feb', cost: 1200 },
                    { id: 'mw-3', month: 'Mar', cost: 1380 },
                    { id: 'mw-4', month: 'Apr', cost: 1100 },
                    { id: 'mw-5', month: 'May', cost: 1280 },
                    { id: 'mw-6', month: 'Jun', cost: 1240 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Bar dataKey="cost" fill="#EF4444" radius={[4, 4, 0, 0]} barSize={60} name="Wastage Cost" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>

        {/* Low Stock Alert Table */}
        {inventoryTab === 'Stock Levels' && (
          <div className="mt-8 bg-white border border-gray-200 rounded-lg">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-700" />
                  <h3 className="text-gray-900">Low Stock & Out of Stock Items</h3>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type="text" placeholder="Search..." className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm" />
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Item</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">SKU</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Business Unit</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Current Stock</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Min Stock</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Supplier</th>
                    <th className="text-left px-6 py-3 text-sm text-ink-muted">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {lowStockItems.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50 h-[58px]">
                      <td className="px-6 py-4 text-ink text-sm">{row.item}</td>
                      <td className="px-6 py-4 text-brand cursor-pointer hover:underline text-sm">{row.sku}</td>
                      <td className="px-6 py-4 text-ink text-sm">{row.unit}</td>
                      <td className="px-6 py-4 text-ink text-sm">{row.current}</td>
                      <td className="px-6 py-4 text-ink text-sm">{row.min}</td>
                      <td className="px-6 py-4 text-ink text-sm">{row.supplier}</td>
                      <td className="px-6 py-4 text-sm">
                        {row.current === 0 ? (
                          <span className={pillClass("danger")}>Out of Stock</span>
                        ) : (
                          <span className={pillClass("warning")}>Low Stock</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">Page 1 of 1</div>
              <div></div>
              <div className="flex items-center gap-2">
                <select className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer">
                  <option value={7}>7</option>
                  <option value={10}>10</option>
                </select>
                <span className="text-sm text-gray-500">/ page</span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Daily Report
  if (selectedReport === 'Daily Report') {
    const sections = [
      'Front Desk',
      'Housekeeping',
      'Room Management',
      'Revenue & Finance',
      'Staff & Attendance',
      'Inventory & POS',
      'Guest Services',
    ];

    const dailyReportData: Record<string, { metrics: { label: string; value: string; change: string }[]; tableHeaders: string[]; tableRows: string[][] }> = {
      'Front Desk': {
        metrics: [
          { label: 'Check-ins Today', value: '24', change: '+3 vs yesterday' },
          { label: 'Check-outs Today', value: '18', change: '-2 vs yesterday' },
          { label: 'Walk-in Bookings', value: '6', change: '+1 vs yesterday' },
          { label: 'Cancellations', value: '2', change: '-1 vs yesterday' },
        ],
        tableHeaders: ['Time', 'Guest Name', 'Room', 'Type', 'Status', 'Notes'],
        tableRows: [
          ['08:15 AM', 'John Smith', '204', 'Check-in', 'Completed', 'Early arrival - VIP'],
          ['08:45 AM', 'Maria Garcia', '312', 'Check-in', 'Completed', 'Requested extra pillows'],
          ['09:00 AM', 'James Wilson', '108', 'Check-out', 'Completed', 'Late checkout approved'],
          ['09:30 AM', 'Sarah Chen', '415', 'Check-in', 'Pending', 'Room not yet ready'],
          ['10:00 AM', 'Robert Brown', '510', 'Check-out', 'Completed', ''],
          ['10:15 AM', 'Emily Davis', '203', 'Walk-in', 'Completed', 'One-night stay'],
          ['11:00 AM', 'Ahmed Hassan', '601', 'Check-in', 'Completed', 'Suite upgrade'],
        ],
      },
      'Housekeeping': {
        metrics: [
          { label: 'Rooms Cleaned', value: '78', change: '95% completion' },
          { label: 'Pending Cleaning', value: '12', change: '5 in progress' },
          { label: 'Avg. Clean Time', value: '32 min', change: '-3 min vs avg' },
          { label: 'Maintenance Requests', value: '5', change: '2 urgent' },
        ],
        tableHeaders: ['Room', 'Floor', 'Status', 'Assigned To', 'Start Time', 'Duration', 'Notes'],
        tableRows: [
          ['101', '1st', 'Cleaned', 'Grace M.', '07:00 AM', '28 min', ''],
          ['102', '1st', 'Cleaned', 'Grace M.', '07:35 AM', '30 min', 'Deep clean'],
          ['201', '2nd', 'In Progress', 'Daniel K.', '09:45 AM', '-', 'Guest checkout at 9:30'],
          ['202', '2nd', 'Pending', 'Unassigned', '-', '-', 'Checkout at 11:00'],
          ['301', '3rd', 'Cleaned', 'Fatima A.', '08:00 AM', '25 min', ''],
          ['405', '4th', 'Maintenance', 'John T.', '-', '-', 'Plumbing issue reported'],
        ],
      },
      'Room Management': {
        metrics: [
          { label: 'Occupancy Rate', value: '82%', change: '+4% vs yesterday' },
          { label: 'Available Rooms', value: '18', change: 'out of 100' },
          { label: 'Out of Order', value: '3', change: '1 returning today' },
          { label: 'Avg. Rate Today', value: '$245', change: '+$12 vs avg' },
        ],
        tableHeaders: ['Room Type', 'Total', 'Occupied', 'Available', 'Reserved', 'Out of Order'],
        tableRows: [
          ['Standard', '40', '34', '4', '1', '1'],
          ['Deluxe', '25', '22', '2', '1', '0'],
          ['Suite', '20', '16', '3', '0', '1'],
          ['Executive', '10', '8', '1', '0', '1'],
          ['Penthouse', '5', '4', '1', '0', '0'],
        ],
      },
      'Revenue & Finance': {
        metrics: [
          { label: 'Today\'s Revenue', value: '$18,450', change: '+$2,100 vs yesterday' },
          { label: 'Room Revenue', value: '$14,200', change: '77% of total' },
          { label: 'F&B Revenue', value: '$3,100', change: '17% of total' },
          { label: 'Other Revenue', value: '$1,150', change: '6% of total' },
        ],
        tableHeaders: ['Category', 'Amount', '% of Total', 'vs Yesterday', 'vs Last Week Avg', 'Transactions'],
        tableRows: [
          ['Room Charges', '$14,200', '77%', '+$1,400', '+$800', '24'],
          ['Restaurant', '$1,800', '10%', '+$200', '+$150', '45'],
          ['Bar', '$850', '5%', '-$50', '+$100', '32'],
          ['Spa Services', '$600', '3%', '+$150', '+$50', '8'],
          ['Room Service', '$450', '2%', '+$100', '+$75', '12'],
          ['Minibar', '$350', '2%', '+$50', '+$25', '18'],
          ['Parking', '$200', '1%', '+$0', '+$10', '15'],
        ],
      },
      'Staff & Attendance': {
        metrics: [
          { label: 'Staff on Duty', value: '42', change: 'out of 48 scheduled' },
          { label: 'Late Arrivals', value: '3', change: '-1 vs yesterday' },
          { label: 'Absent Today', value: '2', change: '1 sick, 1 leave' },
          { label: 'Overtime Hours', value: '8.5h', change: '3 staff members' },
        ],
        tableHeaders: ['Employee', 'Department', 'Shift', 'Clock In', 'Clock Out', 'Status', 'Hours'],
        tableRows: [
          ['Grace Mensah', 'Housekeeping', 'Morning', '06:58 AM', '-', 'On Duty', '5.2h'],
          ['Daniel Kwame', 'Front Desk', 'Morning', '07:02 AM', '-', 'On Duty', '5.0h'],
          ['Fatima Addo', 'Housekeeping', 'Morning', '07:15 AM', '-', 'Late', '4.8h'],
          ['John Taylor', 'Maintenance', 'Morning', '07:00 AM', '-', 'On Duty', '5.0h'],
          ['Sarah Osei', 'Restaurant', 'Morning', '06:55 AM', '-', 'On Duty', '5.1h'],
          ['Michael Adu', 'Bar', 'Afternoon', '-', '-', 'Scheduled', '-'],
        ],
      },
      'Inventory & POS': {
        metrics: [
          { label: 'POS Transactions', value: '127', change: '+15 vs yesterday' },
          { label: 'POS Revenue', value: '$4,250', change: '+$380 vs yesterday' },
          { label: 'Items Consumed', value: '342', change: 'across all units' },
          { label: 'Restock Alerts', value: '8', change: '3 critical' },
        ],
        tableHeaders: ['Item', 'Business Unit', 'Opening Stock', 'Consumed', 'Restocked', 'Closing Stock', 'Status'],
        tableRows: [
          ['Olive Oil', 'Kitchen', '45', '8', '0', '37', 'OK'],
          ['Tomatoes', 'Kitchen', '8', '6', '20', '22', 'Restocked'],
          ['Red Wine', 'Bar', '12', '5', '0', '7', 'Low'],
          ['Shampoo', 'Spa', '15', '8', '0', '7', 'Low'],
          ['Napkins', 'Restaurant', '200', '85', '0', '115', 'OK'],
          ['Bleach', 'Housekeeping', '5', '3', '10', '12', 'Restocked'],
        ],
      },
      'Guest Services': {
        metrics: [
          { label: 'Active Requests', value: '12', change: '8 resolved today' },
          { label: 'Avg. Response Time', value: '8 min', change: '-2 min vs avg' },
          { label: 'Guest Satisfaction', value: '4.6/5', change: '+0.1 vs yesterday' },
          { label: 'Special Requests', value: '5', change: '3 completed' },
        ],
        tableHeaders: ['Time', 'Room', 'Guest', 'Request Type', 'Description', 'Status', 'Response Time'],
        tableRows: [
          ['07:30 AM', '204', 'John Smith', 'Amenity', 'Extra towels', 'Resolved', '5 min'],
          ['08:15 AM', '312', 'Maria Garcia', 'Room Service', 'Breakfast order', 'Resolved', '12 min'],
          ['09:00 AM', '415', 'Sarah Chen', 'Maintenance', 'AC not working', 'In Progress', '15 min'],
          ['09:45 AM', '601', 'Ahmed Hassan', 'Concierge', 'Restaurant reservation', 'Resolved', '4 min'],
          ['10:30 AM', '203', 'Emily Davis', 'Amenity', 'Iron and ironing board', 'Resolved', '8 min'],
          ['11:15 AM', '510', 'Robert Brown', 'Complaint', 'Noisy neighbors', 'In Progress', '10 min'],
        ],
      },
    };

    const sectionData = dailyReportData[dailySection];

    return (
      <div className="p-6 bg-white min-h-full">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-gray-900">Daily Report</h2>
              <p className="text-sm text-gray-500">Generate daily reports by section for operational overview</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-500">Date:</label>
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="h-9 px-3 border border-gray-300 rounded-lg text-sm cursor-pointer"
                />
              </div>
              <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-9">
                <Download className="w-4 h-4 mr-2" />
                Export PDF
              </Button>
            </div>
          </div>
        </div>

        {/* Section Tabs - highlighted section selector */}
        <div className="mb-6">
          <p className="text-sm text-gray-500 mb-3">Select a section to view its daily report:</p>
          <div className="flex flex-wrap gap-2">
            {sections.map((section) => (
              <button
                key={section}
                onClick={() => setDailySection(section)}
                className={`px-4 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                  dailySection === section
                    ? 'bg-brand text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {section}
              </button>
            ))}
          </div>
        </div>

        {/* Section Header with Date */}
        <div className="bg-brand/5 border border-brand/20 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-brand">{dailySection} — Daily Report</h3>
              <p className="text-sm text-gray-500 mt-1">
                {new Date(dailyDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={pillClass("success")}>
                Generated
              </span>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {sectionData.metrics.map((metric, idx) => (
            <div key={`metric-${idx}`} className="bg-white border border-gray-200 rounded-lg p-6">
              <p className="text-sm text-gray-500 mb-2">{metric.label}</p>
              <h3 className="text-gray-900 mb-1">{metric.value}</h3>
              <p className="text-sm text-gray-500">{metric.change}</p>
            </div>
          ))}
        </div>

        {/* Detail Table */}
        <div className="bg-white border border-gray-200 rounded-lg">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">{dailySection} Activity Log</h3>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="text" placeholder="Search..." className="max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm" />
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {sectionData.tableHeaders.map((header) => (
                    <th key={header} className="text-left px-6 py-3 text-sm text-ink-muted">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sectionData.tableRows.map((row, rowIdx) => (
                  <tr key={`row-${rowIdx}`} className="hover:bg-gray-50 h-[58px]">
                    {row.map((cell, cellIdx) => (
                      <td
                        key={`cell-${rowIdx}-${cellIdx}`}
                        className={`px-6 py-4 text-sm ${
                          cellIdx === 0 ? 'text-brand cursor-pointer hover:underline' : 'text-ink'
                        }`}
                      >
                        {cell === 'Completed' || cell === 'Resolved' || cell === 'On Duty' || cell === 'OK' || cell === 'Restocked' || cell === 'Cleaned' ? (
                          <span className={pillClass("success")}>{cell}</span>
                        ) : cell === 'Pending' || cell === 'In Progress' || cell === 'Late' || cell === 'Low' ? (
                          <span className={pillClass("warning")}>{cell}</span>
                        ) : cell === 'Scheduled' || cell === 'Maintenance' ? (
                          <span className={pillClass("info")}>{cell}</span>
                        ) : (
                          cell || '-'
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">Showing {sectionData.tableRows.length} entries</div>
            <div></div>
            <div className="flex items-center gap-2">
              <select className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer">
                <option value={7}>7</option>
                <option value={10}>10</option>
              </select>
              <span className="text-sm text-gray-500">/ page</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Financial Report (default)
  return (
    <div className="p-6 bg-white min-h-full">
      {/* Header Section */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-gray-900">Financial Report</h2>
            <p className="text-sm text-gray-500">View all the details financial reports</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="cursor-pointer h-9">
              <Calendar className="w-4 h-4 mr-2" />
              Mar 1 - Mar 18, 2025
            </Button>
            <Button className="bg-brand hover:bg-brand/90 text-white cursor-pointer h-9">
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <MetricCard
          title="RevPAR"
          value="14"
          change="+0.49%"
          subValue="3.1"
          subtitle="last month"
        />
        <MetricCard
          title="ADR"
          value="14"
          change="+0.49%"
          subValue="3.1"
          subtitle="last month"
        />
        <MetricCard
          title="Occupancy"
          value="14"
          change="+0.49%"
          subValue="3.1"
          subtitle="last month"
        />
        <MetricCard
          title="Cost Ratio"
          value="14"
          change="+0.49%"
          subValue="3.1"
          subtitle="last month"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-8 border-b border-gray-200 mb-6">
        <TabButton
          label="Revenue"
          isActive={activeTab === 'Revenue'}
          onClick={() => setActiveTab('Revenue')}
        />
        <TabButton
          label="Expense"
          isActive={activeTab === 'Expense'}
          onClick={() => setActiveTab('Expense')}
        />
        <TabButton
          label="Profitability"
          isActive={activeTab === 'Profitability'}
          onClick={() => setActiveTab('Profitability')}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {activeTab === 'Revenue' && (
          <>
            {/* Revenue by Room Type */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 text-gray-700">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                      <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                      <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                    </svg>
                  </div>
                  <h3 className="text-gray-900">Revenue by Room Type</h3>
                </div>
                <select className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 cursor-pointer">
                  <option>Last Year</option>
                  <option>Last Month</option>
                  <option>Last Week</option>
                </select>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={revenueByRoomType}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Revenue Trends */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-5 h-5 text-gray-700">
                  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                    <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                    <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-gray-900">Revenue Trends</h3>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={revenueTrends}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                  <Tooltip />
                  <Legend 
                    iconType="circle"
                    wrapperStyle={{ paddingTop: '20px' }}
                  />
                  <Bar dataKey="revenue" fill="#6366F1" radius={[4, 4, 0, 0]} name="Revenue" />
                  <Bar dataKey="expenses" fill="#FB923C" radius={[4, 4, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {activeTab === 'Expense' && (
          <>
            {/* Monthly Expenses Breakdown */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 text-gray-700">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                      <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                      <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                    </svg>
                  </div>
                  <h3 className="text-gray-900">Monthly Expenses Breakdown</h3>
                </div>
                <select className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 cursor-pointer">
                  <option>Last Year</option>
                  <option>Last Month</option>
                  <option>Last Week</option>
                </select>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={expensesByRoomType}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} barSize={60} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Expense Trends */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-5 h-5 text-gray-700">
                  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M9 17H7V10H9V17Z" fill="currentColor"/>
                    <path d="M13 17H11V7H13V17Z" fill="currentColor"/>
                    <path d="M17 17H15V13H17V17Z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-gray-900">Expense Trends</h3>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={revenueTrends}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                  <Tooltip />
                  <Legend 
                    iconType="circle"
                    wrapperStyle={{ paddingTop: '20px' }}
                  />
                  <Bar dataKey="revenue" fill="#6366F1" radius={[4, 4, 0, 0]} name="Revenue" />
                  <Bar dataKey="expenses" fill="#FB923C" radius={[4, 4, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {activeTab === 'Profitability' && (
          <>
            {/* Profit & Loss Summary */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-6">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">Profit & Loss Summary</h3>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={profitLossSummary}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} ticks={[0, 20, 40, 60, 80, 100]} />
                  <Tooltip />
                  <Legend 
                    iconType="circle"
                    wrapperStyle={{ paddingTop: '20px' }}
                  />
                  <Bar dataKey="revenue" fill="#6366F1" radius={[4, 4, 0, 0]} name="Revenue" />
                  <Bar dataKey="expenses" fill="#FB923C" radius={[4, 4, 0, 0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Year-to-Date Profitability */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center gap-2 mb-6">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">Year-to-Date Profitability</h3>
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h3 className="text-gray-900 mb-2">14</h3>
                  <p className="text-sm text-gray-700 mb-3">Total Revenue</p>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-brand" />
                    <span className="text-brand">31</span>
                    <span className="text-gray-500">+0.49% YoY</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-gray-900 mb-2">14</h3>
                  <p className="text-sm text-gray-700 mb-3">Total Expenses</p>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-brand" />
                    <span className="text-brand">31</span>
                    <span className="text-gray-500">+0.49% YoY</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-gray-900 mb-2">14</h3>
                  <p className="text-sm text-gray-700 mb-3">Net Profit</p>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-brand" />
                    <span className="text-brand">31</span>
                    <span className="text-gray-500">+0.49% YoY</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-gray-900 mb-2">14</h3>
                  <p className="text-sm text-gray-700 mb-3">Profit Margin</p>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="w-4 h-4 text-brand" />
                    <span className="text-brand">31</span>
                    <span className="text-gray-500">+0.49% YoY</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Daily Occupancy Details Table */}
      {activeTab === 'Revenue' && (
        <div className="mt-8 bg-white border border-gray-200 rounded-lg">
          {/* Table Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-700" />
                <h3 className="text-gray-900">Daily Occupancy Details</h3>
              </div>
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Mar 1 - Mar 18, 2025
              </Button>
            </div>
            <div className="mt-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  className="w-full max-w-xs pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Date</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Occupancy</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Rooms Sold</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">Avg. Rate</th>
                  <th className="text-left px-6 py-3 text-sm text-gray-500">RevPAR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {occupancyData.map((row, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">{row.date}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.occupancy}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.roomsSold}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.avgRate}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{row.revPAR}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              
              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1 rounded text-sm cursor-pointer ${
                      currentPage === page
                        ? 'bg-brand text-white'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <span className="px-2 text-gray-500">...</span>
                <button
                  onClick={() => setCurrentPage(16)}
                  className={pillClass("neutral")}
                >
                  16
                </button>
              </div>

              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronsRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="text-sm border border-gray-300 rounded px-2 py-1 cursor-pointer"
              >
                <option value={7}>7</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span className="text-sm text-gray-500">/ page</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  change,
  subValue,
  subtitle,
}: {
  title: string;
  value: string;
  change: string;
  subValue: string;
  subtitle: string;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6">
      <p className="text-sm text-gray-500 mb-2">{title}</p>
      <h3 className="text-gray-900 mb-3">{value}</h3>
      <div className="flex items-center gap-2 text-sm">
        <TrendingUp className="w-4 h-4 text-brand" />
        <span className="text-brand">{subValue}</span>
        <span className="text-gray-500">{change} {subtitle}</span>
      </div>
    </div>
  );
}

function TabButton({
  label,
  isActive,
  onClick,
}: {
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`pb-3 px-1 border-b-2 transition-colors cursor-pointer ${
        isActive
          ? 'border-brand text-brand'
          : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}
    >
      {label}
    </button>
  );
}