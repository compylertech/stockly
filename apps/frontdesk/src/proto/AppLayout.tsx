// @ts-nocheck
import { hidden } from "../compat/unfinished";
import { useIdentity } from "../compat/identity";
import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "./../compat/router";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { Button } from "./components/ui/button";
import { Calendar, Download, Plus, CalendarPlus, ChevronDown } from "lucide-react";
import AddPaymentModal from "./components/AddPaymentModal";
import AddInvoiceModal from "./components/AddInvoiceModal";
import ReportDropdown from "./imports/Dropdown-2249-7936";
import CreateTaskModal from "./components/CreateTaskModal";

// Helper function to get page title from route
const getPageTitle = (pathname: string): string => {
  const routes: { [key: string]: string } = {
    "/": "Dashboard",
    "/front-desk": "Front Desk",
    "/bookings": "Bookings",
    "/guests": "Guests",
    "/loyalty-programs": "Loyalty Programs",
    "/room-status": "Room Status and Availability",
    "/room-assignments": "Room Assignments",
    "/housekeeping": "Housekeeping",
    "/tasks-maintenance": "Tasks & Maintenance",
    "/staff": "Staff",
    "/attendance": "Attendance",
    "/shift-scheduling": "Shift Scheduling",
    "/channels": "Channels",
    "/reviews": "Reviews",
    "/revenue-overview": "Revenue Overview",
    "/payments-invoices": "Payments & Invoices",
    "/reports": "Reports",
    "/add-new-booking": "Add New Booking",
    "/account-settings": "Account Settings",
    "/organisation-settings": "Organisation Settings",
    "/inventory-management": "Inventory Management",
    "/pos-terminal": "POS Terminal",
  };
  const detail = [["/room/", "Room Details"], ["/booking/", "Booking Details"], ["/guest/", "Guest Details"], ["/loyalty-program/", "Loyalty Program"], ["/add-new-room", "Add New Room"], ["/add-new-program", "Add New Program"]].find(([prefix]) => pathname.startsWith(prefix));
  return routes[pathname] || (detail && detail[1]) || "Dashboard";
};

