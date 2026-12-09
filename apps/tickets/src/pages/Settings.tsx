import { useState, type ReactNode } from "react";
import { getRouteApi, useNavigate } from "../compat/router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "../layouts/AppLayout";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { roleLabel, toTitleCase } from "../lib/format";
import { logout } from "../lib/api/auth.functions";
import { changePassword } from "../lib/api/credentials.functions";
import {
  useMyProfile,
  useUpdateMyProfile,
  useDepartments,
  useManagers,
  type MyProfile,
  type UpdateMyProfileVars,
} from "../features/people";

const appRoute = getRouteApi("/app");

const GENDERS = ["MALE", "FEMALE", "OTHER", "UNSPECIFIED", "PREFER_NOT_TO_SAY"] as const;
const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN", "TEMPORARY"] as const;
// Only managers/admins may edit the employment side of the profile.
const MANAGER_ROLES = new Set(["AUTH_MANAGER", "ADMIN"]);
const prettyEnum = (v: string) => v.split("_").map(toTitleCase).join(" ");
const prettyDate = (v: string | null) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString(undefined, { dateStyle: "medium" });
};

function Row({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 border-border py-8 md:grid-cols-[260px_1fr]">
      <div>
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        {desc && <p className="mt-1 text-xs text-muted-foreground">{desc}</p>}
      </div>
      <div className="max-w-2xl">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 last:border-0">
      <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-sm text-foreground">{value || "—"}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {title}
      </h4>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const { user } = appRoute.useRouteContext();
  const { data: profile, isLoading } = useMyProfile(user.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      // Drop cached queries so the next signed-in user never sees this one's data.
      queryClient.clear();
      navigate({ to: "/" });
    }
  }

  return (
    <AppLayout eyebrow="Account" title="Settings">
      <div className="max-w-4xl">
        <Row title="Profile" desc="Your account and employment details across the workspace.">
          {isLoading || !profile ? (
            <p className="text-sm text-muted-foreground">Loading your profile…</p>
          ) : (
            <ProfileForm profile={profile} />
          )}
        </Row>

        <Row title="Danger zone" desc="Irreversible actions that affect your workspace.">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="h-10 rounded-md border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-4 w-4" /> Log out
            </Button>
            <Button variant="destructive" className="h-10 rounded-md">
              Deactivate account
            </Button>
          </div>
        </Row>
      </div>
    </AppLayout>
  );
}

