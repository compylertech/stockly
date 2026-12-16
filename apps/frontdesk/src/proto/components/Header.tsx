// @ts-nocheck
import { hidden } from "../../compat/unfinished";
import { AppSwitcher } from "@stockly/ui";
import { useIdentity } from "../../compat/identity";
import { Search, Settings, Bell, ChevronDown, Menu, User, LogOut, HelpCircle, Shield, Globe, Check } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Input } from "./ui/input";
import { useNavigate } from "../../compat/router";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "./ui/dropdown-menu";

interface HeaderProps {
  title: string;
  onToggleSidebar: () => void;
}

export function Header({ title, onToggleSidebar }: HeaderProps) {
  const who = useIdentity();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 h-14 bg-background/85 backdrop-blur border-b border-border px-4 sm:px-6 lg:px-10">
      <div className="h-full flex items-center justify-between gap-8">
        {/* Page Title with Menu */}
        <div className="flex items-center gap-3">
          <button 
            className="p-2 hover:bg-muted rounded-md transition-colors cursor-pointer"
            onClick={onToggleSidebar}
          >
            <Menu className="w-5 h-5 text-muted-foreground" />
          </button>
          <h1 className="font-display text-lg leading-tight text-foreground whitespace-nowrap">{title}</h1>
        </div>

        {/* Search Bar */}
        <div className="flex-1 max-w-md relative hidden md:block">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            type="text" 
            placeholder="Search..." 
            className="pl-10 bg-card border-border h-9"
          />
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-3">
          <AppSwitcher />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors cursor-pointer">
                <Globe className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Select Language</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer justify-between">
                <span>English</span>
                <Check className="w-4 h-4 text-primary" />
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <span>Español</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <span>Français</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <span>Deutsch</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <span>中文</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer">
                <span>日本語</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors cursor-pointer relative">
                <Bell className="w-4 h-4" />
                <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-danger rounded-full"></span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer flex-col items-start py-3">
                <div className="text-sm">New booking received</div>
                <div className="text-xs text-muted-foreground">Room 305 - 2 nights</div>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer flex-col items-start py-3">
                <div className="text-sm">Housekeeping request</div>
                <div className="text-xs text-muted-foreground">Room 212 needs cleaning</div>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer flex-col items-start py-3">
                <div className="text-sm">Staff shift reminder</div>
                <div className="text-xs text-muted-foreground">Tomorrow at 9:00 AM</div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 hover:bg-muted rounded-md pl-1.5 pr-2.5 py-1 transition-colors cursor-pointer">
                <Avatar className="w-6 h-6">
                  <AvatarImage src="" />
                  <AvatarFallback className="bg-primary-soft text-primary-ink text-xs">{who.initials}</AvatarFallback>
                </Avatar>
                <span className="text-sm text-foreground hidden sm:inline">{who.name}</span>
                <ChevronDown className="w-4 h-4 text-muted-foreground hidden sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span>{who.name}</span>
                  <span className="text-xs text-muted-foreground">{who.role}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {!hidden("/account-settings") && (
              <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/account-settings')}>
                <User className="w-4 h-4 mr-2" />
                My Profile
              </DropdownMenuItem>
              )}
              {!hidden("/organisation-settings") && (
              <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/organisation-settings')}>
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => who.signOut()}>
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}