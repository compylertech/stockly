import { Hammer } from "lucide-react";
import { Empty } from "../components/ui";
import { type Page } from "../lib/domain";
import { useWs } from "../lib/store";
import { AppLayout, navGroups } from "../layouts/AppLayout";

const PHASE: Partial<Record<Page, string>> = {
  reports: "Reporting (STK-042–049)",
};

/** Stands in for screens from later delivery phases. */
export function NotBuilt({ page }: { page: Page }) {
  const { s, L } = useWs();
  const label = navGroups(L, 0)
    .flatMap((g) => g.items)
    .find((item) => item.page === page)!.label;
  return (
    <AppLayout title={label} eyebrow={s.cfg.name}>
      <div className="card-elevated">
        <Empty title="Not built yet" icon={<Hammer className="h-5 w-5" />}>
          This page arrives in the {PHASE[page]} phase.
        </Empty>
      </div>
    </AppLayout>
  );
}
