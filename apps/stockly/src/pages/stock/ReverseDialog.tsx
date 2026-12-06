import { useState } from "react";
import { Button, Dialog, Field, FormError, Input, Notice } from "../../components/ui";
import { countedSince, fdt, fq, itemById, locationName, moveType, spaceName, userName, type Move } from "../../lib/domain";
import { useWs } from "../../lib/store";

/** Ask to cancel a wrong ledger entry. Mount it only while open. */
export function ReverseDialog({ move, onClose }: { move: Move; onClose: () => void }) {
  const { s, a, toast } = useWs();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const item = itemById(s, move.item)!;
  const counted = countedSince(s, move);
  const path = `${locationName(s, move.from)} → ${move.space ? spaceName(s, move.space) : locationName(s, move.to)}`;

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Reverse #${move.no}`}
      description="The entry stays in the ledger. An opposite one cancels it once someone else approves."
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          // The demo answers at once; the server's answer is waited for.
          const result = await a.reverseMove(move.id, reason);
          setBusy(false);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          onClose();
        }}
      >
        <div className="rounded-lg border border-border bg-[#FCFCFD] p-3 text-sm">
          <div className="font-medium">
            {moveType(s, move.type).label} · {fq(move.qty)} {item.unit} {item.name}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {path} · {userName(s, move.actor)} · {fdt(move.ts)}
            {move.ref ? ` · ${move.ref}` : ""}
          </div>
        </div>
        {counted && (
          <Notice>This stock was counted afterwards ({counted.no}). If that count already corrected the mistake, reversing would correct it twice.</Notice>
        )}
        <Field label="What was wrong" htmlFor="reverse-reason" hint="Then record the correct entry as usual.">
          <Input
            id="reverse-reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError("");
            }}
          />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Send for approval
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
