import { useState } from "react";
import { Button, Checkbox, Input, Pill, Select, Td, Th } from "../../components/ui";
import { useRun } from "../../components/useRun";
import { ADJUST_TYPE, PERMISSIONS, type MoveType } from "../../lib/domain";
import { useWs } from "../../lib/store";

export function MovementRules() {
  const { s, can, L } = useWs();
  const readOnly = !can("settings.manage");
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Decide which movements need a reason and when a second person must approve. Rules apply to new movements only.
      </p>
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead className="bg-[#FCFCFD]">
            <tr>
              <Th>Movement</Th>
              <Th>Direction</Th>
              <Th>Who can record it</Th>
              <Th>Reason</Th>
              <Th>Approval</Th>
              <Th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {s.cfg.moveTypes.map((t) => (
              <Rule key={t.key} type={t} readOnly={readOnly} />
            ))}
            <tr>
              <Td className="font-medium">{ADJUST_TYPE.label}</Td>
              <Td className="text-muted-foreground">From stock counts</Td>
              <Td className="text-muted-foreground">{PERMISSIONS[ADJUST_TYPE.perm]}</Td>
              <Td>Automatic</Td>
              <Td>
                <Pill tone="info">Always</Pill>
              </Td>
              <Td />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Engine rules no setting can switch off: balances only change through posted movements, stock can't go negative, references can't be posted twice, nobody
        approves their own request, and {L.reusable.toLowerCase()} write-offs always need approval.
      </p>
    </div>
  );
}

type Mode = "none" | "always" | "above";
const modeOf = (t: MoveType): Mode => (t.approval === "always" ? "always" : t.approval ? "above" : "none");
const limitOf = (t: MoveType) => (typeof t.approval === "object" ? String(t.approval.above) : "100");

function Rule({ type, readOnly }: { type: MoveType; readOnly: boolean }) {
  const { a, L } = useWs();
  const run = useRun();
  const [label, setLabel] = useState(type.label);
  const [mode, setMode] = useState(modeOf(type));
  const [limit, setLimit] = useState(limitOf(type));
  const [reason, setReason] = useState(!!type.reason);
  const changed = label !== type.label || reason !== !!type.reason || mode !== modeOf(type) || (mode === "above" && limit !== limitOf(type));

  return (
    <tr>
      <Td>
        <Input aria-label={`${type.label} label`} disabled={readOnly} value={label} onChange={(e) => setLabel(e.target.value)} className="h-9 min-w-[180px]" />
      </Td>
      <Td className="whitespace-nowrap text-muted-foreground">
        {type.from && type.to ? `${L.location} → ${L.location}` : type.to ? "Into stock" : "Out of stock"}
      </Td>
      <Td className="text-muted-foreground">{PERMISSIONS[type.perm]}</Td>
      <Td>
        <label className="flex items-center gap-2 whitespace-nowrap">
          <Checkbox disabled={readOnly} checked={reason} onChange={(e) => setReason(e.target.checked)} />
          Required
        </label>
      </Td>
      <Td>
        <div className="flex items-center gap-2">
          <Select aria-label={`${type.label} approval`} disabled={readOnly} value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="h-9 w-40">
            <option value="none">Not needed</option>
            <option value="always">Always</option>
            <option value="above">Above a quantity</option>
          </Select>
          {mode === "above" && (
            <Input
              aria-label={`${type.label} approval limit`}
              disabled={readOnly}
              type="number"
              min="1"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="h-9 w-24 text-right"
            />
          )}
        </div>
      </Td>
      <Td right>
        {!readOnly && changed && (
          <Button
            size="sm"
            onClick={async () =>
              run(
                await a.updateMoveType(type.key, { label, reason, approval: mode === "none" ? null : mode === "always" ? "always" : { above: Number(limit) } }),
              )
            }
          >
            Save
          </Button>
        )}
      </Td>
    </tr>
  );
}