export default function AppLayout() {
  const who = useIdentity();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [isAddShiftOpen, setIsAddShiftOpen] = useState(false);
  const [isReportDropdownOpen, setIsReportDropdownOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState('Select report');
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const currentPageTitle = getPageTitle(location.pathname);

  const toggleSidebar = () => {
    // On mobile, toggle the mobile sidebar open/close
    // On desktop, toggle the collapsed state
    const isMobile = window.innerWidth < 768; // md breakpoint
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen);
    } else {
      setIsSidebarCollapsed(!isSidebarCollapsed);
    }
  };

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
  };

  const handleSelectReport = (report: string) => {
    setSelectedReport(report);
    setIsReportDropdownOpen(false);
  };

  // Get page header content based on current route
  const getPageHeader = () => {
    switch (location.pathname) {
      case "/":
        return {
          title: "ESP Hotel Dashboard",
          subtitle: `Welcome ${who.firstName}! 👋`,
          actions: (
            <>
              <Button variant="outline" className="cursor-pointer h-9">
                <Calendar className="w-4 h-4 mr-2" />
                Select Date
              </Button>
              <Button variant="outline" className="cursor-pointer h-9">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Button 
                variant="outline" 
                className="cursor-pointer h-9 border-brand text-brand hover:bg-brand/10"
                onClick={() => setIsCreateTaskModalOpen(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
              <Button 
                className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
                onClick={() => navigate('/add-new-booking')}
              >
                <CalendarPlus className="w-4 h-4 mr-2" />
                Add New Booking
              </Button>
            </>
          ),
        };
      case "/front-desk":
        return {
          title: "Front Desk",
          subtitle: "Manage guest reservations, availability, and cancellations for smooth booking process.",
          actions: (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => navigate('/add-new-booking')}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Booking
            </Button>
          ),
        };
      case "/bookings":
        return {
          title: "Bookings",
          subtitle: "View and manage all hotel bookings",
          actions: (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => navigate('/add-new-booking')}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Booking
            </Button>
          ),
        };
      case "/guests":
        return {
          title: "Guests",
          subtitle: "Track guest information, preferences, and history for personalized service delivery.",
          actions: (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => navigate('/add-new-booking')}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Booking
            </Button>
          ),
        };
      case "/loyalty-programs":
        return {
          title: "Loyalty Programs",
          subtitle: "Manage your hotel's loyalty programs and rewards with ease",
          actions: (
            <Button 
              onClick={() => navigate('/add-new-program')}
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Program
            </Button>
          ),
        };
      case "/room-status":
        return {
          title: "Room Status and Availability",
          subtitle: "Monitor and update room availability, occupancy, and maintenance status seamlessly.",
          actions: hidden("/add-new-room") ? null : (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => navigate('/add-new-room')}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Room
            </Button>
          ),
        };
      case "/room-assignments":
        return {
          title: "Room Assignments",
          subtitle: "Assign rooms to guests",
          actions: null,
        };
      case "/housekeeping":
        return {
          title: "Housekeeping",
          subtitle: "Manage housekeeping tasks and schedules",
          actions: null,
        };
      case "/tasks-maintenance":
        return {
          title: "Tasks & Maintenance",
          subtitle: "Track and manage maintenance tasks",
          actions: null,
        };
      case "/staff":
        return {
          title: "Staff",
          subtitle: "Manage hotel staff information",
          actions: (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => setIsAddStaffOpen(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Staff
            </Button>
          ),
        };
      case "/attendance":
        return {
          title: "Attendance",
          subtitle: "Track staff attendance records",
          actions: null,
        };
      case "/shift-scheduling":
        return {
          title: "Shift Scheduling",
          subtitle: "Manage staff shifts and schedules",
          actions: (
            <Button 
              className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
              onClick={() => setIsAddShiftOpen(true)}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Shift
            </Button>
          ),
        };
      case "/channels":
        return {
          title: "Booking Channels",
          subtitle: "Manage booking channel integrations",
          actions: null,
        };
      case "/reviews":
        return {
          title: "Guest Feedback & Reviews",
          subtitle: "View and respond to guest reviews",
          actions: null,
        };
      case "/revenue-overview":
        return {
          title: "Revenue Overview",
          subtitle: "View revenue statistics and reports",
          actions: null,
        };
      case "/payments-invoices":
        return {
          title: "Payments & Invoices",
          subtitle: "Manage payments and invoices",
          actions: (
            <>
              <AddPaymentModal />
              <AddInvoiceModal />
            </>
          ),
        };
      case "/reports":
        return {
          title: "Reports & Analytics",
          subtitle: "View detailed reports and analytics",
          actions: (
            <div className="relative">
              <Button 
                variant="outline" 
                className="cursor-pointer h-9 text-brand bg-white border-brand hover:bg-gray-50 transition-colors" 
                onClick={() => setIsReportDropdownOpen(!isReportDropdownOpen)}
              >
                {selectedReport}
                <ChevronDown className="w-4 h-4 ml-2 text-brand" />
              </Button>
              {isReportDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsReportDropdownOpen(false)}
                  />
                  <div className="absolute right-0 top-[calc(100%+8px)] w-[200px] z-50">
                    <ReportDropdown onSelect={handleSelectReport} />
                  </div>
                </>
              )}
            </div>
          ),
        };
      case "/add-new-booking":
        return {
          title: "Add New Booking",
          subtitle: "Take a reservation: the dates, the rooms that are free in them, and the guest.",
          actions: (
            <>
              <Button 
                variant="outline"
                className="cursor-pointer h-9"
                onClick={() => {
                  // Reset logic will be handled in the AddNewBooking component
                  window.dispatchEvent(new CustomEvent('reset-booking-form'));
                }}
              >
                Reset
              </Button>
              <Button 
                variant="outline"
                className="cursor-pointer h-9 border-brand text-brand hover:bg-brand/10"
                onClick={() => navigate(-1)}
              >
                Cancel
              </Button>
              <Button 
                className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9"
                onClick={() => {
                  // Save logic will be handled in the AddNewBooking component
                  window.dispatchEvent(new CustomEvent('save-booking-form'));
                }}
              >
                Save
              </Button>
            </>
          ),
        };
      default:
        return {
          title: "ESP Hotel Dashboard",
          subtitle: `Welcome ${who.firstName}! 👋`,
          actions: null,
        };
    }
  };

  const pageHeader = getPageHeader();

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile Sidebar Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={closeMobileSidebar}
        />
      )}

      {/* Left Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={closeMobileSidebar}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <Header title={currentPageTitle} onToggleSidebar={toggleSidebar} />

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          {/* Page Header Section - Same height as sidebar user profile */}
          {!location.pathname.startsWith('/guest/') && 
           !location.pathname.startsWith('/loyalty-program/') && 
           !location.pathname.startsWith('/room-assignments') &&
           !location.pathname.startsWith('/housekeeping') &&
           !location.pathname.startsWith('/tasks-maintenance') &&
           !location.pathname.startsWith('/staff') &&
           !location.pathname.startsWith('/shift-scheduling') &&
           !location.pathname.startsWith('/account-settings') &&
           !location.pathname.startsWith('/organisation-settings') &&
           !location.pathname.startsWith('/booking/') &&
           !location.pathname.startsWith('/room/') &&
           !location.pathname.startsWith('/add-new-room') &&
           !location.pathname.startsWith('/add-new-program') &&
           !location.pathname.startsWith('/inventory-management') &&
           !location.pathname.startsWith('/pos-terminal') && (
            <div className="border-b border-border bg-background px-4 sm:px-6 lg:px-10 min-h-[72px] sm:h-[72px] flex items-center py-4 sm:py-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-0 w-full">
                {/* Left side - Title and Subtitle */}
                <div>
                  <h1 className="font-display text-xl text-foreground">{pageHeader.title}</h1>
                  <p className="text-sm text-muted-foreground">{pageHeader.subtitle}</p>
                </div>

                {/* Right side - Actions */}
                {pageHeader.actions && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                    {pageHeader.actions}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Content Area - Route Content */}
          <Outlet context={{ isAddStaffOpen, setIsAddStaffOpen, isAddShiftOpen, setIsAddShiftOpen, selectedReport }} />
        </main>
      </div>

      {/* Create Task Modal */}
      {isCreateTaskModalOpen && (
        <CreateTaskModal 
          isOpen={isCreateTaskModalOpen}
          onClose={() => setIsCreateTaskModalOpen(false)}
        />
      )}
    </div>
  );
}