function ProfileForm({ profile }: { profile: MyProfile }) {
  const update = useUpdateMyProfile();
  const canEditEmployment = MANAGER_ROLES.has((profile.defaultRole ?? "").toUpperCase());
  const { data: departments } = useDepartments(canEditEmployment);
  const { data: managers } = useManagers(canEditEmployment);

  const [form, setForm] = useState({
    firstName: profile.firstName ?? "",
    lastName: profile.lastName ?? "",
    email: profile.email ?? "",
    phoneNumber: profile.phoneNumber ?? "",
    identificationNumber: profile.identificationNumber ?? "",
    gender: profile.gender ?? "",
    dateOfBirth: profile.dateOfBirth ?? "",
    jobTitle: profile.jobTitle ?? "",
    departmentId: profile.departmentId ?? "",
    employmentType: profile.employmentType ?? "",
    hireDate: profile.hireDate ?? "",
    probationEndDate: profile.probationEndDate ?? "",
    workLocation: profile.workLocation ?? "",
    managerUserId: profile.managerUserId ?? "",
  });
  const set = (patch: Partial<typeof form>) => setForm((p) => ({ ...p, ...patch }));

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error("First name and last name are required.");
      return;
    }
    const vars: UpdateMyProfileVars = {
      userId: profile.userId,
      employmentProfileId: profile.employmentProfileId ?? undefined,
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phoneNumber: form.phoneNumber,
      identificationNumber: form.identificationNumber,
      gender: form.gender,
      dateOfBirth: form.dateOfBirth,
      // employment fields only when the user is allowed to edit them
      ...(canEditEmployment
        ? {
            jobTitle: form.jobTitle,
            departmentId: form.departmentId,
            employmentType: form.employmentType,
            hireDate: form.hireDate,
            probationEndDate: form.probationEndDate,
            workLocation: form.workLocation,
            managerUserId: form.managerUserId,
          }
        : {}),
    };
    update.mutate(vars, {
      onSuccess: () => toast.success("Profile updated"),
      onError: (err) =>
        toast.error(
          err instanceof Error && err.message ? err.message : "Couldn't save your profile.",
        ),
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-8">
      <div className="flex justify-end gap-3">
        <ChangePasswordDialog />
        <Button
          type="submit"
          disabled={update.isPending}
          className="h-10 rounded-md px-4"
          style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
        >
          Save changes
        </Button>
      </div>

      <Section title="Personal details">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First name">
            <Input
              value={form.firstName}
              onChange={(e) => set({ firstName: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Last name">
            <Input
              value={form.lastName}
              onChange={(e) => set({ lastName: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => set({ email: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Phone">
            <Input
              value={form.phoneNumber}
              onChange={(e) => set({ phoneNumber: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
          <Field label="ID number">
            <Input
              value={form.identificationNumber}
              onChange={(e) => set({ identificationNumber: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
          <Field label="Gender">
            <Select value={form.gender} onValueChange={(gender) => set({ gender })}>
              <SelectTrigger className="h-11 rounded-md border-border bg-card">
                <SelectValue placeholder="Select gender" />
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {prettyEnum(g)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date of birth">
            <Input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => set({ dateOfBirth: e.target.value })}
              className="h-11 rounded-md border-border bg-card"
            />
          </Field>
        </div>
      </Section>

      <Section title="Employment">
        {canEditEmployment ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Job title">
              <Input
                value={form.jobTitle}
                onChange={(e) => set({ jobTitle: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Department">
              <Select
                value={form.departmentId}
                onValueChange={(departmentId) => set({ departmentId })}
              >
                <SelectTrigger className="h-11 rounded-md border-border bg-card">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {(departments ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Manager">
              <Select
                value={form.managerUserId}
                onValueChange={(managerUserId) => set({ managerUserId })}
              >
                <SelectTrigger className="h-11 rounded-md border-border bg-card">
                  <SelectValue placeholder="Select manager" />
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
            <Field label="Employment type">
              <Select
                value={form.employmentType}
                onValueChange={(employmentType) => set({ employmentType })}
              >
                <SelectTrigger className="h-11 rounded-md border-border bg-card">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {prettyEnum(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Hire date">
              <Input
                type="date"
                value={form.hireDate}
                onChange={(e) => set({ hireDate: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Probation end">
              <Input
                type="date"
                value={form.probationEndDate}
                onChange={(e) => set({ probationEndDate: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Work location">
              <Input
                value={form.workLocation}
                onChange={(e) => set({ workLocation: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            <ReadOnly label="Job title" value={profile.jobTitle ?? "—"} />
            <ReadOnly label="Department" value={profile.departmentName ?? "—"} />
            <ReadOnly label="Manager" value={profile.managerName ?? "—"} />
            <ReadOnly
              label="Employment type"
              value={profile.employmentType ? prettyEnum(profile.employmentType) : "—"}
            />
            <ReadOnly label="Hire date" value={prettyDate(profile.hireDate)} />
            <ReadOnly label="Probation end" value={prettyDate(profile.probationEndDate)} />
            <ReadOnly label="Work location" value={profile.workLocation ?? "—"} />
          </div>
        )}
      </Section>

      <Section title="Account">
        <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
          <ReadOnly label="Employee #" value={profile.userNumber ?? "—"} />
          <ReadOnly
            label="Role"
            value={profile.defaultRole ? roleLabel(profile.defaultRole) : "—"}
          />
          <ReadOnly label="Status" value={profile.isActive ? "Active" : "Inactive"} />
          <ReadOnly label="Joined" value={prettyDate(profile.createdAt)} />
        </div>
      </Section>
    </form>
  );
}

const EMPTY_PASSWORD_FORM = { currentPassword: "", newPassword: "", confirmPassword: "" };

function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_PASSWORD_FORM });
  const set = (patch: Partial<typeof form>) => setForm((p) => ({ ...p, ...patch }));

  const mutation = useMutation({
    mutationFn: () => changePassword({ data: form }),
  });

  function handleOpenChange(o: boolean) {
    setOpen(o);
    if (!o) setForm({ ...EMPTY_PASSWORD_FORM });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.currentPassword) {
      toast.error("Enter your current password.");
      return;
    }
    if (form.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      toast.error("New password and confirmation don't match.");
      return;
    }
    mutation.mutate(undefined, {
      onSuccess: () => {
        toast.success("Password changed");
        handleOpenChange(false);
      },
      onError: (err) =>
        toast.error(
          err instanceof Error && err.message ? err.message : "Couldn't change your password.",
        ),
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-10 rounded-md px-4"
        onClick={() => setOpen(true)}
      >
        <KeyRound className="h-4 w-4" /> Change password
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Change password</DialogTitle>
            <DialogDescription>
              Enter your current password, then choose a new one.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <Field label="Current password">
              <Input
                type="password"
                autoComplete="current-password"
                value={form.currentPassword}
                onChange={(e) => set({ currentPassword: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <Field label="New password">
              <Input
                type="password"
                autoComplete="new-password"
                value={form.newPassword}
                onChange={(e) => set({ newPassword: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Confirm new password">
              <Input
                type="password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => set({ confirmPassword: e.target.value })}
                className="h-11 rounded-md border-border bg-card"
              />
            </Field>
            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="destructive"
                className="text-white"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="h-10 rounded-md px-4"
                style={{ backgroundColor: "#067647", color: "#FFFFFF" }}
              >
                {mutation.isPending ? "Saving…" : "Change password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
