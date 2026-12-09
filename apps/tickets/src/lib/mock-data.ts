export type TicketStatus =
  | "Open"
  | "In Progress"
  | "On Hold"
  | "Pending Part Replacement"
  | "Resolved"
  | "Closed";
export type Priority = "High" | "Medium" | "Low";
export type Channel = "Web" | "Email" | "Phone" | "Chat";

export const ALL_STATUSES: TicketStatus[] = [
  "Open",
  "In Progress",
  "On Hold",
  "Pending Part Replacement",
  "Resolved",
  "Closed",
];

/** Guided workflow — which states a ticket may transition to from each state. */
export const STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  Open: ["In Progress", "On Hold"],
  "In Progress": ["On Hold", "Pending Part Replacement", "Resolved"],
  "On Hold": ["In Progress"],
  "Pending Part Replacement": ["In Progress", "Resolved"],
  Resolved: ["Closed", "In Progress"], // "In Progress" = Reopen
  Closed: ["In Progress"], // Reopen
};

export function isValidTransition(from: TicketStatus, to: TicketStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function transitionLabel(from: TicketStatus, to: TicketStatus): string {
  if ((from === "Resolved" || from === "Closed") && to === "In Progress") return "Reopen";
  return to;
}

export interface Note {
  id: string;
  author: string;
  createdAt: string; // ISO
  text: string;
  pinned: boolean;
}
export interface Message {
  id: string;
  author: string;
  createdAt: string;
  text: string;
  direction: "in" | "out"; // in = requester, out = agent
}
export interface Attachment {
  id: string;
  name: string;
  size: number; // bytes
  mime: string;
  addedAt: string;
  addedBy: string;
  dataUrl?: string;
  thumbnailUrl?: string;
}
export type ActivityKind =
  | "created"
  | "status"
  | "assigned"
  | "note"
  | "message"
  | "attachment"
  | "resolved"
  | "reopened";
export interface ActivityEntry {
  id: string;
  at: string;
  kind: ActivityKind;
  text: string;
  state?: "done" | "current" | "pending";
}

export interface Requester {
  name: string;
  email: string;
  phone: string;
  company?: string;
}

export interface Ticket {
  id: string; // TK-####
  ticketNumber?: string | null;
  subject: string;
  description: string;
  category: string;
  team: string;
  channel: Channel;
  referenceId: string;
  priority: Priority;
  status: TicketStatus;
  openedAt: string;
  resolvedAt?: string | null;
  closedAt?: string | null;
  slaDue: string;
  assignee: string; // employee fullName
  // ATM-support custom fields (raw BILLING_BANK/BILLING_BANK_BRANCH ids — resolve to
  // names separately, e.g. via useBankBranchLabels). AddTech-internal; see isAddTechUser.
  bankId?: string | null;
  bankBranchId?: string | null;
  requester: Requester;
  notes: Note[];
  messages: Message[];
  attachments: Attachment[];
  activity: ActivityEntry[];
}

export interface Employee {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  available: boolean;
  assignedTickets: number;
  role?: string;
  department?: string;
  managerId?: string | null;
  joinedAt?: string; // ISO date
  timezone?: string;
}

export const employees: Employee[] = [
  {
    id: "6805b8db-33db-4864-899a-92f2d35e5ee0",
    fullName: "Louis Akuffo",
    email: "lakuffo@ticketly.io",
    phone: "0201 893 015",
    available: false,
    assignedTickets: 4,
    role: "Lead Agent",
    department: "Customer Success",
    managerId: null,
    joinedAt: "2021-02-14",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1001",
    fullName: "Kofi Suleiman",
    email: "ksuleiman@ticketly.io",
    phone: "0558 151 395",
    available: true,
    assignedTickets: 4,
    role: "Senior Agent",
    department: "Customer Success",
    managerId: "AG-1005",
    joinedAt: "2022-04-03",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1006",
    fullName: "Isaac Asmah",
    email: "iasmah@ticketly.io",
    phone: "0547 773 803",
    available: true,
    assignedTickets: 3,
    role: "Senior Agent",
    department: "Customer Success",
    managerId: "AG-1005",
    joinedAt: "2022-09-11",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1007",
    fullName: "Agyei Baiden",
    email: "abaiden@ticketly.io",
    phone: "0544 684 103",
    available: true,
    assignedTickets: 4,
    role: "Agent",
    department: "Customer Success",
    managerId: "6805b8db-33db-4864-899a-92f2d35e5ee0",
    joinedAt: "2023-06-20",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1008",
    fullName: "Elena Mensah",
    email: "emensah@ticketly.io",
    phone: "0244 112 887",
    available: true,
    assignedTickets: 2,
    role: "Specialist",
    department: "Customer Success",
    managerId: "AG-1005",
    joinedAt: "2023-08-01",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1002",
    fullName: "William Owusu",
    email: "wowusu@ticketly.io",
    phone: "0208 509 057",
    available: true,
    assignedTickets: 3,
    role: "Agent",
    department: "Customer Success",
    managerId: "AG-1001",
    joinedAt: "2023-01-15",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1003",
    fullName: "Douglas Otabil",
    email: "dotabil@ticketly.io",
    phone: "0248 046 738",
    available: false,
    assignedTickets: 2,
    role: "Agent",
    department: "Customer Success",
    managerId: "6805b8db-33db-4864-899a-92f2d35e5ee0",
    joinedAt: "2023-11-02",
    timezone: "Africa/Accra",
  },
  {
    id: "AG-1004",
    fullName: "Samuel Nhyira",
    email: "snhyira@ticketly.io",
    phone: "0248 043 207",
    available: false,
    assignedTickets: 3,
    role: "Agent",
    department: "Customer Success",
    managerId: "AG-1006",
    joinedAt: "2024-02-19",
    timezone: "Africa/Accra",
  },
];

/* ────────── People lookups ────────── */
export function findEmployee(id: string): Employee | undefined {
  return employees.find((e) => e.id === id);
}
export function findEmployeeByName(name: string): Employee | undefined {
  return employees.find((e) => e.fullName === name);
}
export function getManager(emp: Employee): Employee | undefined {
  return emp.managerId ? findEmployee(emp.managerId) : undefined;
}
export function getAncestors(emp: Employee): Employee[] {
  // top → … → direct manager (excludes emp itself)
  const chain: Employee[] = [];
  let cur = getManager(emp);
  while (cur) {
    chain.unshift(cur);
    cur = getManager(cur);
  }
  return chain;
}
export function getDirectReports(emp: Employee): Employee[] {
  return employees.filter((e) => e.managerId === emp.id);
}
export function getDepartmentMembers(dept?: string): Employee[] {
  if (!dept) return [];
  return employees.filter((e) => e.department === dept);
}

function iso(daysAgo: number, hoursAgo = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(d.getHours() - hoursAgo);
  return d.toISOString();
}

const sampleNotes = (id: string): Note[] => [
  {
    id: `${id}-n1`,
    author: "Barbara Wellington",
    createdAt: iso(0, 3),
    text: "Requester confirmed access window between 2–4pm. Coordinating with on-site contact.",
    pinned: true,
  },
  {
    id: `${id}-n2`,
    author: "Kofi Suleiman",
    createdAt: iso(0, 1),
    text: "Spare unit reserved from warehouse. Tracking #WH-552.",
    pinned: false,
  },
];
const sampleMessages = (id: string, requesterName: string): Message[] => [
  {
    id: `${id}-m1`,
    author: requesterName,
    createdAt: iso(1, 4),
    text: "Hi team — we're seeing intermittent failures on the device since this morning. Can someone take a look?",
    direction: "in",
  },
  {
    id: `${id}-m2`,
    author: "Kofi Suleiman",
    createdAt: iso(1, 2),
    text: "Thanks for the report. We've opened this ticket and an agent will be in touch within the hour.",
    direction: "out",
  },
  {
    id: `${id}-m3`,
    author: requesterName,
    createdAt: iso(0, 6),
    text: "Appreciated. The unit is in the lobby — front desk has been briefed.",
    direction: "in",
  },
];
const sampleActivity = (id: string, status: TicketStatus): ActivityEntry[] => {
  const base: ActivityEntry[] = [
    {
      id: `${id}-a1`,
      at: iso(2),
      kind: "created",
      text: "Ticket created via Email channel",
      state: "done",
    },
    {
      id: `${id}-a2`,
      at: iso(2),
      kind: "assigned",
      text: "Assigned to current agent",
      state: "done",
    },
  ];
  if (["In Progress", "On Hold", "Resolved", "Closed"].includes(status))
    base.push({
      id: `${id}-a3`,
      at: iso(1),
      kind: "status",
      text: "Status changed to In Progress",
      state: "done",
    });
  if (status === "On Hold")
    base.push({
      id: `${id}-a4`,
      at: iso(0, 5),
      kind: "status",
      text: "Status changed to On Hold",
      state: "current",
    });
  if (status === "Resolved")
    base.push({
      id: `${id}-a4`,
      at: iso(0, 1),
      kind: "resolved",
      text: "Marked as Resolved",
      state: "current",
    });
  if (status === "Closed") {
    base.push({
      id: `${id}-a4`,
      at: iso(0, 2),
      kind: "resolved",
      text: "Marked as Resolved",
      state: "done",
    });
    base.push({
      id: `${id}-a5`,
      at: iso(0, 1),
      kind: "status",
      text: "Status changed to Closed",
      state: "current",
    });
  }
  if (status === "Open")
    base.push({
      id: `${id}-a3`,
      at: iso(2),
      kind: "status",
      text: "Awaiting first response",
      state: "current",
    });
  if (status === "In Progress")
    base.push({
      id: `${id}-a4`,
      at: iso(0, 3),
      kind: "note",
      text: "Investigation underway",
      state: "current",
    });
  base.push({
    id: `${id}-aP`,
    at: "",
    kind: "status",
    text: "Resolution & close-out",
    state: status === "Closed" ? "done" : "pending",
  });
  return base;
};

const seed: Array<Omit<Ticket, "notes" | "messages" | "attachments" | "activity">> = [
  {
    id: "TK-2451",
    subject: "Login page returns 500 on staging",
    description:
      "Users on the staging environment hit a 500 error when submitting the login form. Occurs in Chrome and Safari. Started after this morning's deploy.",
    category: "Authentication",
    team: "Platform",
    channel: "Email",
    referenceId: "ENV-STG-01",
    priority: "High",
    status: "In Progress",
    openedAt: iso(0, 5),
    slaDue: iso(-1, 0),
    assignee: "Kofi Suleiman",
    requester: {
      name: "Naomi Adjei",
      email: "naomi@acme.co",
      phone: "+233 24 555 0101",
      company: "Acme Corp",
    },
  },
  {
    id: "TK-2452",
    subject: "Need help connecting Slack integration",
    description: "Trying to wire up the Slack app but the OAuth callback fails halfway through.",
    category: "Integrations",
    team: "Customer Success",
    channel: "Chat",
    referenceId: "INT-SLK-22",
    priority: "Medium",
    status: "Open",
    openedAt: iso(0, 2),
    slaDue: iso(-1, 0),
    assignee: "William Owusu",
    requester: {
      name: "James Addo",
      email: "james@brightline.io",
      phone: "+233 20 123 4455",
      company: "Brightline",
    },
  },
  {
    id: "TK-2453",
    subject: "Export to CSV missing custom fields",
    description: "When exporting tickets the custom fields are blank in the output file.",
    category: "Reporting",
    team: "Product",
    channel: "Web",
    referenceId: "RPT-EXP-09",
    priority: "Medium",
    status: "In Progress",
    openedAt: iso(1, 3),
    slaDue: iso(-2, 0),
    assignee: "Elena Mensah",
    requester: {
      name: "Anita Koranteng",
      email: "anita@fidelity.local",
      phone: "+233 26 778 9012",
      company: "Fidelity",
    },
  },
  {
    id: "TK-2454",
    subject: "Billing invoice for March missing line items",
    description: "March invoice shows the total but no breakdown by product.",
    category: "Billing",
    team: "Finance",
    channel: "Email",
    referenceId: "INV-2024-03",
    priority: "Low",
    status: "Open",
    openedAt: iso(0, 1),
    slaDue: iso(-3, 0),
    assignee: "Samuel Nhyira",
    requester: {
      name: "Mark Adjei",
      email: "mark@gcb.com.gh",
      phone: "+233 30 222 1100",
      company: "GCB Bank",
    },
  },
  {
    id: "TK-2455",
    subject: "Mobile app crashes on iOS 17.4 launch",
    description: "Repeatable crash on launch after the iOS 17.4 update. Crash logs attached.",
    category: "Mobile",
    team: "Mobile",
    channel: "Phone",
    referenceId: "iOS-17.4",
    priority: "High",
    status: "In Progress",
    openedAt: iso(0, 8),
    slaDue: iso(-1, 0),
    assignee: "Louis Akuffo",
    requester: {
      name: "Patience Mensah",
      email: "patience@ecobank.com",
      phone: "+233 24 901 3322",
      company: "Ecobank",
    },
  },
  {
    id: "TK-2456",
    subject: "Permission denied creating new workspace",
    description:
      "Owner account cannot create a new workspace — receives a permission denied error.",
    category: "Authentication",
    team: "Platform",
    channel: "Web",
    referenceId: "WS-CREATE-7",
    priority: "Medium",
    status: "On Hold",
    openedAt: iso(2, 0),
    slaDue: iso(-1, 0),
    assignee: "Isaac Asmah",
    requester: {
      name: "Yaw Owusu",
      email: "yaw@calbank.com",
      phone: "+233 27 800 5566",
      company: "CalBank",
    },
  },
  {
    id: "TK-2457",
    subject: "Webhook retries timing out after 30s",
    description:
      "The outbound webhook to our middleware times out after 30s. Need configurable timeout.",
    category: "Integrations",
    team: "Platform",
    channel: "Email",
    referenceId: "WH-OUT-02",
    priority: "Medium",
    status: "Resolved",
    openedAt: iso(3, 0),
    slaDue: iso(0, 0),
    assignee: "Agyei Baiden",
    requester: {
      name: "Kojo Asare",
      email: "kojo@stanbic.com",
      phone: "+233 26 444 2211",
      company: "Stanbic",
    },
  },
  {
    id: "TK-2458",
    subject: "Documentation typo on Quick Start page",
    description: "Step 3 says 'config.yaml' but it should be 'config.yml'.",
    category: "Documentation",
    team: "Docs",
    channel: "Web",
    referenceId: "DOCS-QS-3",
    priority: "Low",
    status: "Closed",
    openedAt: iso(7, 0),
    slaDue: iso(4, 0),
    assignee: "Douglas Otabil",
    requester: {
      name: "Akua Boateng",
      email: "akua@zennith.gh",
      phone: "+233 24 333 8800",
      company: "Zennith",
    },
  },
  {
    id: "TK-2459",
    subject: "Two-factor codes not delivering by SMS",
    description: "Users on the Vodafone network aren't receiving 2FA SMS codes.",
    category: "Authentication",
    team: "Platform",
    channel: "Phone",
    referenceId: "2FA-SMS-VOD",
    priority: "High",
    status: "Open",
    openedAt: iso(0, 0),
    slaDue: iso(-1, 0),
    assignee: "Kofi Suleiman",
    requester: {
      name: "Sarah Owusu",
      email: "sarah@accessbank.com",
      phone: "+233 20 567 1290",
      company: "Access Bank",
    },
  },
  {
    id: "TK-2460",
    subject: "Custom report scheduler not firing",
    description: "Scheduled weekly report did not run last Monday.",
    category: "Reporting",
    team: "Product",
    channel: "Email",
    referenceId: "RPT-SCH-W",
    priority: "Low",
    status: "On Hold",
    openedAt: iso(4, 0),
    slaDue: iso(-2, 0),
    assignee: "William Owusu",
    requester: {
      name: "Barbara Wellington",
      email: "barbara@ticketly.io",
      phone: "+233 27 110 8866",
    },
  },
  {
    id: "TK-2461",
    subject: "Single sign-on session timing out hourly",
    description: "Users are getting logged out hourly even with 'remember me' enabled.",
    category: "Authentication",
    team: "Platform",
    channel: "Chat",
    referenceId: "SSO-SES-1",
    priority: "Medium",
    status: "In Progress",
    openedAt: iso(1, 0),
    slaDue: iso(0, 0),
    assignee: "Elena Mensah",
    requester: {
      name: "James Addo",
      email: "james@brightline.io",
      phone: "+233 20 123 4455",
      company: "Brightline",
    },
  },
  {
    id: "TK-2462",
    subject: "Need account merge for duplicate org",
    description: "We accidentally created two orgs under the same domain. Please merge.",
    category: "Account",
    team: "Customer Success",
    channel: "Email",
    referenceId: "ORG-MERGE-A",
    priority: "Low",
    status: "Resolved",
    openedAt: iso(5, 0),
    slaDue: iso(2, 0),
    assignee: "Samuel Nhyira",
    requester: {
      name: "Patience Mensah",
      email: "patience@ecobank.com",
      phone: "+233 24 901 3322",
      company: "Ecobank",
    },
  },
];

export const tickets: Ticket[] = seed.map((t) => ({
  ...t,
  notes: sampleNotes(t.id),
  messages: sampleMessages(t.id, t.requester.name),
  attachments: [],
  activity: sampleActivity(t.id, t.status),
}));

export const STATUS_TONE: Record<TicketStatus, { bg: string; fg: string; dot: string }> = {
  Open: { bg: "#EFF4FF", fg: "#175CD3", dot: "#175CD3" },
  "In Progress": { bg: "#FFFAEB", fg: "#B54708", dot: "#F79009" },
  "On Hold": { bg: "#F4F3FF", fg: "#6941C6", dot: "#6941C6" },
  "Pending Part Replacement": { bg: "#FFF6ED", fg: "#B93815", dot: "#EF6820" },
  Resolved: { bg: "#ECFDF3", fg: "#067647", dot: "#12B76A" },
  Closed: { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" },
};

export const PRIORITY_TONE: Record<Priority, { bg: string; fg: string; dot: string }> = {
  High: { bg: "#FEF3F2", fg: "#D92D20", dot: "#D92D20" },
  Medium: { bg: "#EFF4FF", fg: "#175CD3", dot: "#175CD3" },
  Low: { bg: "#F2F4F7", fg: "#475467", dot: "#98A2B3" },
};

export function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
export function fmtRelative(iso: string): string {
  if (!iso) return "—";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

/** Legacy alias used by previous Interaction list; kept for backwards-compat consumers. */
export interface Interaction extends ActivityEntry {}
export const interactions: Interaction[] = tickets[0].activity;
