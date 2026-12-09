import type { ComponentType, CSSProperties, ReactNode } from "react";

export interface AttentionItem {
  key: string;
  icon: ComponentType<{ className?: string; style?: CSSProperties }>;
  iconBg: string;
  iconColor: string;
  text: ReactNode;
}

export function TeamAttentionList({
  items,
  emptyText = "Nothing needs the team's attention right now.",
}: {
  items: AttentionItem[];
  emptyText?: string;
}) {
  return items.length === 0 ? (
    <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
  ) : (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 py-3">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: item.iconBg }}
          >
            <item.icon className="h-4 w-4" style={{ color: item.iconColor }} />
          </span>
          <span className="text-sm text-foreground">{item.text}</span>
        </li>
      ))}
    </ul>
  );
}
