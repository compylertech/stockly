import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, getRouteApi } from "../../../compat/router";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../../../components/ui/command";
import { Input } from "../../../components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { Textarea } from "../../../components/ui/textarea";
import { Label } from "../../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { usePeople } from "../../people";
import { useCreateTicket } from "../hooks/useCreateTicket";
import {
  useBankBranchOptions,
  useBankOptions,
  useTicketFieldDefinitions,
  useClientOptions,
  useContactOptions,
  useOrganizationOptions,
} from "../hooks/useTicketFormOptions";
import type { Channel, Priority } from "../types";
import type { JsonValue } from "../../../lib/json";
import { toTitleCase, toBankNameCase } from "../../../lib/format";
import { isClientUser } from "../../../lib/roles";
import { cn } from "../../../lib/utils";

const inputCls = "h-11 rounded-md border-border bg-card";
const appRoute = getRouteApi("/app");

const ATM_SUPPORT_CATEGORY_ID = "8f4d1f53-57cc-4a16-8508-ecf2e03b278f";
const TICKET_TYPE = "SUPPORT";
// Channel, Category and Team are fixed for this workflow, so they're not shown.
const DEFAULT_CHANNEL: Channel = "Web";
const DEFAULT_CATEGORY = "ATM Support";
const DEFAULT_TEAM = "Customer Success";

const STATIC_CHOICES = {
  atm_type: [
    { value: "GRG", label: "GRG" },
    { value: "HYOSUNG", label: "HYOSUNG" },
    { value: "NCR_S1", label: "NCR S1" },
    { value: "NCR_S2", label: "NCR S2" },
    { value: "VORTEX", label: "VORTEX" },
    { value: "WINCOR", label: "Wincor" },
  ],
  site_type: [
    { value: "BRANCH", label: "BRANCH" },
    { value: "OFFSITE", label: "OFFSITE" },
  ],
  atm_status: [
    { value: "CASE_REGISTERED", label: "Case registered" },
    { value: "ENGINEER_ASSIGNED", label: "Engineer assigned" },
    { value: "ENGINEER_IN_TRANSIT", label: "Engineer in transit" },
    { value: "ENGINEER_ON_SITE", label: "Engineer on site" },
    { value: "WORK_IN_PROGRESS", label: "Work in progress" },
    { value: "CLOSED", label: "Closed" },
  ],
  atm_request_type: [
    { value: "QUERY", label: "Query" },
    { value: "SERVICE_REQUEST", label: "Service request" },
    { value: "MAINTENANCE", label: "Maintenance" },
    { value: "TECHNICAL_SUPPORT", label: "Technical support" },
  ],
} as const;

type FormState = ReturnType<typeof initialForm>;

function initialForm(requestType = "SERVICE_REQUEST") {
  return {
    subject: "",
    description: "",
    category: DEFAULT_CATEGORY,
    team: DEFAULT_TEAM,
    channel: DEFAULT_CHANNEL,
    priority: "Medium" as Priority,
    assigneeId: "",
    referenceId: "",
    bankId: "",
    bankBranchId: "",
    atmType: "",
    siteType: "BRANCH",
    atmStatus: "CASE_REGISTERED",
    errorDescriptionOrCode: "",
    atmRequestType: requestType,
    organizationId: "",
    linkClient: false,
    externalClient: false,
    clientId: "",
    clientFirstName: "",
    clientLastName: "",
    clientEmail: "",
    clientPhone: "",
    linkContact: false,
    externalContact: false,
    contactId: "",
    contactFirstName: "",
    contactLastName: "",
    contactEmail: "",
    contactPhone: "",
  };
}

function toBackendPriority(priority: Priority) {
  return priority.toUpperCase();
}

function toBackendChannel(channel: Channel) {
  return channel.toUpperCase();
}

function personName(person: {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}) {
  return [person.firstName, person.lastName].filter(Boolean).join(" ") || person.email || "—";
}

function titleCaseDisplay(value: string) {
  return value
    .split(" ")
    .map((word) =>
      word
        .split("-")
        .map((part) => part.replace(/[A-Za-z]+/g, (match) => toTitleCase(match)))
        .join("-"),
    )
    .join(" ");
}

