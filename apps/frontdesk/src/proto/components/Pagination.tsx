// @ts-nocheck
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "./ui/select";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  itemsPerPage: number;
  onItemsPerPageChange?: (itemsPerPage: number) => void;
  showPageInfo?: boolean;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  itemsPerPage,
  onItemsPerPageChange,
  showPageInfo = true,
}: PaginationProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Left: Page info */}
      {showPageInfo && (
        <div className="text-sm text-gray-600 order-3 sm:order-1">
          Page {currentPage} of {totalPages}
        </div>
      )}

      {/* Center: Page navigation */}
      <div className="flex items-center gap-1 order-1 sm:order-2">
        <button 
          aria-label="First page"
          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"
          disabled={currentPage === 1}
          onClick={() => onPageChange(1)}
        >
          <ChevronsLeft className="w-4 h-4 text-gray-600" />
        </button>
        <button 
          aria-label="Previous page"
          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="w-4 h-4 text-gray-600" />
        </button>
        
        {/* Smart pagination logic */}
        {(() => {
          const pages: (number | string)[] = [];
          const maxVisible = 5;
          
          if (totalPages <= maxVisible) {
            // Show all pages if total is small
            for (let i = 1; i <= totalPages; i++) {
              pages.push(i);
            }
          } else {
            // Always show first page
            pages.push(1);
            
            if (currentPage > 3) {
              pages.push('...');
            }
            
            // Show pages around current page
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            
            for (let i = start; i <= end; i++) {
              if (!pages.includes(i)) {
                pages.push(i);
              }
            }
            
            if (currentPage < totalPages - 2) {
              pages.push('...');
            }
            
            // Always show last page
            if (!pages.includes(totalPages)) {
              pages.push(totalPages);
            }
          }
          
          return pages.map((page, idx) => {
            if (page === '...') {
              return (
                <span key={`ellipsis-${idx}`} className="px-2 text-gray-400 hidden sm:inline">
                  ...
                </span>
              );
            }
            
            return (
              <button
                key={page}
                onClick={() => onPageChange(page as number)}
                className={`w-9 h-9 items-center justify-center border rounded cursor-pointer hidden sm:flex ${
                  currentPage === page
                    ? "bg-brand text-white border-brand"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                {page}
              </button>
            );
          });
        })()}

        <button 
          aria-label="Next page"
          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight className="w-4 h-4 text-gray-600" />
        </button>
        <button 
          aria-label="Last page"
          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(totalPages)}
        >
          <ChevronsRight className="w-4 h-4 text-gray-600" />
        </button>
      </div>

      {/* Right: Items per page selector */}
      {onItemsPerPageChange && <div className="flex items-center gap-2 order-2 sm:order-3">
        <Select value={itemsPerPage.toString()} onValueChange={(value) => onItemsPerPageChange(Number(value))}>
          <SelectTrigger aria-label="Rows per page" className="w-32 h-9 border-gray-200 cursor-pointer">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7" className="cursor-pointer">7 / page</SelectItem>
            <SelectItem value="10" className="cursor-pointer">10 / page</SelectItem>
            <SelectItem value="20" className="cursor-pointer">20 / page</SelectItem>
            <SelectItem value="50" className="cursor-pointer">50 / page</SelectItem>
          </SelectContent>
        </Select>
      </div>}
    </div>
  );
}