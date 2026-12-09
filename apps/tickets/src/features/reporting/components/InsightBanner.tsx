import { Link } from "../../../compat/router";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Button } from "../../../components/ui/button";

export function InsightBanner({
  netBacklog,
  topCategory,
}: {
  netBacklog: number;
  topCategory: string | null;
}) {
  const Icon = netBacklog > 0 ? TrendingUp : netBacklog < 0 ? TrendingDown : Minus;
  const headline =
    netBacklog > 0
      ? `Backlog increased by ${netBacklog} ticket${netBacklog === 1 ? "" : "s"} this period.`
      : netBacklog < 0
        ? `Backlog decreased by ${Math.abs(netBacklog)} ticket${netBacklog === -1 ? "" : "s"} this period.`
        : "Backlog held steady this period.";

  return (
    <div className="flex flex-col items-start justify-between gap-4 rounded-[14px] border border-primary/20 bg-primary/5 p-5 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-medium text-foreground">{headline}</div>
          {topCategory && (
            <div className="mt-0.5 text-xs text-muted-foreground">
              Most unresolved tickets are in{" "}
              <span className="font-medium text-foreground">{topCategory}</span>.
            </div>
          )}
        </div>
      </div>
      <Button asChild size="sm" className="h-9 shrink-0 rounded-md px-4">
        <Link to="/app/ticket-management">Review backlog</Link>
      </Button>
    </div>
  );
}
