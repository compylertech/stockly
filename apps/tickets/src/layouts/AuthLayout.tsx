import type { ReactNode } from "react";
import { Link } from "../compat/router";
import { Globe } from "lucide-react";
import { Logo } from "../components/shared/Logo";

interface AuthLayoutProps {
  children: ReactNode;
  topRight?: ReactNode;
}

export function AuthLayout({ children, topRight }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.05fr]">
      <div className="relative flex flex-col px-8 py-8 lg:px-16">
        <header className="flex items-center justify-between">
          <Link to="/"><Logo withWordmark /></Link>
          <div className="text-sm text-muted-foreground">{topRight}</div>
        </header>

        <main className="flex flex-1 items-center py-12">
          <div className="w-full max-w-[420px]">{children}</div>
        </main>

        <footer className="flex items-center justify-between text-xs text-muted-foreground">
          <span>© 2026 Ticketly</span>
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" /> EN-GB
          </span>
        </footer>
      </div>

      <div className="relative hidden overflow-hidden bg-primary lg:block">
        <div className="absolute inset-0">
          <svg className="absolute inset-0 h-full w-full opacity-[0.08]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M 48 0 L 0 0 0 48" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        <div className="relative flex h-full flex-col justify-between p-16 text-primary-foreground">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-primary-foreground/60">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Help-Desk Operations
          </div>

          <div className="space-y-8">
            <h2 className="font-display text-5xl leading-[1.05] tracking-tight text-primary-foreground xl:text-6xl">
              Every ticket,<br />in its place.<br />
              <span className="italic text-primary-foreground/70">Resolved with care.</span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-primary-foreground/70">
              The calm operating layer for modern support teams — intake, triage and
              resolve customer tickets across channels in one shared workspace.
            </p>

            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-primary-foreground/15 bg-primary-foreground/10">
              {[
                ["6,000+", "Tickets routed"],
                ["98.4%", "On-time SLA"],
                ["42 min", "Avg. resolve"],
              ].map(([v, l]) => (
                <div key={l} className="bg-primary p-4">
                  <div className="font-display text-2xl text-primary-foreground">{v}</div>
                  <div className="mt-1 text-[11px] uppercase tracking-wider text-primary-foreground/60">{l}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-xs text-primary-foreground/50">
            Trusted by support teams.
          </div>
        </div>
      </div>
    </div>
  );
}
