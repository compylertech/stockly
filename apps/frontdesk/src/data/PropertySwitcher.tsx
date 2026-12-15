// The card at the top of Frontdesk's sidebar: the property the desk is working in, and, where the organisation has more than one, a menu to switch.
import { ChevronsUpDown, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "../proto/components/ui/dropdown-menu";
import { useProperty } from "./frontdesk";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

export function PropertySwitcher({ collapsed, organisation }: { collapsed: boolean; organisation: string }) {
  const { properties, current, choose } = useProperty();
  const name = current?.name ?? organisation;
  const mark = <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[11px] font-medium text-primary-ink">{initials(name)}</span>;
  const card = (
    <>
      {mark}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13px] font-medium text-foreground">{name}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{current ? current.kind : "Hotel Management"}</span>
      </span>
    </>
  );
  const many = properties.length > 1;

  if (collapsed) return <div className="flex justify-center pt-3" title={name}>{mark}</div>;
  if (!many) return <div className="mx-3 mt-3 flex items-center gap-2.5 rounded-lg border border-border bg-[#FCFCFD] px-2.5 py-2">{card}</div>;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Switch property" className="mx-3 mt-3 flex w-[calc(100%-1.5rem)] cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-[#FCFCFD] px-2.5 py-2 hover:bg-muted">
          {card}
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Properties</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {properties.map((p) => (
          <DropdownMenuItem key={p.id} className="cursor-pointer justify-between" onClick={() => choose(p.id)}>
            <span className="min-w-0">
              <span className="block truncate">{p.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{p.kind}</span>
            </span>
            {p.id === current?.id && <Check className="h-4 w-4 shrink-0 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
