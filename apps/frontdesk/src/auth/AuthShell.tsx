import { Globe } from "lucide-react";
import type { ReactNode } from "react";
import { AppSwitcher } from "@stockly/ui";
import { Logo } from "../ui";

const TILES: [string, string][] = [
  ["Arrive", "Check-in"],
  ["Stay", "Rooms"],
  ["Depart", "Check-out"],
];

/** Frontdesk's own sign-in layout: the form on the left, the brand on the right, as Stockly's has it. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col bg-card px-6 py-8 sm:px-8 lg:px-16">
        <header className="flex items-center justify-between">
          <Logo wordmark />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">Reservations &amp; front desk</span>
            <AppSwitcher />
          </div>
        </header>
        <main className="flex flex-1 items-center py-10">
          <div className="w-full max-w-[460px]">{children}</div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Frontdesk</span>
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> EN-GB · Africa/Accra
          </span>
        </footer>
      </div>
      <aside aria-label="About Frontdesk" className="relative hidden overflow-hidden bg-primary lg:block">
        <svg className="absolute inset-0 h-full w-full opacity-[0.08]" aria-hidden>
          <defs>
            <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
        <div className="relative flex h-full flex-col justify-between p-16 text-primary-foreground">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-primary-foreground/70">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Reservations &amp; front desk
          </div>
          <div className="space-y-8">
            <h2 className="font-display text-5xl leading-[1.05] xl:text-6xl">
              Every guest,
              <br />
              in their room.
              <br />
              <span className="italic text-primary-foreground/70">Welcomed well.</span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-primary-foreground/80">
              Today's arrivals and departures, every room's status, and the calendar of stays, in one place at the desk.
            </p>
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-primary-foreground/15 bg-primary-foreground/10">
              {TILES.map(([value, label]) => (
                <div key={value} className="bg-primary p-4">
                  <div className="font-display text-2xl">{value}</div>
                  <div className="mt-1 text-[11px] uppercase tracking-wider text-primary-foreground/70">{label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="text-xs text-primary-foreground/70">One account for every app your organisation has.</div>
        </div>
      </aside>
    </div>
  );
}
