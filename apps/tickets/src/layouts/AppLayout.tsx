import { type ReactNode, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppLayout({ children, title, eyebrow }: { children: ReactNode; title?: string; eyebrow?: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar
        collapsed={collapsed}
        onToggle={setCollapsed}
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar title={title} eyebrow={eyebrow} onMenuClick={() => setMobileNavOpen(true)} />
        <main className="flex-1 px-6 pb-16 pt-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
