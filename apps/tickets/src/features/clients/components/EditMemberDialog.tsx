import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../../components/ui/select";
import { useUpdateMember } from "../hooks/useClientMutations";
import { memberDisplayName } from "../types";
import type { Member, MemberStatus } from "../types";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/**
 * Edit an existing member. Status applies to every member; a CONTACT member's
 * identity (name/email/phone) is editable too, while a self-service USER member
 * manages their own profile, so those fields are shown read-only.
 */
export function EditMemberDialog({
  member, open, onOpenChange,
}: {
  member: Member | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isContact = member?.kind === "CONTACT";
  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "", status: "ACTIVE" as MemberStatus,
  });
  const set = (p: Partial<typeof form>) => setForm((s) => ({ ...s, ...p }));
  const update = useUpdateMember();

  useEffect(() => {
    if (open && member) {
      setForm({
        firstName: member.firstName ?? "",
        lastName: member.lastName ?? "",
        email: member.email ?? "",
        phone: member.phone ?? "",
        status: member.status,
      });
    }
  }, [open, member]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!member) return;
    if (isContact) {
      if (!form.firstName.trim() || !form.lastName.trim()) {
        toast.error("First and last name are required."); return;
      }
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        toast.error("Enter a valid email address."); return;
      }
    }
    update.mutate(
      {
        id: member.id,
        organizationId: member.organizationId,
        contactId: isContact ? member.contactId : null,
        status: form.status,
        firstName: isContact ? form.firstName.trim() : undefined,
        lastName: isContact ? form.lastName.trim() : undefined,
        email: isContact ? form.email.trim() || undefined : undefined,
        phone: isContact ? form.phone.trim() || undefined : undefined,
      },
      {
        onSuccess: () => {
          toast.success("Member updated");
          onOpenChange(false);
        },
        onError: (err) =>
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't update the member."),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit member</DialogTitle>
          <DialogDescription>
            {isContact
              ? "Update this member's details and status."
              : "Update this member's status. Self-service users manage their own profile."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label={isContact ? "First name *" : "First name"}>
              <Input
                value={form.firstName}
                onChange={(e) => set({ firstName: e.target.value })}
                disabled={!isContact}
                className="h-11 bg-card disabled:opacity-70"
              />
            </Field>
            <Field label={isContact ? "Last name *" : "Last name"}>
              <Input
                value={form.lastName}
                onChange={(e) => set({ lastName: e.target.value })}
                disabled={!isContact}
                className="h-11 bg-card disabled:opacity-70"
              />
            </Field>
          </div>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => set({ email: e.target.value })}
              disabled={!isContact}
              className="h-11 bg-card disabled:opacity-70"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <Input
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
                disabled={!isContact}
                className="h-11 bg-card disabled:opacity-70"
              />
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => set({ status: v as MemberStatus })}>
                <SelectTrigger className="h-11 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="SUSPENDED">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          {!isContact && member && (
            <p className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              {memberDisplayName(member)} signs in as a self-service user — their name and contact
              details are managed from their own profile.
            </p>
          )}
          <DialogFooter className="pt-3">
            <Button type="button" className="bg-red-600 hover:bg-red-500" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={update.isPending} className="gap-2 bg-success hover:bg-success/90">
              {update.isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
