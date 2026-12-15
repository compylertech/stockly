// @ts-nocheck
import { toneClass } from "../lib/status-tone";
import { useState, useMemo } from "react";
import { useNavigate } from "../../compat/router";
import { Search, Calendar, MoreVertical, Plus } from "lucide-react";
import { Input } from "../components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Checkbox } from "../components/ui/checkbox";
import { Badge } from "../components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { Button } from "../components/ui/button";
import { Pagination } from "../components/Pagination";

interface LoyaltyProgram {
  id: string;
  programName: string;
  tierLevels: string;
  pointsRequired: string;
  rewardsOffered: string;
  status: "Active" | "Inactive";
}

const mockPrograms: LoyaltyProgram[] = [
  {
    id: "1",
    programName: "Luxury Rewards",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Active"
  },
  {
    id: "2",
    programName: "Exclusive Status",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Inactive"
  },
  {
    id: "3",
    programName: "Family Perks Club",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Active"
  },
  {
    id: "4",
    programName: "Silver Rewards",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Active"
  },
  {
    id: "5",
    programName: "Platinum Elite",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Active"
  },
  {
    id: "6",
    programName: "Gold Benefits",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Inactive"
  },
  {
    id: "7",
    programName: "VIP Club",
    tierLevels: "Silver, Gold, Platinum",
    pointsRequired: "500, 1000, 2000",
    rewardsOffered: "Free upgrades, discounts",
    status: "Active"
  },
];

const getStatusVariant = (status: LoyaltyProgram["status"]) => {
  switch (status) {
    case "Active":
      return toneClass("success");
    case "Inactive":
      return toneClass("neutral");
    default:
      return toneClass("neutral");
  }
};

export default function LoyaltyPrograms() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(7);

  // Filter programs based on all filter criteria
  const filteredPrograms = useMemo(() => {
    return mockPrograms.filter((program) => {
      // Search filter - searches across multiple fields
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || 
        program.programName.toLowerCase().includes(searchLower) ||
        program.tierLevels.toLowerCase().includes(searchLower) ||
        program.pointsRequired.toLowerCase().includes(searchLower) ||
        program.rewardsOffered.toLowerCase().includes(searchLower);

      // Status filter
      const matchesStatus = !statusFilter || statusFilter === "all" ||
        program.status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [searchQuery, statusFilter]);

  // Paginated programs
  const paginatedPrograms = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredPrograms.slice(startIndex, endIndex);
  }, [filteredPrograms, currentPage, itemsPerPage]);

  // Calculate total pages based on filtered results
  const totalPages = Math.ceil(filteredPrograms.length / itemsPerPage) || 1;

  // Reset to page 1 when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, dateFilter]);

  return (
    <div className="p-6 space-y-6">
      {/* Filters Section */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white border border-gray-200"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap gap-3 items-center w-full sm:w-auto">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-32 bg-white border border-gray-200">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-40">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              type="text"
              placeholder="DD / MM / YYYY"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="pl-10 bg-white border border-gray-200"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 py-4 pl-6">
                  <Checkbox />
                </TableHead>
                <TableHead className="py-4">Program Name</TableHead>
                <TableHead className="py-4">Tier Levels</TableHead>
                <TableHead className="py-4">Points Required</TableHead>
                <TableHead className="py-4">Rewards Offered</TableHead>
                <TableHead className="py-4">Status</TableHead>
                <TableHead className="w-12 py-4"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedPrograms.length > 0 ? (
                paginatedPrograms.map((program, index) => (
                  <TableRow key={`${program.id}-${index}`}>
                    <TableCell className="py-4 pl-6">
                      <Checkbox />
                    </TableCell>
                    <TableCell className="py-4">
                      <span 
                        onClick={() => navigate(`/loyalty-program/${program.id}`)}
                        className="text-brand cursor-pointer hover:underline"
                      >
                        {program.programName}
                      </span>
                    </TableCell>
                    <TableCell className="py-4">{program.tierLevels}</TableCell>
                    <TableCell className="py-4">{program.pointsRequired}</TableCell>
                    <TableCell className="py-4">{program.rewardsOffered}</TableCell>
                    <TableCell className="py-4">
                      <Badge 
                        variant="outline" 
                        className={`${getStatusVariant(program.status)}`}
                      >
                        • {program.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="cursor-pointer hover:bg-gray-100 rounded p-1">
                          <MoreVertical className="w-4 h-4 text-gray-600" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem className="cursor-pointer">
                            Edit program
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => navigate(`/loyalty-program/${program.id}`)}
                            className="cursor-pointer"
                          >
                            View details
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-red-600">
                            Delete program
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-gray-500">
                    No loyalty programs found matching your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        itemsPerPage={itemsPerPage}
        onItemsPerPageChange={setItemsPerPage}
      />
    </div>
  );
}