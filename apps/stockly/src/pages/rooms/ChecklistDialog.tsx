import { Check, X } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, Field, FormError, Input, Select, Td, Th, cx } from "../../components/ui";
import { lineGaps, type InspectionLine, type Space } from "../../lib/domain";
import { useWs } from "../../lib/store";

function Toggle({ on, label, disabled, onClick }: { on: boolean; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      className={cx(
        "inline-flex h-8 w-8 items-center justify-center rounded-md border disabled:opacity-60",
        on ? "border-[#ABEFC6] bg-[#ECFDF3] text-success" : "border-[#FECDCA] bg-[#FEF3F2] text-danger",
      )}
    >
      {on ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
    </button>
  );
}

export function ChecklistDialog({ space, onClose }: { space: Space; onClose: () => void }) {
  const { s, a, can, toast, L } = useWs();
  const maySubmit = can("checklist.submit") && !space.archived;
  const template = s.cfg.checklistTemplates.find((t) => t.key === space.template);
  const [type, setType] = useState(s.cfg.checklistTypes[0]);
  const [lines, setLines] = useState<InspectionLine[]>(() =>
    (template?.lines ?? []).map((l) => ({ n: l.n, e: l.e, f: l.e, w: true, i: true, intact: true, note: "" })),
  );
  const [error, setError] = useState("");
  const set = (index: number, patch: Partial<InspectionLine>) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const findings = lines.reduce((n, l) => n + lineGaps(l).length, 0);

  return (
    <Dialog
      open
      wide="xl"
      onClose={onClose}
      title={`${space.name} checklist`}
      description={
        maySubmit ? "Count what you actually find. Each gap becomes its own finding." : `View only. Your role can't submit ${L.checklists.toLowerCase()}.`
      }
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.submitChecklist(space.id, type, lines);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="mb-4 max-w-xs">
          <Field label={`${L.checklist} type`} htmlFor="check-type">
            <Select id="check-type" value={type} disabled={!maySubmit} onChange={(e) => setType(e.target.value)}>
              {s.cfg.checklistTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div tabIndex={0} className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[600px]">
            <thead className="bg-[#FCFCFD]">
              <tr>
                {["Item", "Expected", "Found", "Working", "Intact", "Installed", "Note"].map((h) => (
                  <Th key={h} className="!px-2" right={h === "Expected" || h === "Found"}>
                    {h}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.map((line, i) => (
                <tr key={line.n} className={cx(lineGaps(line).length > 0 && "bg-[#FEF3F2]/50")}>
                  <Td className="whitespace-nowrap !px-2 font-medium">{line.n}</Td>
                  <Td right className="!px-2 text-muted-foreground">
                    {line.e}
                  </Td>
                  <Td right className="!px-2">
                    <Input
                      aria-label={`${line.n} found`}
                      type="number"
                      min="0"
                      step="1"
                      value={line.f}
                      disabled={!maySubmit}
                      onChange={(e) => set(i, { f: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      className="ml-auto h-8 !w-16 text-right"
                    />
                  </Td>
                  <Td className="!px-2">
                    <Toggle on={line.w} label={`${line.n} working`} disabled={!maySubmit} onClick={() => set(i, { w: !line.w })} />
                  </Td>
                  <Td className="!px-2">
                    <Toggle
                      on={line.intact !== false}
                      label={`${line.n} intact`}
                      disabled={!maySubmit}
                      onClick={() => set(i, { intact: line.intact === false })}
                    />
                  </Td>
                  <Td className="!px-2">
                    <Toggle on={line.i} label={`${line.n} installed`} disabled={!maySubmit} onClick={() => set(i, { i: !line.i })} />
                  </Td>
                  <Td className="!px-2">
                    <Input
                      aria-label={`${line.n} note`}
                      value={line.note}
                      disabled={!maySubmit}
                      onChange={(e) => set(i, { note: e.target.value })}
                      className="h-8 min-w-[110px] text-xs"
                      placeholder="Optional"
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <FormError>{error}</FormError>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className={findings ? "text-sm text-danger" : "text-sm text-muted-foreground"}>
            {maySubmit ? (findings ? `${findings} finding${findings > 1 ? "s" : ""} will be raised` : "Everything present and working") : ""}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {maySubmit && <Button type="submit">Submit {L.checklist.toLowerCase()}</Button>}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
