import { useEffect, useState } from "react";
import { Search, Plus, Mail } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "../components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../components/ui/select";
import { cn } from "../lib/utils";
import { roleLabel, toTitleCase } from "../lib/format";
import { useRoles } from "../hooks/use-roles";
import {
  usePeople, useSetAvailability, useOnboardEmployee, useArchivePerson,
  useDepartments, useManagers, PeopleTable,
} from "../features/people";

const tabs = ["Active", "Archived"] as const;
const PAGE_SIZE = 10;

// Roles offered when inviting a person (codes from the roles endpoint).
const INVITE_ROLE_CODES = new Set(["AUTH_REGULAR_USER", "AUTH_MANAGER", "ADMIN"]);
const GENDERS = ["MALE", "FEMALE", "OTHER", "UNSPECIFIED", "PREFER_NOT_TO_SAY"] as const;
const genderLabel = (g: string) => g.split("_").map(toTitleCase).join(" ");
const EMPTY_INVITE = {
  firstName: "", lastName: "", email: "", phone: "", identificationNumber: "",
  gender: "", dateOfBirth: "", role: "", departmentId: "", managerUserId: "",
  jobTitle: "", hireDate: "", probationEndDate: "", workLocation: "",
};

export function PeoplePage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Active");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [invite, setInvite] = useState({ ...EMPTY_INVITE });
  const set = (patch: Partial<typeof invite>) => setInvite((p) => ({ ...p, ...patch }));

  const { data: roles, isLoading: rolesLoading } = useRoles(inviteOpen);
  const { data: departments, isLoading: deptLoading } = useDepartments(inviteOpen);
  const { data: managers, isLoading: mgrLoading } = useManagers(inviteOpen);
  const setAvailability = useSetAvailability();
  const onboard = useOnboardEmployee();
  const archivePerson = useArchivePerson();

  // Debounce the search box → backend `search` param; reset to page 1 on change.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(query.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const peopleQuery = usePeople({
    search,
    isActive: tab === "Active",
    page: page - 1,
    size: PAGE_SIZE,
  });

  useEffect(() => {
    if (peopleQuery.isError) toast.error("Couldn't load people. Check your connection and try again.");
  }, [peopleQuery.isError]);

  const data = peopleQuery.data;
  const rows = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const total = data?.totalElements ?? 0;

  function handleInvite(ev: React.FormEvent) {
    ev.preventDefault();
    const firstName = invite.firstName.trim();
    const lastName = invite.lastName.trim();
    const email = invite.email.trim();
    if (!firstName || !lastName || !email) {
      toast.error("First name, last name, and work email are required.");
      return;
    }
    onboard.mutate(
      {
        firstName,
        lastName,
        email,
        phoneNumber: invite.phone.trim() || undefined,
        identificationNumber: invite.identificationNumber.trim() || undefined,
        gender: invite.gender || undefined,
        dateOfBirth: invite.dateOfBirth || undefined,
        roleIds: invite.role ? [invite.role] : undefined,
        departmentId: invite.departmentId || undefined,
        managerUserId: invite.managerUserId || undefined,
        jobTitle: invite.jobTitle.trim() || undefined,
        hireDate: invite.hireDate || undefined,
        probationEndDate: invite.probationEndDate || undefined,
        workLocation: invite.workLocation.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(`Invitation sent to ${email}`);
          setInvite({ ...EMPTY_INVITE });
          setInviteOpen(false);
        },
        onError: (err) =>
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't send the invite."),
      },
    );
  }

  function handleSetAvailability(userId: string, availabilityStatus: "AVAILABLE" | "OFF_DUTY" | "BUSY" | "ON_BREAK") {
    setAvailability.mutate(
      { userId, availabilityStatus },
      {
        onSuccess: () => toast.success("Availability updated"),
        onError: () => toast.error("Couldn't update availability."),
      },
    );
  }

  function handleRemove(userId: string) {
    archivePerson.mutate(
      { userId },
      {
        onSuccess: () => toast.success("Person archived"),
        onError: () => toast.error("Couldn't archive this person."),
      },
    );
  }

  return (
    <AppLayout eyebrow="Directory" title="People">
      <div className="space-y-8">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, ID, email…"
              className="h-10 rounded-md border-border bg-card pl-9"
            />
          </div>
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button className="h-10 gap-2 rounded-md px-4 text-sm"><Plus className="h-4 w-4" /> Invite person</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">Invite a person</DialogTitle>
                <DialogDescription>They'll receive an email with a link to join the workspace.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleInvite} className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="First name">
                    <Input value={invite.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Ama" className="h-11 bg-card" />
                  </Field>
                  <Field label="Last name">
                    <Input value={invite.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Owusu" className="h-11 bg-card" />
                  </Field>
                </div>
                <Field label="Work email">
                  <Input type="email" value={invite.email} onChange={(e) => set({ email: e.target.value })} placeholder="ama@ticketly.io" className="h-11 bg-card" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Phone">
                    <Input value={invite.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0501234567" className="h-11 bg-card" />
                  </Field>
                  <Field label="ID number">
                    <Input value={invite.identificationNumber} onChange={(e) => set({ identificationNumber: e.target.value })} placeholder="GHA-000000000-0" className="h-11 bg-card" />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Gender">
                    <Select value={invite.gender} onValueChange={(gender) => set({ gender })}>
                      <SelectTrigger className="h-11 bg-card"><SelectValue placeholder="Select gender" /></SelectTrigger>
                      <SelectContent>
                        {GENDERS.map((g) => (
                          <SelectItem key={g} value={g}>{genderLabel(g)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Date of birth">
                    <Input type="date" value={invite.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} className="h-11 bg-card" />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Role">
                    <Select value={invite.role} onValueChange={(role) => set({ role })}>
                      <SelectTrigger className="h-11 bg-card">
                        <SelectValue placeholder={rolesLoading ? "Loading roles…" : "Select role"} />
                      </SelectTrigger>
                      <SelectContent>
                        {(roles ?? [])
                          .filter((r) => INVITE_ROLE_CODES.has(r.name.toUpperCase()))
                          .map((r) => (
                            <SelectItem key={r.id} value={r.id}>{roleLabel(r.name)}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Department">
                    <Select value={invite.departmentId} onValueChange={(departmentId) => set({ departmentId })}>
                      <SelectTrigger className="h-11 bg-card">
                        <SelectValue placeholder={deptLoading ? "Loading…" : "Select department"} />
                      </SelectTrigger>
                      <SelectContent>
                        {(departments ?? []).map((d) => (
                          <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Manager">
                    <Select value={invite.managerUserId} onValueChange={(managerUserId) => set({ managerUserId })}>
                      <SelectTrigger className="h-11 bg-card">
                        <SelectValue placeholder={mgrLoading ? "Loading…" : "Select manager"} />
                      </SelectTrigger>
                      <SelectContent>
                        {(managers ?? []).map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {[m.firstName, m.lastName].filter(Boolean).join(" ") || "(unnamed)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Job title">
                    <Input value={invite.jobTitle} onChange={(e) => set({ jobTitle: e.target.value })} placeholder="Backend Engineer" className="h-11 bg-card" />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Hire date">
                    <Input type="date" value={invite.hireDate} onChange={(e) => set({ hireDate: e.target.value })} className="h-11 bg-card" />
                  </Field>
                  <Field label="Probation end">
                    <Input type="date" value={invite.probationEndDate} onChange={(e) => set({ probationEndDate: e.target.value })} className="h-11 bg-card" />
                  </Field>
                </div>
                <Field label="Work location">
                  <Input value={invite.workLocation} onChange={(e) => set({ workLocation: e.target.value })} placeholder="Accra HQ" className="h-11 bg-card" />
                </Field>
                <DialogFooter className="pt-3">
                  <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={onboard.isPending} className="gap-2"><Mail className="h-4 w-4" /> Send invite</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center gap-8 border-b border-border">
          {tabs.map((t) => (
            <button key={t} onClick={() => { setTab(t); setPage(1); }} className={cn(
              "relative -mb-px pb-3 text-sm",
              tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}>
              {t}
              {tab === t && <span className="absolute -bottom-px left-0 h-px w-full bg-primary" />}
            </button>
          ))}
        </div>

        <PeopleTable
          people={rows}
          page={page}
          totalPages={totalPages}
          total={total}
          pageSize={PAGE_SIZE}
          loading={peopleQuery.isLoading}
          onPageChange={setPage}
          onSetAvailability={handleSetAvailability}
          onRemove={handleRemove}
        />
      </div>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
