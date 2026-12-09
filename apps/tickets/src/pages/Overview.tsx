import { Plus } from "lucide-react";
import { getRouteApi } from "../compat/router";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { isClientUser } from "../lib/roles";
import { LogTicketDialog } from "../features/tickets";
import {
  StatCards, RecentCases, TodaysPulse, InFlightTickets, ClientOverview, useMyRequests,
} from "../features/dashboard";

const appRoute = getRouteApi("/app");

export function OverviewPage() {
  const { user } = appRoute.useRouteContext();
  const greetingName = user.firstName || user.email || "there";

  if (isClientUser(user.defaultRole)) {
    return <ClientOverviewPage greetingName={greetingName} />;
  }

  return <StaffOverviewPage greetingName={greetingName} />;
}

function ClientOverviewPage({ greetingName }: { greetingName: string }) {
  const { data: requests = [], isLoading } = useMyRequests();
  return (
    <AppLayout eyebrow="Support" title={`Hello, ${greetingName}`}>
      <ClientOverview requests={requests} isLoading={isLoading} />
    </AppLayout>
  );
}

function StaffOverviewPage({ greetingName }: { greetingName: string }) {

  return (
    <AppLayout eyebrow="Today" title={`Hello, ${greetingName}`}>
      <div className="space-y-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="max-w-xl text-sm text-muted-foreground">
            Here's where things stand across your queue this morning.
            {/* <span className="text-foreground"> {openCount} tickets need triage</span> before noon. */}
          </p>
          <LogTicketDialog
            trigger={
              <Button className="h-10 gap-2 rounded-md px-4 text-sm bg-success hover:bg-success/90">
                <Plus className="h-4 w-4" /> Log Ticket
              </Button>
            }
          />
        </div>

        <StatCards />

        <div className="grid grid-cols-1 gap-10 xl:grid-cols-[1.7fr_1fr]">
          <RecentCases />
          <TodaysPulse />
        </div>

        <InFlightTickets />
      </div>
    </AppLayout>
  );
}
