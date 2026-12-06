import { useState } from "react";
import { activeSpaces } from "../lib/domain";
import { useWs } from "../lib/store";
import { Button, Dialog, Field, FormError, Input, Select } from "./ui";

export function ReportIssueDialog({ open, onClose, area: preset }: { open: boolean; onClose: () => void; area?: string }) {
  const { s, a, toast } = useWs();
  const places = [...activeSpaces(s).map((x) => x.name), ...s.cfg.issueAreas];
  const [form, setForm] = useState({ area: preset ?? places[0] ?? "", kind: "Not working", item: "", detail: "" });
  const [error, setError] = useState("");
  const area = places.includes(form.area) ? form.area : (places[0] ?? "");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Report an issue"
      description="Raise a fault, damage or missing item. The team that fixes it sees it straight away."
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await a.reportIssue(area, form.item, form.kind, form.detail);
          if (!result.ok) return setError(result.msg);
          toast(result.msg);
          setForm({ ...form, item: "", detail: "" });
          setError("");
          onClose();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where" htmlFor="ri-area">
            <Select id="ri-area" value={area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
              {places.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Type" htmlFor="ri-kind">
            <Select id="ri-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option>Not working</option>
              <option>Damaged</option>
              <option>Missing / not observed</option>
            </Select>
          </Field>
        </div>
        <Field label="Item" htmlFor="ri-item">
          <Input id="ri-item" value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} placeholder="Name of the item" required />
        </Field>
        <Field label="What was reported" htmlFor="ri-detail">
          <Input id="ri-detail" value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} placeholder="What was seen or reported" />
        </Field>
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Raise issue</Button>
        </div>
      </form>
    </Dialog>
  );
}
