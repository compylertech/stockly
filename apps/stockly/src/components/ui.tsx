export { cx, OrgMark, Avatar, Pill, Button, Field, Input, Select, Checkbox, FormError, Dialog, Section, StatCard, Notice, Empty, Tabs, Th, Td, usePaged, Pager, ChoiceCard, type Tone } from "@stockly/ui";

export function Logo({ wordmark = false }: { wordmark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
        <span className="font-display text-[15px] font-bold leading-none text-primary-foreground">S</span>
      </div>
      {wordmark && <span className="font-display text-[17px] leading-none text-foreground">Stockly</span>}
    </div>
  );
}
