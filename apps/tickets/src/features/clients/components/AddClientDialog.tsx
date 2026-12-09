import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Textarea } from "../../../components/ui/textarea";
import { useCreateClient, useUpdateClient } from "../hooks/useClientMutations";
import { useClients } from "../hooks/useClients";
import { useOrganizationGroups } from "../hooks/useOrganizationGroups";
import type { Organization, OrgStatus } from "../types";

const NONE = "__none__";

const EMPTY = {
  name: "",
  code: "",
  legalName: "",
  registrationNumber: "",
  taxId: "",
  email: "",
  phone: "",
  website: "",
  addressId: "",
  organizationGroupId: "",
  status: "ACTIVE" as OrgStatus,
  relatedOrganizationId: "",
  notes: "",
};

function fromOrg(o: Organization): typeof EMPTY {
  return {
    name: o.name ?? "",
    code: o.code ?? "",
    legalName: o.legalName ?? "",
    registrationNumber: o.registrationNumber ?? "",
    taxId: o.taxId ?? "",
    email: o.email ?? "",
    phone: o.phone ?? "",
    website: o.website ?? "",
    addressId: o.addressId ?? "",
    organizationGroupId: o.organizationGroupId ?? "",
    status: o.status,
    // Relationship fields apply to creation only.
    relatedOrganizationId: "",
    notes: "",
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/**
 * Create/edit form for a client organization. Controlled by the parent.
 * Pass `client` to edit an existing organization; omit it to create a new one.
 * Pass `lockGroupId` when adding a branch from within a group's page — the
 * group field is hidden and every new client is filed under that group.
 */
export function ClientFormDialog({
  client,
  open,
  onOpenChange,
  lockGroupId,
}: {
  client?: Organization | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lockGroupId?: string;
}) {
  const isEdit = Boolean(client);
  const [form, setForm] = useState({ ...EMPTY });
  const set = (p: Partial<typeof form>) => setForm((s) => ({ ...s, ...p }));
  const create = useCreateClient();
  const update = useUpdateClient();
  const pending = create.isPending || update.isPending;

  // Existing clients to optionally link the new one to (creation only).
  const relatedQuery = useClients({ search: "", page: 0, size: 100, enabled: open && !isEdit });
  const relatedOptions = relatedQuery.data?.content ?? [];

  const groupsQuery = useOrganizationGroups();
  const groups = groupsQuery.data ?? [];

  // Reset/prefill whenever the dialog opens.
  useEffect(() => {
    if (!open) return;
    if (client) setForm(fromOrg(client));
    else setForm({ ...EMPTY, organizationGroupId: lockGroupId ?? "" });
  }, [open, client, lockGroupId]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      toast.error("Client name is required.");
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    const payload = {
      name,
      code: form.code.trim() || undefined,
      legalName: form.legalName.trim() || undefined,
      registrationNumber: form.registrationNumber.trim() || undefined,
      taxId: form.taxId.trim() || undefined,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      website: form.website.trim() || undefined,
      addressId: form.addressId.trim() || undefined,
      organizationGroupId: (lockGroupId ?? form.organizationGroupId) || undefined,
      status: form.status,
    };
    const onSuccess = () => {
      toast.success(isEdit ? "Client updated" : "Client created");
      onOpenChange(false);
    };
    const onError = (err: unknown) =>
      toast.error(
        err instanceof Error && err.message
          ? err.message
          : isEdit
            ? "Couldn't update the client."
            : "Couldn't create the client.",
      );

    if (isEdit && client) {
      update.mutate({ id: client.id, ...payload }, { onSuccess, onError });
    } else {
      create.mutate(
        {
          ...payload,
          relatedOrganizationId: form.relatedOrganizationId || undefined,
          notes: form.notes.trim() || undefined,
        },
        { onSuccess, onError },
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            {isEdit ? "Edit client" : lockGroupId ? "Add a branch" : "Add a client"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this client organization's details."
              : lockGroupId
                ? "Create a branch under this group. You can add members afterwards."
                : "Create a client organization. You can add members afterwards."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name *">
              <Input
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                maxLength={200}
                className="h-11 bg-card"
              />
            </Field>
            <Field label="Code">
              <Input
                value={form.code}
                onChange={(e) => set({ code: e.target.value })}
                maxLength={50}
                className="h-11 bg-card"
              />
            </Field>
          </div>
          <Field label="Legal name">
            <Input
              value={form.legalName}
              onChange={(e) => set({ legalName: e.target.value })}
              maxLength={200}
              className="h-11 bg-card"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Registration number">
              <Input
                value={form.registrationNumber}
                onChange={(e) => set({ registrationNumber: e.target.value })}
                maxLength={100}
                className="h-11 bg-card"
              />
            </Field>
            <Field label="Tax ID">
              <Input
                value={form.taxId}
                onChange={(e) => set({ taxId: e.target.value })}
                maxLength={100}
                className="h-11 bg-card"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                className="h-11 bg-card"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
                className="h-11 bg-card"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Website">
              <Input
                value={form.website}
                onChange={(e) => set({ website: e.target.value })}
                placeholder="https://"
                className="h-11 bg-card"
              />
            </Field>
            <Field label="Status *">
              <Select value={form.status} onValueChange={(v) => set({ status: v as OrgStatus })}>
                <SelectTrigger className="h-11 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="SUSPENDED">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Address ID">
            <Input
              value={form.addressId}
              onChange={(e) => set({ addressId: e.target.value })}
              placeholder="Optional"
              className="h-11 bg-card"
            />
          </Field>
          {!lockGroupId && (
            <Field label="Group">
              <Select
                value={form.organizationGroupId || NONE}
                onValueChange={(v) => set({ organizationGroupId: v === NONE ? "" : v })}
              >
                <SelectTrigger className="h-11 bg-card">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {!isEdit && (
            <>
              <Field label="Related client">
                <Select
                  value={form.relatedOrganizationId || NONE}
                  onValueChange={(v) => set({ relatedOrganizationId: v === NONE ? "" : v })}
                >
                  <SelectTrigger className="h-11 bg-card">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>None</SelectItem>
                    {relatedOptions.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Notes">
                <Textarea
                  value={form.notes}
                  onChange={(e) => set({ notes: e.target.value })}
                  maxLength={500}
                  placeholder="Notes about the partnership (used when a related client is selected)"
                  className="min-h-20 bg-card"
                />
              </Field>
            </>
          )}
          <DialogFooter className="pt-3">
            <Button
              type="button"
              variant="destructive"
              className="text-white"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="gap-2 bg-success hover:bg-success/90"
            >
              {!isEdit && <Plus className="h-4 w-4" />}
              {pending
                ? isEdit
                  ? "Saving…"
                  : "Creating…"
                : isEdit
                  ? "Save changes"
                  : "Create client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * "Add client" button that opens the create form. Pass `lockGroupId` to file
 * the new client as a branch under that group (used from a group's page).
 */
export function AddClientDialog({ lockGroupId }: { lockGroupId?: string } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="h-10 cursor-pointer gap-2 rounded-md px-4 text-sm"
      >
        <Plus className="h-4 w-4" /> {lockGroupId ? "Add branch" : "Add client"}
      </Button>
      <ClientFormDialog open={open} onOpenChange={setOpen} lockGroupId={lockGroupId} />
    </>
  );
}
