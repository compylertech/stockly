import { Menu } from "lucide-react";
import { AppSwitcher } from "@stockly/ui";
import { NotificationsPanel } from "../features/notifications";
import { TopbarSearch } from "./TopbarSearch";

export function Topbar({
  title, eyebrow, onMenuClick,
}: { title?: string; eyebrow?: string; onMenuClick?: () => void }) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/85 px-6 backdrop-blur lg:px-10">
      <div className="flex min-w-0 items-center gap-4">
        <button type="button" onClick={onMenuClick} className="rounded-md p-2 hover:bg-muted md:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex items-baseline gap-3">
          {title && <h1 className="font-display truncate text-base font-semibold leading-none text-foreground">{title}</h1>}
          {eyebrow && <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</div>}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <TopbarSearch />
        <NotificationsPanel />
        <AppSwitcher />
      </div>
    </header>
  );
}
