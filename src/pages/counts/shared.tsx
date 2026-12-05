import { ClipboardCheck, EyeOff, Save } from "lucide-react";
import { Button, cx } from "../../components/ui";
import { type Count } from "../../lib/domain";

/** Drafts store lines not yet entered as NaN, which comes back from storage as null. */
export const entered = (draft?: Count) => (draft?.lines ?? []).filter((l) => Number.isFinite(l.cnt));

export function SheetFooter({ onDraft, disabled, submitLabel = "Submit count" }: { onDraft: () => void; disabled: boolean; submitLabel?: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 pt-2">
      <Button variant="outline" onClick={onDraft} disabled={disabled}>
        <Save className="h-4 w-4" /> Save draft
      </Button>
      <Button type="submit" disabled={disabled}>
        <ClipboardCheck className="h-4 w-4" /> {submitLabel}
      </Button>
    </div>
  );
}

export function BlindToggle({ blind, onChange }: { blind: boolean; onChange: (blind: boolean) => void }) {
  return (
    <label
      className={cx(
        "flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-primary",
        blind ? "border-primary bg-primary-soft text-primary-ink" : "border-border bg-white text-secondary-foreground",
      )}
    >
      <input type="checkbox" className="sr-only" checked={blind} onChange={(e) => onChange(e.target.checked)} />
      <EyeOff className="h-4 w-4" /> Blind count
    </label>
  );
}
