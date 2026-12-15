// The suite's building blocks (Stockly's own), and the one mark that is Frontdesk's.
export { Avatar, Button, Checkbox, ChoiceCard, Dialog, Empty, Field, FormError, Input, Notice, OrgMark, Pager, Pill, Section, Select, StatCard, Tabs, Td, Th, cx, usePaged, type Tone } from "@stockly/ui";

export function Logo({ wordmark = false }: { wordmark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
        <span className="font-display text-[15px] font-bold leading-none text-primary-foreground">F</span>
      </div>
      {wordmark && <span className="font-display text-[17px] leading-none text-foreground">Frontdesk</span>}
    </div>
  );
}
