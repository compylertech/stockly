// A placeholder: it proves the shell can host a second app. Nothing is sold here yet.
import { ShoppingCart } from "lucide-react";
import { useEffect } from "react";
import type { RemoteProps } from "@stockly/contracts";
import { AppSwitcher } from "@stockly/ui";
import { OfflineTrial } from "./OfflineTrial";
import "./styles.css";

const PLANNED = ["Orders and payments", "Receipts and till close", "Selling while offline", "Import from the current hotel POS"];

export default function PosApp({ suite }: RemoteProps) {
  useEffect(() => {
    document.title = "POS · Stockly";
  }, []);

  return (
    <div data-app="pos">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
        <h1 className="font-display text-lg text-foreground">POS</h1>
        <AppSwitcher suite={suite} />
      </header>
      <main className="px-4 py-10 sm:px-6">
        <div className="card-elevated mx-auto max-w-lg p-8">
          <ShoppingCart className="h-8 w-8 text-primary" aria-hidden />
          <h2 className="font-display mt-4 text-2xl">POS isn't built yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            This screen holds its place in the suite. No real sales can be recorded and no stock changes from here.
          </p>
          <h3 className="eyebrow mt-6">Planned</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {PLANNED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <OfflineTrial />
      </main>
    </div>
  );
}
