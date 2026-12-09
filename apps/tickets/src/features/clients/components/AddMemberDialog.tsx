import { useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Checkbox } from "../../../components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../../components/ui/select";
import { useCreateMember } from "../hooks/useClientMutations";
import type { MemberStatus } from "../types";

const EMPTY = {
  firstName: "", lastName: "", email: "", phone: "",
  status: "ACTIVE" as MemberStatus, selfService: false,
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function AddMemberDialog({ organizationId }: { organizationId: string }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const set = (p: Partial<typeof form>) => setForm((s) => ({ ...s, ...p }));
  const create = useCreateMember();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim();
    if (!firstName || !lastName || !email) {
      toast.error("First name, last name, and email are required."); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Enter a valid email address."); return;
    }
    create.mutate(
      {
        organizationId,
        firstName, lastName, email,
        phone: form.phone.trim() || undefined,
        status: form.status,
        selfService: form.selfService,
      },
      {
        onSuccess: () => {
          toast.success("Member added");
          setForm({ ...EMPTY });
          setOpen(false);
        },
        onError: (err) =>
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't add the member."),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-10 cursor-pointer gap-2 rounded-md px-4 text-sm">
          <UserPlus className="h-4 w-4" /> Add member
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Add a member</DialogTitle>
          <DialogDescription>Add a person to this client.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name *">
              <Input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} className="h-11 bg-card" />
            </Field>
            <Field label="Last name *">
              <Input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} className="h-11 bg-card" />
            </Field>
          </div>
          <Field label="Email *">
            <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className="h-11 bg-card" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone">
              <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} className="h-11 bg-card" />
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
          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-border bg-muted/30 p-3">
            <Checkbox
              checked={form.selfService}
              onCheckedChange={(v) => set({ selfService: v === true })}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-foreground">Self-service user</div>
              <div className="text-xs text-muted-foreground">
                Self-service users get a login to the portal. Leave unchecked to add them as a contact only.
              </div>
            </div>
          </label>
          <DialogFooter className="pt-3">
            <Button type="button" className="bg-red-600 hover:bg-red-500" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending} className="gap-2 bg-success hover:bg-success/90">
              <UserPlus className="h-4 w-4" /> {create.isPending ? "Adding…" : "Add member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
