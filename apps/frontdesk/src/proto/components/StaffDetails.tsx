// @ts-nocheck
import { useState } from 'react';
import svgPaths from '../imports/svg-colsuw7ig8';
import { X, ChevronDown } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

interface StaffDetailsProps {
  staffId: string;
  onClose?: () => void;
}

interface MonthlyHours {
  month: string;
  hours: string;
}

const monthlyHoursData: MonthlyHours[] = [
  { month: 'January', hours: '120hrs' },
  { month: 'February', hours: '120hrs' },
  { month: 'March', hours: '120hrs' },
  { month: 'April', hours: '120hrs' },
  { month: 'May', hours: '120hrs' },
  { month: 'June', hours: '120hrs' },
  { month: 'July', hours: '120hrs' },
  { month: 'August', hours: '120hrs' },
  { month: 'Spetember', hours: '120hrs' },
  { month: 'October', hours: '120hrs' },
  { month: 'Number', hours: '120hrs' },
  { month: 'December', hours: '120hrs' },
];

export default function StaffDetails({ staffId, onClose }: StaffDetailsProps) {
  const [selectedYear, setSelectedYear] = useState('2024');

  return (
    <div className="bg-white flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-line px-5 py-5 flex items-center justify-between shrink-0">
        <h2 className="font-ui font-medium text-[18px] text-ink tracking-[-0.27px]">
          Staff Details
        </h2>
        <button
          onClick={onClose}
          className="p-0.5 hover:bg-gray-100 rounded cursor-pointer transition-colors"
        >
          <X className="w-5 h-5 text-ink-muted" />
        </button>
      </div>

      {/* Staff Info Section */}
      <div className="px-5 py-6 border-b border-line shrink-0">
        <div className="flex items-center gap-4 mb-4">
          {/* Avatar */}
          <div className="bg-[#cac0ff] rounded-full w-12 h-12 flex items-center justify-center shrink-0">
            <p className="font-ui font-medium text-[18px] text-[#351a75] tracking-[-0.27px]">
              MJ
            </p>
          </div>

          {/* Name and ID */}
          <div className="flex-1 min-w-0">
            <p className="font-ui font-medium text-[18px] text-ink tracking-[-0.27px]">
              Matthew Johnson
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              A-8486214
            </p>
          </div>
        </div>

        {/* Badges and Edit Button */}
        <div className="flex items-center gap-3">
          {/* Active Status Badge */}
          <div className="bg-[#e0faec] flex items-center gap-0.5 pl-1 pr-2 py-1 rounded-md border border-[#1fc16b]/20">
            <div className="w-4 h-4 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-[#1fc16b]" />
            </div>
            <span className="font-ui font-medium text-[12px] text-[#1fc16b]">
              Active
            </span>
          </div>

          {/* Role Badge */}
          <div className="bg-[#f6f9f6] px-3 py-1 rounded-md border border-gray-200">
            <span className="font-ui font-medium text-[12px] text-ink-muted">
              Hotel Manager
            </span>
          </div>

          {/* Edit Button */}
          <button className="ml-auto bg-brand hover:bg-brand/90 px-4 py-1.5 rounded-md transition-colors cursor-pointer">
            <span className="font-ui font-medium text-[12px] text-white">
              Edit
            </span>
          </button>
        </div>
      </div>

      {/* Details Content */}
      <div className="flex-1 overflow-y-auto px-5 py-6">
        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 mb-8">
          {/* First Name */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              First Name
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              Manager
            </p>
          </div>

          {/* Last Name */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Last Name
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              2021-01-01
            </p>
          </div>

          {/* Email */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Email
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              2
            </p>
          </div>

          {/* Phone Number */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Phone Number
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              Delux Suites
            </p>
          </div>

          {/* Hire Date */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Hire Date
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              --
            </p>
          </div>

          {/* ID Proof */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              ID Proof
            </p>
            <div className="flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 16 16">
                <path d={svgPaths.p1f5f7780} fill="#0E6656" />
              </svg>
              <p className="font-ui font-medium text-[14px] text-brand tracking-[-0.084px] cursor-pointer">
                mj-cv.pdf
              </p>
            </div>
          </div>

          {/* Passport Picture */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Passport Picture
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              --
            </p>
          </div>

          {/* Address */}
          <div>
            <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px] mb-1">
              Address
            </p>
            <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
              In-person
            </p>
          </div>
        </div>

        {/* Monthly Hours Table */}
        <div className="border border-line rounded-xl overflow-hidden">
          {/* Table Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-line">
            <div className="flex-1">
              <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px]">
                Month
              </p>
            </div>
            <div className="flex-1 flex items-center justify-between">
              <p className="font-ui font-medium text-[14px] text-ink tracking-[-0.084px]">
                Hours spent
              </p>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[100px] h-8 bg-white border-line text-[14px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024">Year</SelectItem>
                  <SelectItem value="2023">2023</SelectItem>
                  <SelectItem value="2022">2022</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Table Body */}
          <div className="bg-white">
            {monthlyHoursData.map((item, index) => (
              <div
                key={index}
                className="flex items-center justify-between px-4 py-3 border-b border-line last:border-b-0"
              >
                <div className="flex-1">
                  <p className="font-ui font-normal text-[14px] text-ink tracking-[-0.084px]">
                    {item.month}
                  </p>
                </div>
                <div className="flex-1">
                  <p className="font-ui font-normal text-[14px] text-ink-muted tracking-[-0.084px]">
                    {item.hours}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
