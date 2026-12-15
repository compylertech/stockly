// @ts-nocheck
import { pillClass } from "../lib/status-tone";
import { useState, useMemo } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { Star, Search, Calendar, MoreVertical } from 'lucide-react';
import svgPaths from '../imports/svg-tk193mt2xq';
import { Input } from '../components/ui/input';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '../components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { Pagination } from '../components/Pagination';

interface Guest {
  id: string;
  name: string;
  points: number;
  tierLevel: string;
  joinedDate: string;
  status: 'Active' | 'VIP';
  lastStay: string;
  rewardRedeemed: string;
}

const mockGuests: Guest[] = Array.from({ length: 16 }, (_, i) => ({
  id: `guest-${i + 1}`,
  name: 'Barbara Amoalko',
  points: 453,
  tierLevel: 'Silver',
  joinedDate: '2020-08-08',
  status: i % 7 === 1 ? 'VIP' : 'Active',
  lastStay: '2020-08-08',
  rewardRedeemed: 'Free one-night stay'
}));

export default function LoyaltyProgramDetails() {
  const navigate = useNavigate();
  const { programId } = useParams();
  const [activeTab, setActiveTab] = useState('details');
  
  // Guests tab filters
  const [guestSearchQuery, setGuestSearchQuery] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('all');
  const [guestStatusFilter, setGuestStatusFilter] = useState('all');
  const [bookingChannelFilter, setBookingChannelFilter] = useState('all');
  const [guestDateFilter, setGuestDateFilter] = useState('');
  const [currentGuestPage, setCurrentGuestPage] = useState(1);
  const [guestsPerPage, setGuestsPerPage] = useState(7);

  // Filter guests
  const filteredGuests = useMemo(() => {
    return mockGuests.filter((guest) => {
      const searchLower = guestSearchQuery.toLowerCase();
      const matchesSearch = !guestSearchQuery || 
        guest.name.toLowerCase().includes(searchLower) ||
        guest.tierLevel.toLowerCase().includes(searchLower) ||
        guest.rewardRedeemed.toLowerCase().includes(searchLower);

      const matchesStatus = !guestStatusFilter || guestStatusFilter === 'all' ||
        guest.status.toLowerCase() === guestStatusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [guestSearchQuery, guestStatusFilter]);

  // Pagination for guests
  const totalGuestPages = Math.ceil(filteredGuests.length / guestsPerPage);
  const paginatedGuests = filteredGuests.slice(
    (currentGuestPage - 1) * guestsPerPage,
    currentGuestPage * guestsPerPage
  );

  return (
    <div className="bg-surface-subtle min-h-full">
      {/* Program-Specific Header Bar */}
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
              <div aria-hidden="true" className="absolute border border-line border-solid inset-0 pointer-events-none rounded-[10px]" />
            </button>

            {/* Title */}
            <div className="basis-0 content-stretch flex flex-col gap-[4px] grow items-start min-h-px min-w-px relative shrink-0">
              <div className="content-stretch flex gap-[6px] items-start flex-col relative shrink-0 w-full">
                <p className="font-ui font-medium leading-[24px] relative shrink-0 text-ink text-[18px] text-nowrap tracking-[-0.27px] whitespace-pre">
                  Luxury Rewards Program
                </p>
                <p className="font-ui leading-[20px] relative shrink-0 text-ink-muted text-[14px] text-nowrap tracking-[-0.084px] whitespace-pre">
                  Comprehensive details of the Silver loyalty program
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              {/* Edit Button */}
              <button className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50">
                <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                  <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                    <div className="flex flex-col font-ui font-medium justify-center leading-[0] relative shrink-0 text-[#0e7490] text-[14px] text-nowrap tracking-[-0.084px]">
                      <p className="leading-[20px] whitespace-pre">Edit</p>
                    </div>
                  </div>
                </div>
                <div aria-hidden="true" className="absolute border border-line border-solid inset-0 pointer-events-none rounded-[10px]" />
              </button>

              {/* Delete Button */}
              <button className="bg-white relative rounded-[10px] shrink-0 cursor-pointer hover:bg-gray-50">
                <div className="box-border content-stretch flex gap-[4px] items-center justify-center overflow-clip p-[10px] relative rounded-[inherit]">
                  <div className="box-border content-stretch flex items-center justify-center px-[4px] py-0 relative shrink-0">
                    <div className="flex flex-col font-ui font-medium justify-center leading-[0] relative shrink-0 text-[#dc2626] text-[14px] text-nowrap tracking-[-0.084px]">
                      <p className="leading-[20px] whitespace-pre">Delete</p>
                    </div>
                  </div>
                </div>
                <div aria-hidden="true" className="absolute border border-line border-solid inset-0 pointer-events-none rounded-[10px]" />
              </button>
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="absolute border-line border-[0px_0px_1px] border-solid inset-0 pointer-events-none" />
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="px-8">
          <div className="flex gap-6">
            <button
              onClick={() => setActiveTab('details')}
              className={`py-3 px-1 border-b-2 cursor-pointer ${
                activeTab === 'details'
                  ? 'border-teal-700 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Details
            </button>
            <button
              onClick={() => setActiveTab('guests')}
              className={`py-3 px-1 border-b-2 cursor-pointer ${
                activeTab === 'guests'
                  ? 'border-teal-700 text-gray-900'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Guests
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {activeTab === 'details' && (
          <div className="space-y-6">
            {/* Program Overview */}
            <div className="bg-white rounded-lg p-6">
              <h3 className="text-gray-900 mb-4">Program Overview</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                <div>
                  <p className="text-sm text-gray-600 mb-2">Program Name</p>
                  <p className="text-gray-900">Luxury Rewards Program</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-2">Status</p>
                  <span className={pillClass("success")}>
                    <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                    Active
                  </span>
                </div>
              </div>

              <div>
                <p className="text-sm text-gray-600 mb-2">Description</p>
                <p className="text-gray-900">
                  Reward your loyal guests with exclusive perks and benefits at every tier of membership. Earn points on stays, dining, and services, and redeem them for exciting rewards.
                </p>
              </div>
            </div>

            {/* Tier Levels and Rewards Offered */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Tier Levels */}
              <div className="bg-white rounded-lg p-6">
                <h3 className="text-gray-900 mb-4">Tier Levels</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 pl-6 pr-4 text-sm text-gray-600">Tier Name</th>
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Points Required</th>
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Perks/Benefits</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="py-3 pl-6 pr-4 text-sm text-gray-900">Silver</td>
                        <td className="py-3 px-4 text-sm text-gray-900">500</td>
                        <td className="py-3 px-4 text-sm text-gray-900">15% off bookings, late check-out</td>
                      </tr>
                      <tr className="border-b">
                        <td className="py-3 pl-6 pr-4 text-sm text-gray-900">Gold</td>
                        <td className="py-3 px-4 text-sm text-gray-900">1000</td>
                        <td className="py-3 px-4 text-sm text-gray-900">Room upgrades, dining vouchers, early check-in</td>
                      </tr>
                      <tr>
                        <td className="py-3 pl-6 pr-4 text-sm text-gray-900">Platinum</td>
                        <td className="py-3 px-4 text-sm text-gray-900">2000</td>
                        <td className="py-3 px-4 text-sm text-gray-900">Free night stays, spa credits, priority support</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Rewards Offered */}
              <div className="bg-white rounded-lg p-6">
                <h3 className="text-gray-900 mb-4">Rewards Offered</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Tier Name</th>
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Points Required</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="py-3 px-4 text-sm text-gray-900">Free one-night stay</td>
                        <td className="py-3 px-4 text-sm text-gray-900">5000 points</td>
                      </tr>
                      <tr className="border-b">
                        <td className="py-3 px-4 text-sm text-gray-900">Complimentary breakfast</td>
                        <td className="py-3 px-4 text-sm text-gray-900">10000 points</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-sm text-gray-900">$50 dining voucher</td>
                        <td className="py-3 px-4 text-sm text-gray-900">20000 points</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Statistics Cards */}
            <div className="bg-gradient-to-r from-teal-700 to-teal-800 rounded-lg p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Total Members */}
                <div className="bg-teal-600 bg-opacity-40 rounded-lg p-4">
                  <p className="text-teal-100 text-sm mb-2">Total Members</p>
                  <p className="text-white text-3xl">10000</p>
                </div>

                {/* New Signups Last Month */}
                <div className="bg-teal-600 bg-opacity-40 rounded-lg p-4">
                  <p className="text-teal-100 text-sm mb-2">New Signups Last Month</p>
                  <p className="text-white text-3xl">300</p>
                </div>

                {/* Total Points Redeemed */}
                <div className="bg-teal-600 bg-opacity-40 rounded-lg p-4">
                  <p className="text-teal-100 text-sm mb-2">Total Points Redeemed</p>
                  <p className="text-white text-3xl">250000</p>
                </div>

                {/* Most Popular Reward */}
                <div className="bg-teal-600 bg-opacity-40 rounded-lg p-4">
                  <p className="text-teal-100 text-sm mb-2">Most Popular Reward</p>
                  <p className="text-white text-sm">Complimentary breakfast (redeemed 1,300 times</p>
                </div>

                {/* Guest Satisfaction Rating */}
                <div className="bg-teal-600 bg-opacity-40 rounded-lg p-4">
                  <p className="text-teal-100 text-sm mb-2">Guest Satisfaction Rating</p>
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                    </div>
                    <span className="text-white">(4.7/5)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Earning Points and Terms & Conditions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Earning Points */}
              <div className="bg-white rounded-lg p-6">
                <h3 className="text-gray-900 mb-4">Earning Points</h3>
                <ul className="space-y-2 text-sm text-gray-900">
                  <li>• Base Rate: 1 point per $1 spent on stays.</li>
                  <li>• Dining Points: Earn 2 points per $1 spent at hotel restaurants.</li>
                  <li>• Promotions: Double points for weekend stays and special packages.</li>
                </ul>
              </div>

              {/* Terms & Conditions */}
              <div className="bg-white rounded-lg p-6">
                <h3 className="text-gray-900 mb-4">Terms & Conditions</h3>
                <ul className="space-y-2 text-sm text-gray-900">
                  <li>• Points are valid for 24 months.</li>
                  <li>• Redemption is subject to availability.</li>
                  <li>• Program benefits cannot be combined with other discounts or offers.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'guests' && (
          <div className="bg-white rounded-lg p-6">
            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search..."
                  value={guestSearchQuery}
                  onChange={(e) => setGuestSearchQuery(e.target.value)}
                  className="pl-9 bg-gray-50 border-gray-200"
                />
              </div>

              {/* Room Types Filter */}
              <Select value={roomTypeFilter} onValueChange={setRoomTypeFilter}>
                <SelectTrigger className="w-full md:w-[180px] bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Room Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Room Types</SelectItem>
                  <SelectItem value="deluxe">Deluxe</SelectItem>
                  <SelectItem value="suite">Suite</SelectItem>
                  <SelectItem value="standard">Standard</SelectItem>
                </SelectContent>
              </Select>

              {/* Status Filter */}
              <Select value={guestStatusFilter} onValueChange={setGuestStatusFilter}>
                <SelectTrigger className="w-full md:w-[180px] bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="vip">VIP</SelectItem>
                </SelectContent>
              </Select>

              {/* Booking Channels Filter */}
              <Select value={bookingChannelFilter} onValueChange={setBookingChannelFilter}>
                <SelectTrigger className="w-full md:w-[180px] bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Booking Channels" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Channels</SelectItem>
                  <SelectItem value="direct">Direct</SelectItem>
                  <SelectItem value="booking">Booking.com</SelectItem>
                  <SelectItem value="expedia">Expedia</SelectItem>
                </SelectContent>
              </Select>

              {/* Date Filter */}
              <div className="relative w-full md:w-[180px]">
                <Input
                  type="text"
                  placeholder="DD / MM / YYYY"
                  value={guestDateFilter}
                  onChange={(e) => setGuestDateFilter(e.target.value)}
                  className="pl-9 bg-gray-50 border-gray-200"
                />
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              </div>
            </div>

            {/* Table */}
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-gray-600 pl-6">Name</TableHead>
                    <TableHead className="text-gray-600">Points</TableHead>
                    <TableHead className="text-gray-600">Tier Level</TableHead>
                    <TableHead className="text-gray-600">Joined Date</TableHead>
                    <TableHead className="text-gray-600">Status</TableHead>
                    <TableHead className="text-gray-600">Last Stay</TableHead>
                    <TableHead className="text-gray-600">Reward Redeemed</TableHead>
                    <TableHead className="text-gray-600"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedGuests.length > 0 ? (
                    paginatedGuests.map((guest) => (
                      <TableRow key={guest.id}>
                        <TableCell className="py-4 pl-6">{guest.name}</TableCell>
                        <TableCell className="py-4">{guest.points}</TableCell>
                        <TableCell className="py-4">{guest.tierLevel}</TableCell>
                        <TableCell className="py-4">{guest.joinedDate}</TableCell>
                        <TableCell className="py-4">
                          <span className={pillClass(guest.status === 'VIP' ? 'brand' : 'success')}>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              guest.status === 'VIP' ? 'bg-purple-600' : 'bg-green-600'
                            }`}></span>
                            {guest.status}
                          </span>
                        </TableCell>
                        <TableCell className="py-4">{guest.lastStay}</TableCell>
                        <TableCell className="py-4">{guest.rewardRedeemed}</TableCell>
                        <TableCell className="py-4">
                          <DropdownMenu>
                            <DropdownMenuTrigger className="cursor-pointer hover:bg-gray-100 rounded p-1">
                              <MoreVertical className="w-4 h-4 text-gray-600" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem className="cursor-pointer">
                                View details
                              </DropdownMenuItem>
                              <DropdownMenuItem className="cursor-pointer">
                                Edit tier
                              </DropdownMenuItem>
                              <DropdownMenuItem className="cursor-pointer text-red-600">
                                Remove from program
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-gray-500">
                        No guests found matching your filters.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {filteredGuests.length > 0 && (
              <Pagination
                currentPage={currentGuestPage}
                totalPages={totalGuestPages}
                onPageChange={setCurrentGuestPage}
                itemsPerPage={guestsPerPage}
                onItemsPerPageChange={setGuestsPerPage}
                totalItems={filteredGuests.length}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}