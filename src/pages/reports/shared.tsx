import { type ReactNode } from "react";
import { type Bucket, type PersonStats, type Range } from "../../lib/metrics";
import { cx } from "../../components/ui";

/** The filters every report tab reads. */
export interface Filters {
  range: Range;
  buckets: Bucket[];
  dept: string;
  prevLabel: string;
  /** Everyone's activity, or only the signed-in person's without oversight rights. */
  people: PersonStats[];
  /** May see every person and every audit entry. */
  oversight: boolean;
}

export function Card({
  title,
  sub,
  legend,
  children,
  className,
}: {
  title: string;
  sub?: ReactNode;
  legend?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cx("card-elevated min-w-0 p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base">{title}</h3>
          {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
        </div>
        {legend}
      </div>
      {children}
    </section>
  );
}
