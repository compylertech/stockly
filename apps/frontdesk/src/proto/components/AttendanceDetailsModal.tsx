// @ts-nocheck
import { X, Plus } from 'lucide-react';
import { Button } from './ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

interface AttendanceDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  attendanceRecord: {
    staffId: string;
    staffName: string;
    role: string;
    date: string;
    checkIn: string;
    checkOut: string;
    stayTime: string;
    status: 'Check Out' | 'Working';
  } | null;
}

export function AttendanceDetailsModal({
  isOpen,
  onClose,
  attendanceRecord,
}: AttendanceDetailsModalProps) {
  if (!isOpen || !attendanceRecord) return null;

  const getInitials = (name: string) => {
    const parts = name.split(' ');
    return parts.map(part => part[0]).join('').toUpperCase();
  };

  const monthlyHours = [
    { month: 'January', hours: '120hrs' },
    { month: 'February', hours: '120hrs' },
    { month: 'March', hours: '120hrs' },
    { month: 'April', hours: '120hrs' },
    { month: 'May', hours: '120hrs' },
    { month: 'June', hours: '120hrs' },
    { month: 'July', hours: '120hrs' },
    { month: 'August', hours: '120hrs' },
    { month: 'September', hours: '120hrs' },
    { month: 'October', hours: '120hrs' },
    { month: 'Number', hours: '120hrs' },
    { month: 'December', hours: '120hrs' },
  ];

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/36 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-[540px] bg-white z-50 border-l border-line flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-line">
          <h2 className="text-ink">Staff Attendance</h2>
          <button
            onClick={onClose}
            className="p-0.5 hover:bg-gray-100 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-ink-muted" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-5">
            {/* Staff Info Card */}
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-[#cac0ff] flex items-center justify-center flex-shrink-0">
                <span className="text-[#351a75]">
                  {getInitials(attendanceRecord.staffName)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-ink mb-1">
                  {attendanceRecord.staffName}
                </h3>
                <p className="text-sm text-ink-muted">
                  {attendanceRecord.staffId}
                </p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-pill-success-bg text-pill-success-fg border border-pill-success-line rounded-md text-xs">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#1fc16b]"></div>
                  Active
                </span>
                <span className="px-3 py-1.5 bg-surface-subtle text-ink-muted rounded-md text-sm">
                  {attendanceRecord.role}
                </span>
              </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <p className="text-sm text-ink-muted mb-1">Date</p>
                <p className="text-ink">Manager</p>
              </div>
              <div>
                <p className="text-sm text-ink-muted mb-1">Check in</p>
                <p className="text-ink">2021-01-01</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-ink-muted mb-1">Check out</p>
                <p className="text-ink">2</p>
              </div>
            </div>

            {/* Year Filters */}
            <div className="flex gap-3 mb-6">
              <Select defaultValue="2024">
                <SelectTrigger className="flex-1 bg-white border-line">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024">Year</SelectItem>
                  <SelectItem value="2023">2023</SelectItem>
                  <SelectItem value="2022">2022</SelectItem>
                  <SelectItem value="2021">2021</SelectItem>
                </SelectContent>
              </Select>
              <Select defaultValue="2024">
                <SelectTrigger className="flex-1 bg-white border-line">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024">Year</SelectItem>
                  <SelectItem value="2023">2023</SelectItem>
                  <SelectItem value="2022">2022</SelectItem>
                  <SelectItem value="2021">2021</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Monthly Hours Table */}
            <div className="border border-line rounded-lg overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-surface-subtle border-b border-line">
                    <th className="text-left pl-6 pr-4 py-3 text-sm text-ink-muted">
                      Month
                    </th>
                    <th className="text-left px-4 py-3 text-sm text-ink-muted">
                      Hours spent
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyHours.map((item, index) => (
                    <tr
                      key={index}
                      className="border-b border-line last:border-b-0"
                    >
                      <td className="pl-6 pr-4 py-3 text-sm text-ink">
                        {item.month}
                      </td>
                      <td className="px-4 py-3 text-sm text-ink">
                        {item.hours}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-line p-5">
          <div className="flex gap-3">
            <Button
              className="flex-1 bg-[#a8f5d0] hover:bg-[#8ef0c0] text-ink cursor-pointer"
              onClick={() => {
                // Handle check in
                console.log('Check in clicked');
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Check in
            </Button>
            <Button
              className="flex-1 bg-[#ffe5e5] hover:bg-[#ffd0d0] text-ink cursor-pointer"
              onClick={() => {
                // Handle check out
                console.log('Check out clicked');
              }}
            >
              <Plus className="w-4 h-4 mr-2" />
              Check out
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}