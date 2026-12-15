// @ts-nocheck
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { X } from 'lucide-react';
import svgPaths from '../imports/svg-tk193mt2xq';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Input } from '../components/ui/input';

export default function GuestDetails() {
  const navigate = useNavigate();
  const { guestId } = useParams();
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="bg-[#F8F9FA] min-h-full">
      {/* Guest-Specific Header Bar */}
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
              <div className="content-stretch flex gap-[6px] items-start flex-col relative shrink-0 w-full">
                <p className="font-['Onest:Medium',sans-serif] font-medium leading-[24px] relative shrink-0 text-[#0e121b] text-[18px] text-nowrap tracking-[-0.27px] whitespace-pre">
                  Pearl Adzoko
                </p>
                <p className="text-sm text-gray-500">ID: {guestId}</p>
              </div>
            </div>

            {/* Buttons */}
            <div className="content-stretch flex gap-[12px] items-center relative shrink-0">
              {/* Check in Button */}
              <button 
                className="bg-[#0e6656] relative rounded-[10px] shrink-0 cursor-pointer hover:bg-[#0d5a4d]"
              >
                <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                  <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                    <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-white text-[14px] text-nowrap tracking-[-0.084px]">
                      <p className="leading-[20px] whitespace-pre">Check in</p>
                    </div>
                  </div>
                </div>
              </button>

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
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        Change to
                        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                          <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="px-2 py-1 rounded text-sm">
                        Confirmed
                      </span>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        Change to
                        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                          <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="px-2 py-1 rounded text-sm bg-green-100 text-green-800">
                        Checked In
                      </span>
                    </button>
                    
                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        Change to
                        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                          <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="px-2 py-1 rounded text-sm bg-gray-200 text-gray-700">
                        Cancel
                      </span>
                    </button>

                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        Change to
                        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                          <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="px-2 py-1 rounded text-sm bg-red-100 text-red-800">
                        No Show
                      </span>
                    </button>

                    <button
                      onClick={() => setIsStatusDropdownOpen(false)}
                      className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2">
                        Change to
                        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none">
                          <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="px-2 py-1 rounded text-sm bg-gray-200 text-gray-700">
                        Checked Out
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Record Payment Button */}
              <button 
                onClick={() => setIsPaymentModalOpen(true)}
                className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50"
              >
                <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                  <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                    <div className="flex flex-col font-['Onest:Medium',sans-serif] font-medium justify-center leading-[0] relative shrink-0 text-[#525866] text-[14px] text-nowrap tracking-[-0.084px]">
                      <p className="leading-[20px] whitespace-pre">Record payment</p>
                    </div>
                  </div>
                </div>
                <div aria-hidden="true" className="absolute border border-[#e1e4ea] border-solid inset-0 pointer-events-none rounded-[10px]" />
              </button>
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
                  <p className="text-sm text-gray-900">2025-08-08</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Last Name</label>
                  <p className="text-sm text-gray-900">2025-12-12</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Email Address</label>
                  <p className="text-sm text-gray-900">-</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Phone Number</label>
                  <p className="text-sm text-gray-900">Deluxe Suite</p>
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Address</label>
                <p className="text-sm text-gray-900">-</p>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Comment</label>
                <p className="text-sm text-gray-900">-</p>
              </div>
            </div>
          </div>

          {/* Recent Stay */}
          <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
            <h2 className="text-gray-900 mb-4">Recent stay</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Check in</label>
                  <p className="text-sm text-gray-900">2025-06-08</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Check out</label>
                  <p className="text-sm text-gray-900">2025-12-12</p>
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Room type</label>
                  <p className="text-sm text-gray-900">Deluxe Suite</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Room number</label>
                  <p className="text-sm text-gray-900">28</p>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Payment Summary */}
          <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
            <h2 className="text-gray-900 mb-4">Recent payment summary</h2>
            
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

        {/* Bookings Table */}
        <div className="bg-white rounded-lg p-6 border border-[#e1e4ea]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pl-6 pr-4 text-sm text-gray-600">Booking ID</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Order Date</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room number</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Check in</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Check out</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Guest</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-3 pl-6 pr-4 text-sm text-gray-900">2000</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Dec 4, 2019 21:42</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Suites</td>
                  <td className="py-3 px-4 text-sm text-gray-900">112</td>
                  <td className="py-3 px-4 text-sm text-gray-900">27.01.25</td>
                  <td className="py-3 px-4 text-sm text-gray-900">28.01.25</td>
                  <td className="py-3 px-4 text-sm text-gray-900">2</td>
                </tr>
                <tr className="border-b">
                  <td className="py-3 pl-6 pr-4 text-sm text-gray-900">5473</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Dec 30, 2019 07:52</td>
                  <td className="py-3 px-4 text-sm text-gray-900">Standard</td>
                  <td className="py-3 px-4 text-sm text-gray-900">102</td>
                  <td className="py-3 px-4 text-sm text-gray-900">27.01.25</td>
                  <td className="py-3 px-4 text-sm text-gray-900">28.01.25</td>
                  <td className="py-3 px-4 text-sm text-gray-900">2</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isPaymentModalOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-[rgba(0,0,0,0.36)] z-40"
            onClick={() => setIsPaymentModalOpen(false)}
          />
          
          {/* Modal */}
          <div className="fixed top-0 right-0 h-full w-full sm:w-[500px] bg-white z-50 border-l border-[#e1e4ea] flex flex-col animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-gray-900">Record payment</h2>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Total Display */}
              <div className="bg-green-50 rounded-lg p-6 mb-6 text-center">
                <p className="text-3xl text-gray-900">Total: $300.00</p>
              </div>

              {/* Form Fields */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-900 mb-2">Method</label>
                  <Select>
                    <SelectTrigger className="w-full bg-[#F8F9FA] border-gray-200">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="mobile">Mobile Money</SelectItem>
                      <SelectItem value="bank">Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-gray-900 mb-2">Account Number</label>
                  <Input 
                    placeholder="Select" 
                    className="w-full bg-[#F8F9FA] border-gray-200"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-900 mb-2">Bank</label>
                  <Select>
                    <SelectTrigger className="w-full bg-[#F8F9FA] border-gray-200">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gcb">GCB Bank</SelectItem>
                      <SelectItem value="ecobank">Ecobank</SelectItem>
                      <SelectItem value="stanbic">Stanbic Bank</SelectItem>
                      <SelectItem value="absa">Absa Bank</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-gray-900 mb-2">Branch</label>
                  <Select>
                    <SelectTrigger className="w-full bg-[#F8F9FA] border-gray-200">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="accra">Accra</SelectItem>
                      <SelectItem value="kumasi">Kumasi</SelectItem>
                      <SelectItem value="takoradi">Takoradi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm text-gray-900 mb-2">Mobile Number</label>
                  <Input 
                    placeholder="Select" 
                    className="w-full bg-[#F8F9FA] border-gray-200"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-900 mb-2">Network</label>
                  <Select>
                    <SelectTrigger className="w-full bg-[#F8F9FA] border-gray-200">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mtn">MTN</SelectItem>
                      <SelectItem value="vodafone">Vodafone</SelectItem>
                      <SelectItem value="airteltigo">AirtelTigo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t p-6 flex gap-3">
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="flex-1 px-4 py-2.5 bg-teal-700 text-white rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}