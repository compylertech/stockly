import { useRef, useState } from "react";
import { CheckCircle2, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import { Label } from "../../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";

const MAX_JOB_CARD_BYTES = 10 * 1024 * 1024;

// Requested by the client: every resolution must record why it happened (cause
// code), what was found, what was done, and what happens next.
export const CAUSE_CODES = [
  "Faulty Hardware",
  "Confirmed Software Fault",
  "Insufficient System Maintenance",
  "Outside Scope Other Vendor Fault",
  "No Fault - Working as Designed",
  "Power Failure",
] as const;

export interface ResolutionDetails {
  causeCode: string;
  summary: string;
  actionPerformed: string;
  wayForward: string;
  partsReplaced: string[];
  jobCard?: File;
}

const EMPTY = { causeCode: "", summary: "", actionPerformed: "", wayForward: "" };

/** Formats the structured resolution details into one note (posted as a pinned internal comment). */
export function formatResolutionNote(d: ResolutionDetails): string {
  const parts = d.partsReplaced.map((p) => p.trim()).filter(Boolean);
  return [
    `Cause code: ${d.causeCode}`,
    "",
    "Summary of findings:",
    d.summary.trim(),
    "",
    "Action performed:",
    d.actionPerformed.trim(),
    "",
    "List of parts replaced:",
    parts.length > 0 ? parts.map((p) => `- ${p}`).join("\n") : "None",
    "",
    "Way forward/Recommendation:",
    d.wayForward.trim(),
  ].join("\n");
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function ResolveDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: (details: ResolutionDetails) => void;
}) {
  const [form, setForm] = useState({ ...EMPTY });
  const [partsReplaced, setPartsReplaced] = useState<string[]>([""]);
  const [jobCard, setJobCard] = useState<File | null>(null);
  const [jobCardPreview, setJobCardPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof EMPTY>) => setForm((s) => ({ ...s, ...p }));

  function setPart(index: number, value: string) {
    setPartsReplaced((items) => items.map((p, i) => (i === index ? value : p)));
  }

  function addPart() {
    setPartsReplaced((items) => [...items, ""]);
  }

  function removePart(index: number) {
    setPartsReplaced((items) => (items.length > 1 ? items.filter((_, i) => i !== index) : [""]));
  }

  function reset() {
    setForm({ ...EMPTY });
    setPartsReplaced([""]);
    if (jobCardPreview) URL.revokeObjectURL(jobCardPreview);
    setJobCard(null);
    setJobCardPreview(null);
  }

  function removeJobCard() {
    if (jobCardPreview) URL.revokeObjectURL(jobCardPreview);
    setJobCard(null);
    setJobCardPreview(null);
  }

  function pickJobCard(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Job Card must be an image file.");
      return;
    }
    if (file.size > MAX_JOB_CARD_BYTES) {
      toast.error("Job Card image is over 10MB.");
      return;
    }
    if (jobCardPreview) URL.revokeObjectURL(jobCardPreview);
    setJobCard(file);
    setJobCardPreview(URL.createObjectURL(file));
  }

  const canConfirm = Boolean(
    form.causeCode && form.summary.trim() && form.actionPerformed.trim() && form.wayForward.trim(),
  );

  function confirm() {
    if (!canConfirm) return;
    onConfirm({ ...form, partsReplaced, jobCard: jobCard ?? undefined });
    reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Mark ticket as resolved?</DialogTitle>
          <DialogDescription>
            This sets the status to <strong className="text-foreground">Resolved</strong> and
            notifies the requester. You can still reopen it later.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <Field label="Cause code *">
            <Select
              value={form.causeCode || undefined}
              onValueChange={(v) => set({ causeCode: v })}
            >
              <SelectTrigger className="h-11 rounded-md border-border bg-card">
                <SelectValue placeholder="Select a cause code" />
              </SelectTrigger>
              <SelectContent>
                {CAUSE_CODES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Summary of findings *">
            <Textarea
              rows={3}
              value={form.summary}
              onChange={(e) => set({ summary: e.target.value })}
              placeholder="What did you find when investigating this issue?"
              className="resize-none rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Action performed *">
            <Textarea
              rows={3}
              value={form.actionPerformed}
              onChange={(e) => set({ actionPerformed: e.target.value })}
              placeholder="What did you do to resolve it?"
              className="resize-none rounded-md border-border bg-card"
            />
          </Field>
          <Field label="List of parts replaced">
            <div className="space-y-2">
              {partsReplaced.map((part, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={part}
                    onChange={(e) => setPart(i, e.target.value)}
                    placeholder="e.g. Receipt printer thermal head"
                    className="h-10 rounded-md border-border bg-card"
                  />
                  <button
                    type="button"
                    onClick={() => removePart(i)}
                    disabled={partsReplaced.length === 1 && !part}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                    aria-label="Remove part"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addPart}
                className="gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Add part
              </Button>
            </div>
          </Field>
          <Field label="Way forward/Recommendation *">
            <Textarea
              rows={3}
              value={form.wayForward}
              onChange={(e) => set({ wayForward: e.target.value })}
              placeholder="Any follow-up, monitoring, or recommendation for the client?"
              className="resize-none rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Job Card">
            {jobCardPreview ? (
              <div className="relative h-32 w-full overflow-hidden rounded-md border border-border bg-[#F8FAFC]">
                <img src={jobCardPreview} alt="Job Card" className="h-full w-full object-contain" />
                <button
                  type="button"
                  onClick={removeJobCard}
                  className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label="Remove job card image"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-border bg-card p-6 text-center transition-colors hover:border-[#CBD5E1]"
              >
                <Upload className="h-5 w-5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  Upload a photo of the signed job card
                </span>
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pickJobCard(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            variant="ghost"
            style={{ backgroundColor: "#C00", color: "#FFFFFF" }}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={!canConfirm}
            style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
            className="gap-1.5 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" /> Confirm resolve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