export function LogTicketDialog({
  trigger,
  defaultRequestType,
}: {
  trigger?: ReactNode;
  defaultRequestType?: string;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = appRoute.useRouteContext();
  const isClient = isClientUser(user.defaultRole);
  const createTicket = useCreateTicket();
  const peopleQuery = usePeople({ search: "", isActive: true, page: 0, size: 100, enabled: open });
  const fieldDefinitions = useTicketFieldDefinitions(
    { categoryId: ATM_SUPPORT_CATEGORY_ID, ticketType: TICKET_TYPE },
    open,
  );
  const banksQuery = useBankOptions({}, open);

  const [form, setForm] = useState<FormState>(() => initialForm(defaultRequestType));
  const [organizationLabel, setOrganizationLabel] = useState("");
  const [clientLabel, setClientLabel] = useState("");
  const [contactLabel, setContactLabel] = useState("");
  const branchesQuery = useBankBranchOptions(form.bankId, open && Boolean(form.bankId));
  const organizationOptions = useOrganizationOptions(open && !isClient);
  const clientOptions = useClientOptions(open && form.linkClient && !form.externalClient);
  const contactOptions = useContactOptions(open && form.linkContact && !form.externalContact);

  const choices = useMemo(() => {
    const byKey = new Map(
      (fieldDefinitions.data ?? []).map((d) => [d.key, d.options?.choices ?? []]),
    );
    return {
      atmType: byKey.get("atm_type")?.length
        ? byKey.get("atm_type")!
        : [...STATIC_CHOICES.atm_type],
      siteType: byKey.get("site_type")?.length
        ? byKey.get("site_type")!
        : [...STATIC_CHOICES.site_type],
      atmStatus: byKey.get("atm_status")?.length
        ? byKey.get("atm_status")!
        : [...STATIC_CHOICES.atm_status],
      atmRequestType: byKey.get("atm_request_type")?.length
        ? byKey.get("atm_request_type")!
        : [...STATIC_CHOICES.atm_request_type],
    };
  }, [fieldDefinitions.data]);

  // For a CRM client user, pre-select the bank that matches their email domain
  // (e.g. jdoe@ecobank.com → "Ecobank Ghana Ltd"). They can still change it if unmatched.
  useEffect(() => {
    if (!open || !isClient || form.bankId) return;
    const banks = banksQuery.data ?? [];
    if (!banks.length) return;
    const domainToken = (user.email?.split("@")[1] ?? "").toLowerCase().split(".")[0];
    if (!domainToken) return;
    const match = banks.find((b) => {
      const name = b.name.toLowerCase();
      return name.includes(domainToken) || domainToken.includes(name.split(/\s+/)[0]);
    });
    if (match) setForm((f) => ({ ...f, bankId: match.id, bankBranchId: "" }));
  }, [open, isClient, banksQuery.data, user.email, form.bankId]);

  // A client is only required when staff opt in via "Link a client in this
  // organization" — pick an existing one, or fill in the external client's
  // name + a valid email. Client users don't see this section at all.
  const clientEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.clientEmail.trim());
  const clientProvided = form.externalClient
    ? Boolean(
        form.clientFirstName.trim() &&
        form.clientLastName.trim() &&
        form.clientEmail.trim() &&
        clientEmailValid,
      )
    : Boolean(form.clientId.trim());
  const clientOk = isClient || !form.linkClient || clientProvided;

  // Compulsory fields — the Create button stays disabled until all are filled.
  const requiredFilled = Boolean(
    form.subject.trim() &&
    form.description.trim() &&
    form.errorDescriptionOrCode.trim() &&
    form.priority &&
    form.bankBranchId &&
    form.atmType &&
    form.siteType &&
    form.atmRequestType &&
    (isClient || form.assigneeId.trim()) &&
    clientOk,
  );

  function update<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function setLinkClient(checked: boolean) {
    setClientLabel("");
    setForm((f) => ({
      ...f,
      linkClient: checked,
      externalClient: false,
      clientId: "",
      clientFirstName: "",
      clientLastName: "",
      clientEmail: "",
      clientPhone: "",
    }));
  }

  function setExternalClient(checked: boolean) {
    setClientLabel("");
    setForm((f) => ({
      ...f,
      externalClient: checked,
      clientId: "",
      clientFirstName: "",
      clientLastName: "",
      clientEmail: "",
      clientPhone: "",
    }));
  }

  function setLinkContact(checked: boolean) {
    setContactLabel("");
    setForm((f) => ({
      ...f,
      linkContact: checked,
      externalContact: false,
      contactId: "",
      contactFirstName: "",
      contactLastName: "",
      contactEmail: "",
      contactPhone: "",
    }));
  }

  function setExternalContact(checked: boolean) {
    setContactLabel("");
    setForm((f) => ({
      ...f,
      externalContact: checked,
      contactId: "",
      contactFirstName: "",
      contactLastName: "",
      contactEmail: "",
      contactPhone: "",
    }));
  }

  function buildCustomFields(): Record<string, JsonValue> {
    const customFields: Record<string, JsonValue> = {};
    if (form.bankId) customFields.bank = { type: "BILLING_BANK", id: form.bankId };
    if (form.bankBranchId)
      customFields.bank_branch = { type: "BILLING_BANK_BRANCH", id: form.bankBranchId };
    if (form.atmType) customFields.atm_type = form.atmType;
    if (form.siteType) customFields.site_type = form.siteType;
    if (form.atmStatus) customFields.atm_status = form.atmStatus;
    if (form.errorDescriptionOrCode.trim())
      customFields.error_description_or_code = form.errorDescriptionOrCode.trim();
    if (form.atmRequestType) customFields.atm_request_type = form.atmRequestType;
    return customFields;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientOk) {
      toast.error(
        form.externalClient
          ? "Add the client's name and a valid email, or pick an existing client."
          : "Select a client, or switch on “External client” to enter one.",
      );
      return;
    }
    if (!requiredFilled) {
      toast.error("Fill in all required fields.");
      return;
    }

    const payload = {
      title: form.subject.trim(),
      description: form.description.trim() || undefined,
      type: TICKET_TYPE,
      priority: toBackendPriority(form.priority),
      channel: toBackendChannel(form.channel),
      assigneeId: form.assigneeId.trim(),
      categoryId: ATM_SUPPORT_CATEGORY_ID,
      contactId:
        form.linkContact && !form.externalContact ? form.contactId.trim() || undefined : undefined,
      contactFirstName:
        form.linkContact && form.externalContact
          ? form.contactFirstName.trim() || undefined
          : undefined,
      contactLastName:
        form.linkContact && form.externalContact
          ? form.contactLastName.trim() || undefined
          : undefined,
      contactEmail:
        form.linkContact && form.externalContact
          ? form.contactEmail.trim() || undefined
          : undefined,
      contactPhone:
        form.linkContact && form.externalContact
          ? form.contactPhone.trim() || undefined
          : undefined,
      clientId:
        form.linkClient && !form.externalClient ? form.clientId.trim() || undefined : undefined,
      clientFirstName:
        form.linkClient && form.externalClient
          ? form.clientFirstName.trim() || undefined
          : undefined,
      clientLastName:
        form.linkClient && form.externalClient
          ? form.clientLastName.trim() || undefined
          : undefined,
      clientEmail:
        form.linkClient && form.externalClient ? form.clientEmail.trim() || undefined : undefined,
      clientPhone:
        form.linkClient && form.externalClient ? form.clientPhone.trim() || undefined : undefined,
      organizationId: form.organizationId || undefined,
      customFields: buildCustomFields(),
    };

    // TEMP: inspect the exact payload sent to createTicket (requesterId is added server-side).
    console.log("[LogTicketDialog] create ticket payload:", JSON.stringify(payload, null, 2));

    createTicket.mutate(payload, {
      onSuccess: (ticket) => {
        toast.success(`${ticket.ticketNumber ?? ticket.id} created`);
        setOpen(false);
        setForm(initialForm(defaultRequestType));
        setOrganizationLabel("");
        setClientLabel("");
        setContactLabel("");
        navigate({ to: "/app/ticket-management/$id", params: { id: ticket.id } });
      },
      onError: (err) => {
        toast.error(err instanceof Error && err.message ? err.message : "Couldn't create ticket.");
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="h-10 gap-2 rounded-md px-4 text-sm bg-success hover:bg-success/90">
            <Plus className="h-4 w-4" /> Log Ticket
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Log a new ticket</DialogTitle>
          <DialogDescription>
            Capture the essentials. Routing and SLA timers start as soon as you save.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          <Section title="Issue">
            <Field label="Subject *" wide={isClient}>
              <Input
                value={form.subject}
                onChange={(e) => update("subject", e.target.value)}
                placeholder="Short summary of the problem"
                className={inputCls}
              />
            </Field>

            {!isClient && (
              <Field label="Status">
                <Select
                  value={form.atmStatus || undefined}
                  onValueChange={(v) => update("atmStatus", v)}
                >
                  <SelectTrigger className={inputCls}>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {choices.atmStatus.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field label="Description *" wide>
              <Textarea
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Steps to reproduce, expected vs actual, any context…"
                rows={4}
                className="resize-none rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Error Description | Error Code *" wide>
              <Textarea
                value={form.errorDescriptionOrCode}
                onChange={(e) => update("errorDescriptionOrCode", e.target.value)}
                placeholder="E102 - Cash dispenser jam"
                rows={3}
                className="resize-none rounded-md border-border bg-card"
              />
            </Field>
            <Field label="Type of Request *">
              <Select
                value={form.atmRequestType || undefined}
                onValueChange={(v) => update("atmRequestType", v)}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue placeholder="Select request type" />
                </SelectTrigger>
                <SelectContent>
                  {choices.atmRequestType.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Priority *">
              <Select
                value={form.priority}
                onValueChange={(v) => update("priority", v as Priority)}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["High", "Medium", "Low"] as Priority[]).map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Reference ID (optional)">
              <Input
                value={form.referenceId}
                onChange={(e) => update("referenceId", e.target.value)}
                placeholder="e.g. CSR-1710"
                className={inputCls}
              />
            </Field>

            {!isClient && (
              <Field label="Assigned Engineer *">
                <Select
                  value={form.assigneeId || undefined}
                  onValueChange={(v) => update("assigneeId", v)}
                >
                  <SelectTrigger className={inputCls}>
                    <SelectValue
                      placeholder={peopleQuery.isLoading ? "Loading engineers…" : "Select engineer"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(peopleQuery.data?.content ?? []).map((p) => (
                      <SelectItem key={p.userId} value={p.userId}>
                        {personName(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          </Section>

          <Section title="Bank Details">
            <Field label="Bank Name">
              <Select
                value={form.bankId || undefined}
                onValueChange={(v) => setForm((f) => ({ ...f, bankId: v, bankBranchId: "" }))}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue
                    placeholder={banksQuery.isLoading ? "Loading banks…" : "Select bank"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {(banksQuery.data ?? []).map((bank) => (
                    <SelectItem key={bank.id} value={bank.id}>
                      {toBankNameCase(bank.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Branch *">
              <Select
                value={form.bankBranchId || undefined}
                onValueChange={(v) => update("bankBranchId", v)}
                disabled={!form.bankId}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue
                    placeholder={
                      !form.bankId
                        ? "Select bank first"
                        : branchesQuery.isLoading
                          ? "Loading branches…"
                          : "Select branch"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {(branchesQuery.data ?? []).map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {toBankNameCase(branch.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="ATM Type *">
              <Select value={form.atmType || undefined} onValueChange={(v) => update("atmType", v)}>
                <SelectTrigger className={inputCls}>
                  <SelectValue placeholder="Select ATM type" />
                </SelectTrigger>
                <SelectContent>
                  {choices.atmType.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {titleCaseDisplay(c.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Site Type *">
              <Select
                value={form.siteType || undefined}
                onValueChange={(v) => update("siteType", v)}
              >
                <SelectTrigger className={inputCls}>
                  <SelectValue placeholder="Select site type" />
                </SelectTrigger>
                <SelectContent>
                  {choices.siteType.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {titleCaseDisplay(c.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </Section>

          {!isClient && (
            <Section title="Organization">
              <EntityPicker
                label="Organization"
                placeholder="Select organization"
                value={form.organizationId}
                selectedLabel={organizationLabel}
                loading={organizationOptions.isLoading}
                items={organizationOptions.items.map((o) => ({
                  id: o.id,
                  label: o.name,
                  sublabel: o.code,
                }))}
                onSelect={(id, label) => {
                  update("organizationId", id);
                  setOrganizationLabel(label);
                }}
              />
              <ToggleField
                checked={form.linkClient}
                label="Link a client in this organization"
                onCheckedChange={setLinkClient}
              />
            </Section>
          )}

          {!isClient && form.linkClient && (
            <Section title="Client">
              <ToggleField
                checked={form.externalClient}
                label="External client"
                onCheckedChange={setExternalClient}
              />
              {!form.externalClient ? (
                <EntityPicker
                  label="Client *"
                  placeholder="Select client"
                  value={form.clientId}
                  selectedLabel={clientLabel}
                  loading={clientOptions.isLoading}
                  items={clientOptions.items.map((m) => ({
                    id: m.id,
                    label: personName(m),
                    sublabel: m.email,
                  }))}
                  onSelect={(id, label) => {
                    update("clientId", id);
                    setClientLabel(label);
                  }}
                />
              ) : (
                <>
                  <Field label="Client first name *">
                    <Input
                      value={form.clientFirstName}
                      onChange={(e) => update("clientFirstName", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Client last name *">
                    <Input
                      value={form.clientLastName}
                      onChange={(e) => update("clientLastName", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Client email *">
                    <Input
                      type="email"
                      value={form.clientEmail}
                      onChange={(e) => update("clientEmail", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Client phone">
                    <Input
                      value={form.clientPhone}
                      onChange={(e) => update("clientPhone", e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                </>
              )}
            </Section>
          )}

          {!isClient && (
            <Section title="Contact">
              <ToggleField
                checked={form.linkContact}
                label="Link a contact to this ticket"
                onCheckedChange={setLinkContact}
              />
              {form.linkContact && (
                <>
                  <ToggleField
                    checked={form.externalContact}
                    label="External contact | (Add additional users to this ticket)"
                    onCheckedChange={setExternalContact}
                  />
                  {!form.externalContact ? (
                    <EntityPicker
                      label="Contact"
                      placeholder="Select contact"
                      value={form.contactId}
                      selectedLabel={contactLabel}
                      loading={contactOptions.isLoading}
                      items={contactOptions.items.map((c) => ({
                        id: c.id,
                        label: personName(c),
                        sublabel: c.email,
                      }))}
                      onSelect={(id, label) => {
                        update("contactId", id);
                        setContactLabel(label);
                      }}
                    />
                  ) : (
                    <>
                      <Field label="Contact first name">
                        <Input
                          value={form.contactFirstName}
                          onChange={(e) => update("contactFirstName", e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field label="Contact last name">
                        <Input
                          value={form.contactLastName}
                          onChange={(e) => update("contactLastName", e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field label="Contact email">
                        <Input
                          type="email"
                          value={form.contactEmail}
                          onChange={(e) => update("contactEmail", e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                      <Field label="Contact phone">
                        <Input
                          value={form.contactPhone}
                          onChange={(e) => update("contactPhone", e.target.value)}
                          className={inputCls}
                        />
                      </Field>
                    </>
                  )}
                </>
              )}
            </Section>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setOpen(false)}
              className="text-white"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createTicket.isPending || !requiredFilled}
              className="h-10 px-5 bg-success hover:bg-success/90"
            >
              Create ticket
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PickerItem {
  id: string;
  label: string;
  sublabel?: string | null;
}

function EntityPicker({
  label,
  placeholder,
  value,
  selectedLabel,
  items,
  loading,
  onSelect,
}: {
  label: string;
  placeholder: string;
  value: string;
  selectedLabel: string;
  items: PickerItem[];
  loading: boolean;
  onSelect: (id: string, label: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Field label={label} wide>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              inputCls,
              "group w-full justify-between px-3 font-normal hover:bg-primary hover:text-primary-foreground",
            )}
          >
            <span
              className={cn(
                "truncate group-hover:text-primary-foreground",
                !value && "text-muted-foreground",
              )}
            >
              {value ? selectedLabel || value : placeholder}
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50 group-hover:text-primary-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command>
            <CommandInput placeholder={`Search ${label.toLowerCase()} by name or email…`} />
            <CommandList>
              <CommandEmpty>{loading ? "Loading…" : "No results."}</CommandEmpty>
              <CommandGroup>
                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${item.label} ${item.sublabel ?? ""}`}
                    onSelect={() => {
                      onSelect(item.id, item.label);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === item.id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.sublabel && (
                      <span className="ml-auto truncate text-xs text-muted-foreground">
                        {item.sublabel}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </Field>
  );
}

function ToggleField({
  checked,
  label,
  onCheckedChange,
}: {
  checked: boolean;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 sm:col-span-2">
      <Checkbox checked={checked} onCheckedChange={(value) => onCheckedChange(value === true)} />
      <Label className="text-sm text-foreground">{label}</Label>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-display text-sm uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "space-y-2 sm:col-span-2" : "space-y-2"}>
      <Label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
