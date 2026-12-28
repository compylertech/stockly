import { useMemo, useState } from "react";
import { balances, batchExpiry, canMoveItem, itemLabel, stateNote, fd, fq, locationName, moveType, needsApproval, onHand, activeSpaces, suppliesSpaces } from "../lib/domain";
import { useWs } from "../lib/store";
import { Button, Dialog, Field, FormError, Input, Notice, Select } from "./ui";

interface Props {
  onClose: () => void;
  itemId?: string;
  type?: string;
}

/** The one form for every stock movement. Mount it only while open. */
export function MoveDialog(props: Props) {
  return (
    <Dialog open onClose={props.onClose} title="Record a stock movement" description="Enter what was actually measured. Posted lines can't be edited later.">
      <MoveForm {...props} />
    </Dialog>
  );
}

function MoveForm({ onClose, itemId, type: initialType }: Props) {
  const { s, me, a, toast, L } = useWs();
  const [typeKey, setType] = useState(initialType ?? s.cfg.moveTypes[0].key);
  const [pickedItem, setItem] = useState(itemId ?? "");
  const [pickedFrom, setFrom] = useState("");
  const [pickedTo, setTo] = useState("");
  const [pickedBatch, setBatch] = useState("");
  const [expiry, setExpiry] = useState("");
  const [qtyText, setQty] = useState("");
  const [ref, setRef] = useState("");
  const [reason, setReason] = useState("");
  const [room, setRoom] = useState("");
  const [error, setError] = useState("");
  const [repeat, setRepeat] = useState(false);
  const changed = () => {
    setError("");
    setRepeat(false);
  };

  const type = moveType(s, typeKey);
  const items = s.items.filter((i) => canMoveItem(s, me, i, type));
  const item = items.find((i) => i.id === pickedItem) ?? items[0];
  const map = useMemo(() => balances(s), [s]);
  const sources = item ? [...new Set([...map].filter(([key, qty]) => key.startsWith(item.id + "|") && qty > 0).map(([key]) => key.split("|")[1]))] : [];
  const from = sources.includes(pickedFrom) ? pickedFrom : (sources[0] ?? "");
  const batches = item?.exp
    ? [...map]
        .filter(([key, qty]) => key.startsWith(`${item.id}|${from}|`) && qty > 0)
        .map(([key, qty]) => ({ batch: key.split("|")[2], qty, expiry: batchExpiry(s, key.split("|")[2]) }))
        .sort((x, y) => (x.expiry || "9").localeCompare(y.expiry || "9"))
    : [];
  const batch = batches.some((b) => b.batch === pickedBatch) ? pickedBatch : (batches[0]?.batch ?? "");
  const to = pickedTo || item?.home || s.cfg.locations[0].id;
  const qty = parseFloat(qtyText) || 0;
  const available = (item && type.from && map.get(`${item.id}|${from}|${item.exp ? batch : ""}`)) || 0;
  const total = item ? onHand(s, item.id, map) : 0;
  const pending = needsApproval(type, qty);
  // The server's workspace holds only the person's own role, so it can't name who else approves.
  const approvers = s.cfg.remote ? [] : s.cfg.roles.filter((r) => r.perms.includes("approval.decide")).map((r) => r.label);

  // Only a plain issue can be booked to a room; other types send none.
  const rooms = s.cfg.modules.checklists && suppliesSpaces(type) ? activeSpaces(s) : [];
  const space = rooms.some((r) => r.id === room) ? room : undefined;

  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!item || busy) return;
    setBusy(true);
    // The demo answers at once; the server's answer is waited for.
    const result = await a.postMove({ type: typeKey, item: item.id, qty, from, to, batch, expiry, ref, reason, space, force: repeat });
    setBusy(false);
    if (!result.ok) {
      setError(result.msg);
      setRepeat(!!result.duplicateOf);
      return;
    }
    toast(result.msg);
    onClose();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Field label="What happened" htmlFor="mv-type">
        <Select
          id="mv-type"
          value={typeKey}
          onChange={(e) => {
            setType(e.target.value);
            changed();
          }}
        >
          {s.cfg.moveTypes.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
              {t.approval === "always" ? " · needs approval" : t.approval ? ` · approval above ${t.approval.above}` : ""}
            </option>
          ))}
        </Select>
      </Field>

      {!s.items.length ? (
        <Notice tone="warning">There are no items in the catalogue yet. Add items first, then receive their opening stock.</Notice>
      ) : !item ? (
        <Notice tone="warning">Your role can't record “{type.label.toLowerCase()}”. Switch the type above, or ask your supervisor.</Notice>
      ) : (
        <>
          <Field label="Item" htmlFor="mv-item">
            <Select
              id="mv-item"
              value={item.id}
              onChange={(e) => {
                setItem(e.target.value);
                setFrom("");
                setTo("");
                setBatch("");
                changed();
              }}
            >
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {itemLabel(i)} · {i.dept}
                </option>
              ))}
            </Select>
          </Field>
          {item.track && stateNote(s, type.key) && <Notice>State: {stateNote(s, type.key)}</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            {type.from && (
              <Field label={`From ${L.location.toLowerCase()}`} htmlFor="mv-from">
                <Select
                  id="mv-from"
                  value={from}
                  disabled={!sources.length}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setBatch("");
                    changed();
                  }}
                >
                  {sources.length ? (
                    sources.map((id) => (
                      <option key={id} value={id}>
                        {locationName(s, id)}
                      </option>
                    ))
                  ) : (
                    <option value="">No stock anywhere</option>
                  )}
                </Select>
              </Field>
            )}
            {type.to && (
              <Field label={`To ${L.location.toLowerCase()}`} htmlFor="mv-to">
                <Select id="mv-to" value={to} onChange={(e) => setTo(e.target.value)}>
                  {s.cfg.locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {type.from && item.exp && (
              <Field label="Batch" htmlFor="mv-batch" hint="Soonest expiry first">
                <Select id="mv-batch" value={batch} onChange={(e) => setBatch(e.target.value)}>
                  {batches.map((b) => (
                    <option key={b.batch} value={b.batch}>
                      {b.batch} · {b.expiry ? fd(Date.parse(b.expiry)) : "no expiry"} · {fq(b.qty)} left
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {typeKey === "receive" && item.exp && (
              <Field label="Expiry date of this delivery" htmlFor="mv-expiry">
                <Input id="mv-expiry" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
              </Field>
            )}
            <Field
              label={`Measured quantity (${item.unit})`}
              htmlFor="mv-qty"
              hint={
                <>
                  {type.from ? "Available: " : "On hand: "}
                  <b className="text-foreground">
                    {fq(type.from ? available : total)} {item.unit}
                  </b>
                  {qty > 0 && ` → after: ${fq(type.from ? available - qty : total + qty)} ${item.unit}`}
                </>
              }
            >
              <Input
                id="mv-qty"
                type="number"
                inputMode="decimal"
                step="0.001"
                min="0"
                required
                value={qtyText}
                onChange={(e) => {
                  setQty(e.target.value);
                  changed();
                }}
              />
            </Field>
            <Field label="Reference" htmlFor="mv-ref" hint="GRN, POS day, wash no.">
              <Input
                id="mv-ref"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value);
                  changed();
                }}
                placeholder="e.g. GRN-1007"
              />
            </Field>
          </div>
          {rooms.length > 0 && (
            <Field
              label={`For ${L.space.toLowerCase()} (optional)`}
              htmlFor="mv-room"
              hint={`Books this stock to the ${L.space.toLowerCase()}, e.g. kits placed after checkout`}
            >
              <Select id="mv-room" value={space ?? ""} onChange={(e) => setRoom(e.target.value)}>
                <option value="">Not for a {L.space.toLowerCase()}</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={type.reason ? "Reason (required)" : "Remarks"} htmlFor="mv-reason">
            <Input id="mv-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={type.reason ? "Say what happened" : "Optional"} />
          </Field>
          {(pending || type.approval === "always") && (
            <Notice>
              This goes to an independent reviewer{approvers.length ? ` (${approvers.join(" or ")})` : ""}. Stock won't change until it's approved.
            </Notice>
          )}
          {typeof type.approval === "object" && !pending && (
            <p className="text-xs text-muted-foreground">
              Quantities above {type.approval.above} {item.unit} need a reviewer's approval.
            </p>
          )}
        </>
      )}

      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant={repeat ? "danger" : "primary"} disabled={!item || busy}>
          {repeat ? "Post anyway" : pending || type.approval === "always" ? "Send for approval" : "Post movement"}
        </Button>
      </div>
    </form>
  );
}
