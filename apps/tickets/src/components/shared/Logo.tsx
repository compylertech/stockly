import { cn } from "../../lib/utils";

export function Logo({ className, withWordmark = false }: { className?: string; withWordmark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
        <span className="font-display text-[15px] font-bold leading-none text-primary-foreground">T</span>
      </div>
      {withWordmark && (
        <span className="font-display text-[17px] font-semibold leading-none tracking-tight text-foreground">
          Ticketly
        </span>
      )}
    </div>
  );
}
