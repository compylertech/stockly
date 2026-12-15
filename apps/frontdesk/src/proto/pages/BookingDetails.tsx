// @ts-nocheck
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { ChevronRight } from 'lucide-react';
import svgPaths from '../imports/svg-tk193mt2xq';

export default function BookingDetails() {
  const navigate = useNavigate();
  const { bookingId } = useParams();
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isActionsDropdownOpen, setIsActionsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const actionsDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
      if (actionsDropdownRef.current && !actionsDropdownRef.current.contains(event.target as Node)) {
        setIsActionsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="bg-[#F8F9FA] min-h-full">
      {/* Booking-Specific Header Bar */}
      <div className="bg-white relative">
        <div className="flex flex-row items-center">
          <div className="box-border content-stretch flex gap-[12px] items-center px-[32px] py-[16px] relative w-full">
            {/* Back Button */}
            <button 
              onClick={() => navigate(-1)}
              className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50"
            >
              <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                <div className="relative shrink-0 size-[20px]">
                  <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
                    <g>
                      <path d={svgPaths.p21515ef0} fill="#525866" />
                    </g>
                  </svg>
                </div>
              </div>
              <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
            </button>

            {/* Title */}
            <div className="basis-0 content-stretch flex flex-col gap-[4px] grow items-start min-h-px min-w-px relative shrink-0">
              <div className="content-stretch flex gap-[6px] items-center relative shrink-0 w-full">
                <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[18px] text-nowrap tracking-[-0.27px] whitespace-pre">
                  Booking #{bookingId}
                </p>
                <div className="bg-[#d1fae5] relative rounded-[4px] shrink-0 border border-[#065f46]/20">
                  <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip px-[8px] py-[2px] relative rounded-[inherit]">
                    <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#065f46] text-[12px] text-nowrap tracking-[-0.072px]">
                      <p className="leading-[18px] whitespace-pre">Check In</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Buttons */}
            <div className="content-stretch flex gap-[12px] items-center relative shrink-0">
              {/* Change Status Button */}
              <div className="relative" ref={dropdownRef}>
                <button 
                  onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                  className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50"
                >
                  <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                    <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#525866] text-[14px] text-nowrap tracking-[-0.084px]">
                        <p className="leading-[20px] whitespace-pre">Change status</p>
                      </div>
                    </div>
                  </div>
                  <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
                </button>

                {/* Status Dropdown */}
                {isStatusDropdownOpen && (
                  <div className="absolute top-full left-0 mt-2 bg-white rounded-lg border border-gray-200 py-2 z-50 min-w-[220px]">
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                    >
                      <span className="text-sm text-gray-700">Change to</span>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <span className="px-3 py-1 bg-gray-200 text-gray-700 rounded text-sm">
                          Confirmed
                        </span>
                      </div>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                    >
                      <span className="text-sm text-gray-700">Change to</span>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <span className="px-3 py-1 bg-[#d1fae5] text-[#065f46] rounded text-sm border border-[#065f46]/20">
                          Checked In
                        </span>
                      </div>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                    >
                      <span className="text-sm text-gray-700">Change to</span>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <span className="px-3 py-1 bg-gray-200 text-gray-700 rounded text-sm">
                          Cancel
                        </span>
                      </div>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                    >
                      <span className="text-sm text-gray-700">Change to</span>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <span className="px-3 py-1 bg-[#fecaca] text-[#991b1b] rounded text-sm border border-[#991b1b]/20">
                          No Show
                        </span>
                      </div>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2 flex items-center justify-between hover:bg-gray-50 cursor-pointer opacity-50"
                    >
                      <span className="text-sm text-gray-700">Change to</span>
                      <div className="flex items-center gap-2">
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                        <span className="px-3 py-1 bg-gray-100 text-gray-400 rounded text-sm">
                          Checked Out
                        </span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* More Actions Button */}
              <div className="relative" ref={actionsDropdownRef}>
                <button 
                  onClick={() => setIsActionsDropdownOpen(!isActionsDropdownOpen)}
                  className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50"
                >
                  <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                    <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                      <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#0e6656] text-[14px] text-nowrap tracking-[-0.084px]">
                        <p className="leading-[20px] whitespace-pre">More Actions</p>
                      </div>
                    </div>
                  </div>
                  <div aria-hidden="true" className="absolute border border-[#0e6656] border-solid inset-0 pointer-events-none rounded-[10px]" />
                </button>

                {/* Actions Dropdown */}
                {isActionsDropdownOpen && (
                  <div className="absolute top-full right-0 mt-2 bg-white rounded-lg border border-gray-200 py-2 z-50 min-w-[200px]">
                    <button
                      onClick={() => setIsActionsDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Re-assign room
                    </button>
                    
                    <button
                      onClick={() => setIsActionsDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Send booking reminder
                    </button>
                    
                    <button
                      onClick={() => setIsActionsDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Send receipt
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="absolute border-[#e1e4ea] border-[0px_0px_1px] border-solid inset-0 pointer-events-none" />
      </div>

      {/* Main Content */}
      <div className="p-6">
        {/* Three Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Guest Details */}
          <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
            <h2 className="text-gray-900 mb-4">Guest Details</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">First Name</label>
                  <p className="text-sm text-gray-900">2025-05-08</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Last Name</label>
                  <p className="text-sm text-gray-900">2025-12-10</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Email Address</label>
                  <p className="text-sm text-gray-900">2</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Phone Number</label>
                  <p className="text-sm text-gray-900">Deluxe Suite</p>
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Address</label>
                <p className="text-sm text-gray-900"></p>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Comment</label>
                <p className="text-sm text-gray-900"></p>
              </div>
            </div>
          </div>

          {/* Dates of Stay */}
          <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
            <h2 className="text-gray-900 mb-4">Dates of stay</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Check In</label>
                  <p className="text-sm text-gray-900">2025-05-08</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Check out</label>
                  <p className="text-sm text-gray-900">2025-12-10</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Night</label>
                  <p className="text-sm text-gray-900">2</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Booking source</label>
                  <p className="text-sm text-gray-900">Deluxe Suite</p>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
            <h2 className="text-gray-900 mb-4">Payment summary</h2>
            
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Room total (0 nights)</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Extra person</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Extras</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Discount</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Taxes</span>
                <span className="text-gray-900">GH₵ 50</span>
              </div>
              
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total</span>
                  <span className="text-gray-900">GH₵ 5000.00</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-green-50 rounded-lg p-3">
                  <p className="text-xs text-gray-600 mb-1">Paid</p>
                  <p className="text-green-700">GH₵ 5000.00</p>
                </div>
                <div className="bg-red-50 rounded-lg p-3">
                  <p className="text-xs text-gray-600 mb-1">Balance</p>
                  <p className="text-red-700">GH₵ 0.00</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Accommodation Details Table */}
        <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
          <h2 className="text-gray-900 mb-4">Accommodation details</h2>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pl-6 pr-4 text-sm text-gray-600">Dates</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Adults</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Children</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room type</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room number</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room rate</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Cancellation policy</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-3 pl-6 pr-4 text-sm text-gray-900">Dec 4, 2019 21:42</td>
                  <td className="py-3 px-4 text-sm text-gray-900">2</td>
                  <td className="py-3 px-4 text-sm text-gray-900">0</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Standard</td>
                  <td className="py-3 px-4 text-sm text-gray-900">-</td>
                  <td className="py-3 px-4 text-sm text-gray-900">$300.00</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Non-refundable</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}