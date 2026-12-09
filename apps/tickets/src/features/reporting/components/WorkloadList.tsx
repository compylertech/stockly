import { Link } from "../../../compat/router";
import { Avatar } from "../../../components/shared/Avatar";
import type { TeamRow } from "../hooks/useReportingTeam";

// Many rows of one comparable magnitude read better as a ranked list with inline
// bars than as a chart with a tall category axis — sequential single hue (blue).
const BAR_COLOR = "#2a78d6";

export function WorkloadList({ data }: { data: TeamRow[] }) {
  const withLoad = data.filter((d) => d.openTicketCount > 0);
  if (withLoad.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No open tickets are currently assigned.
      </p>
    );
  }
  const max = Math.max(...withLoad.map((d) => d.openTicketCount));

  return (
    <ul className="space-y-1">
      {withLoad.map((user) => (
        <li key={user.id}>
          <Link
            to="/app/reporting/$userId"
            params={{ userId: user.id }}
            className="flex items-center gap-3 rounded-md px-2 py-2 -mx-2 transition-colors hover:bg-muted/40"
          >
            <Avatar name={user.name} size={28} className="shrink-0 text-[10px]" />
            <span className="w-32 shrink-0 truncate text-sm text-foreground">{user.name}</span>
            <div className="h-2 max-w-55 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${max ? (user.openTicketCount / max) * 100 : 0}%`,
                  backgroundColor: BAR_COLOR,
                }}
              />
            </div>
            <span className="w-6 shrink-0 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
              {user.openTicketCount}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
