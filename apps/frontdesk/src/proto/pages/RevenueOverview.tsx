// @ts-nocheck
import { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Calendar, Download, FileText } from 'lucide-react';
import { Button } from '../components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';

export default function RevenueOverview() {
  const [dateRange, setDateRange] = useState('this-month');
  const [metricFocus, setMetricFocus] = useState('revenue');
  const [financialPeriod, setFinancialPeriod] = useState('last-year');
  const [channelPeriod, setChannelPeriod] = useState('last-year');
  const [roomTypePeriod, setRoomTypePeriod] = useState('last-year');
  const [yearComparisonPeriod, setYearComparisonPeriod] = useState('last-year');

  // Date range display based on selection
  const getDateRangeDisplay = () => {
    switch (dateRange) {
      case 'this-week':
        return 'Dec 9 - Dec 15, 2025';
      case 'this-month':
        return 'Dec 1 - Dec 31, 2025';
      case 'last-month':
        return 'Nov 1 - Nov 30, 2025';
      case 'this-quarter':
        return 'Oct 1 - Dec 31, 2025';
      case 'this-year':
        return 'Jan 1 - Dec 31, 2025';
      default:
        return 'Dec 1 - Dec 31, 2025';
    }
  };

  // Metric cards based on selected focus
  const getMetricCards = () => {
    switch (metricFocus) {
      case 'revenue':
        return [
          { title: 'Total Revenue', value: '$284,520', change: '+12.5% last month', trend: 'up', percentage: '12.5' },
          { title: 'Revenue Per Available Room', value: '$156.80', change: '+8.2% last month', trend: 'up', percentage: '8.2' },
          { title: 'Average Daily Rate', value: '$245.00', change: '+5.3% last month', trend: 'up', percentage: '5.3' },
          { title: 'Revenue By Channel', value: '$142,260', change: '+15.1% last month', trend: 'up', percentage: '15.1' },
        ];
      case 'occupancy':
        return [
          { title: 'Occupancy Rate', value: '78.5%', change: '+4.2% last month', trend: 'up', percentage: '4.2' },
          { title: 'Available Rooms', value: '1,815', change: '-2.1% last month', trend: 'down', percentage: '2.1' },
          { title: 'Rooms Sold', value: '1,425', change: '+6.8% last month', trend: 'up', percentage: '6.8' },
          { title: 'Average Length of Stay', value: '3.2 days', change: '+0.4% last month', trend: 'up', percentage: '0.4' },
        ];
      case 'performance':
        return [
          { title: 'RevPAR', value: '$192.45', change: '+10.3% last month', trend: 'up', percentage: '10.3' },
          { title: 'GOP (Gross Operating Profit)', value: '$98,250', change: '+7.9% last month', trend: 'up', percentage: '7.9' },
          { title: 'Market Penetration Index', value: '112%', change: '+3.5% last month', trend: 'up', percentage: '3.5' },
        ];
      default:
        return [];
    }
  };

  // Chart data based on metric focus
  const getChartData = () => {
    switch (metricFocus) {
      case 'revenue':
        return {
          financial: [
            { month: 'Jan', value: 245000 },
            { month: 'Feb', value: 268000 },
            { month: 'Mar', value: 289000 },
            { month: 'Apr', value: 275000 },
            { month: 'May', value: 298000 },
            { month: 'Jun', value: 310000 },
            { month: 'Jul', value: 325000 },
            { month: 'Aug', value: 318000 },
            { month: 'Sep', value: 295000 },
            { month: 'Oct', value: 302000 },
            { month: 'Nov', value: 285000 },
            { month: 'Dec', value: 284520 },
          ],
          channel: [
            { id: 'revenue-direct', name: 'Direct Booking', value: 35, color: '#0e6656' },
            { id: 'revenue-booking', name: 'Booking.com', value: 28, color: '#1E90FF' },
            { id: 'revenue-expedia', name: 'Expedia', value: 22, color: '#00CED1' },
            { id: 'revenue-airbnb', name: 'Airbnb', value: 15, color: '#FFA500' },
          ],
          roomType: [
            { type: 'Deluxe', value: 95000 },
            { type: 'Standard', value: 72000 },
            { type: 'Suite', value: 65000 },
            { type: 'Executive', value: 38000 },
            { type: 'Penthouse', value: 14520 },
          ],
          comparison: [
            { metric: 'Revenue', '2025': 284520, '2024': 265000 },
            { metric: 'RevPAR', '2025': 192, '2024': 175 },
            { metric: 'ADR', '2025': 245, '2024': 228 },
          ],
        };
      case 'occupancy':
        return {
          financial: [
            { month: 'Jan', value: 72 },
            { month: 'Feb', value: 75 },
            { month: 'Mar', value: 78 },
            { month: 'Apr', value: 76 },
            { month: 'May', value: 80 },
            { month: 'Jun', value: 85 },
            { month: 'Jul', value: 88 },
            { month: 'Aug', value: 86 },
            { month: 'Sep', value: 79 },
            { month: 'Oct', value: 81 },
            { month: 'Nov', value: 77 },
            { month: 'Dec', value: 78.5 },
          ],
          channel: [
            { id: 'occupancy-walkin', name: 'Walk-in', value: 15, color: '#0e6656' },
            { id: 'occupancy-online', name: 'Online Booking', value: 45, color: '#1E90FF' },
            { id: 'occupancy-corporate', name: 'Corporate', value: 25, color: '#00CED1' },
            { id: 'occupancy-travel', name: 'Travel Agency', value: 15, color: '#FFA500' },
          ],
          roomType: [
            { type: 'Deluxe', value: 85 },
            { type: 'Standard', value: 78 },
            { type: 'Suite', value: 72 },
            { type: 'Executive', value: 68 },
            { type: 'Penthouse', value: 62 },
          ],
          comparison: [
            { metric: 'Occupancy', '2025': 78.5, '2024': 75.2 },
            { metric: 'Rooms Sold', '2025': 1425, '2024': 1365 },
            { metric: 'Avg Stay', '2025': 3.2, '2024': 2.9 },
          ],
        };
      case 'performance':
        return {
          financial: [
            { month: 'Jan', value: 165 },
            { month: 'Feb', value: 178 },
            { month: 'Mar', value: 188 },
            { month: 'Apr', value: 182 },
            { month: 'May', value: 195 },
            { month: 'Jun', value: 205 },
            { month: 'Jul', value: 218 },
            { month: 'Aug', value: 212 },
            { month: 'Sep', value: 198 },
            { month: 'Oct', value: 202 },
            { month: 'Nov', value: 189 },
            { month: 'Dec', value: 192 },
          ],
          channel: [
            { id: 'performance-high', name: 'High Performers', value: 40, color: '#0e6656' },
            { id: 'performance-average', name: 'Average', value: 35, color: '#1E90FF' },
            { id: 'performance-below', name: 'Below Target', value: 25, color: '#FFA500' },
          ],
          roomType: [
            { type: 'Deluxe', value: 112 },
            { type: 'Standard', value: 98 },
            { type: 'Suite', value: 125 },
            { type: 'Executive', value: 108 },
            { type: 'Penthouse', value: 135 },
          ],
          comparison: [
            { metric: 'RevPAR', '2025': 192, '2024': 175 },
            { metric: 'GOP', '2025': 98250, '2024': 91000 },
            { metric: 'MPI', '2025': 112, '2024': 105 },
          ],
        };
      default:
        return {
          financial: [],
          channel: [],
          roomType: [],
          comparison: [],
        };
    }
  };

  const metricCards = getMetricCards();
  const chartData = getChartData();

  // Chart titles based on metric focus
  const getChartTitles = () => {
    switch (metricFocus) {
      case 'revenue':
        return {
          main: 'Revenue & Financial Summary',
          second: 'Revenue by Channel',
          third: 'Revenue by Room Type',
          fourth: 'Year-over-Year Comparison',
        };
      case 'occupancy':
        return {
          main: 'Occupancy Trend',
          second: 'Booking Source Distribution',
          third: 'Occupancy by Room Type',
          fourth: 'Year-over-Year Comparison',
        };
      case 'performance':
        return {
          main: 'RevPAR Performance',
          second: 'Performance Distribution',
          third: 'Performance Index by Room Type',
          fourth: 'Year-over-Year Comparison',
        };
      default:
        return {
          main: 'Main Chart',
          second: 'Second Chart',
          third: 'Third Chart',
          fourth: 'Fourth Chart',
        };
    }
  };

  const chartTitles = getChartTitles();

  // Calculate total for pie chart center
  const getTotalForPieChart = () => {
    const total = chartData.channel.reduce((acc, item) => acc + item.value, 0);
    return total;
  };

  return (
    <div className="flex flex-col h-full overflow-auto bg-surface-subtle">
      {/* Section Header */}
      <div className="bg-white border-b border-line">
      </div>

      {/* Main Content */}
      <div className="flex-1 px-8 py-6">
        <div className="flex flex-col gap-6">
          {/* Controls Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="w-full sm:w-auto">
              <Select value={metricFocus} onValueChange={setMetricFocus}>
                <SelectTrigger className="w-full sm:w-[180px] bg-white border-line">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="revenue">Revenue Metrics</SelectItem>
                  <SelectItem value="occupancy">Occupancy Metrics</SelectItem>
                  <SelectItem value="performance">Performance Metrics</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="w-full sm:w-[200px] bg-white border-line">
                  <Calendar className="w-4 h-4 mr-2 text-ink-muted" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="this-week">This Week</SelectItem>
                  <SelectItem value="this-month">This Month</SelectItem>
                  <SelectItem value="last-month">Last Month</SelectItem>
                  <SelectItem value="this-quarter">This Quarter</SelectItem>
                  <SelectItem value="this-year">This Year</SelectItem>
                </SelectContent>
              </Select>
              <Button className="bg-brand hover:bg-brand-hover text-white cursor-pointer">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </div>
          </div>

          {/* Metric Cards */}
          <div className={`grid grid-cols-1 md:grid-cols-2 ${metricCards.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}>
            {metricCards.map((card, index) => (
              <div
                key={index}
                className="bg-white rounded-lg border border-line p-5"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <h3 className="text-ink">{card.value}</h3>
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm text-ink-muted">{card.title}</p>
                    <div className="flex items-center gap-1.5">
                      {card.trend === 'up' ? (
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#047857]" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5 text-[#dc2626]" />
                      )}
                      <span className={`text-xs ${card.trend === 'up' ? 'text-[#047857]' : 'text-[#dc2626]'}`}>{card.percentage}%</span>
                      <span className="text-xs text-ink-subtle">{card.change}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Main Chart */}
            <div className="bg-white rounded-lg border border-line p-5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ink-muted" />
                  <h3 className="text-ink">{chartTitles.main}</h3>
                </div>
                <Select value={financialPeriod} onValueChange={setFinancialPeriod}>
                  <SelectTrigger className="w-[130px] bg-white border-line">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="last-year">Last Year</SelectItem>
                    <SelectItem value="this-year">This Year</SelectItem>
                    <SelectItem value="last-month">Last Month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.financial}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1e4ea" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Second Chart - Pie */}
            <div className="bg-white rounded-lg border border-line p-5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ink-muted" />
                  <h3 className="text-ink">{chartTitles.second}</h3>
                </div>
              </div>
              <div className="h-[300px] flex items-center justify-center">
                <div className="relative w-[240px] h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData.channel}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={120}
                        paddingAngle={0}
                        dataKey="value"
                      >
                        {chartData.channel.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                    <span className="text-4xl text-ink">{getTotalForPieChart()}{metricFocus === 'occupancy' || metricFocus === 'performance' ? '%' : ''}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-6 mt-4 flex-wrap">
                {chartData.channel.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs text-ink-muted">{item.name}</span>
                    <span className="text-xs text-ink">{item.value}{metricFocus === 'occupancy' || metricFocus === 'performance' ? '%' : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Third Chart */}
            <div className="bg-white rounded-lg border border-line p-5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ink-muted" />
                  <h3 className="text-ink">{chartTitles.third}</h3>
                </div>
                <Select value={roomTypePeriod} onValueChange={setRoomTypePeriod}>
                  <SelectTrigger className="w-[130px] bg-white border-line">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="last-year">Last Year</SelectItem>
                    <SelectItem value="this-year">This Year</SelectItem>
                    <SelectItem value="last-month">Last Month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.roomType}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1e4ea" />
                    <XAxis
                      dataKey="type"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366F1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Year-over-Year Comparison */}
            <div className="bg-white rounded-lg border border-line p-5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-ink-muted" />
                  <h3 className="text-ink">{chartTitles.fourth}</h3>
                </div>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData.comparison} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e1e4ea" />
                    <XAxis
                      dataKey="metric"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#99a0ae', fontSize: 12 }}
                    />
                    <Tooltip />
                    <Legend
                      verticalAlign="bottom"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ paddingTop: '20px' }}
                    />
                    <Bar dataKey="2025" fill="#6366F1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="2024" fill="#FFA500" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}