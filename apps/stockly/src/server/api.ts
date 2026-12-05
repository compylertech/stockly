// Calls to Stockly's BFF. The sign-in itself lives in a cookie this code cannot read.

export interface Me {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  departmentName: string | null;
}

/** Quantities are whole numbers of the item's smallest unit; `metadata.factor` of them make one `metadata.unit`. */
export interface WorkspaceSetup {
  name: string;
  shortName: string;
  template: string;
  currency: string;
  timezone: string;
  departments: string[];
  stores: string[];
  roles: { key: string; label: string; abilities: string[] }[];
}

export interface Access {
  email: string;
  roleKey: string;
  departmentId: string | null;
  storeIds: string[];
  /** Said when HR shows their employment ended: they are employed again. */
  rehire: boolean;
}

export interface Staff {
  roles: { key: string; label: string }[];
  people: {
    userId: string;
    name: string;
    email: string;
    roleKey: string;
    departmentId: string | null;
    jobTitle: string | null;
    employmentStatus: string | null;
    /** HR's record, if there is one. */
    profileId: string | null;
    storeIds: string[];
  }[];
  /** Employees HR knows who have no Stockly role. */
  others: {
    userId: string;
    name: string;
    email: string;
    departmentId: string | null;
    jobTitle: string | null;
    employmentStatus: string | null;
    accountOn: boolean;
  }[];
}

export interface Invitation {
  firstName: string;
  lastName: string;
  email: string;
  roleKey: string;
  departmentId: string | null;
  /** Empty: the role's name is used. */
  jobTitle: string | null;
  hireDate: string | null;
  managerUserId: string | null;
  storeIds: string[];
}

export interface ItemFields {
  name: string;
  departmentId: string | null;
  unit: string;
  factor: number;
  reorder: number;
  cost: number;
  home: string;
}

export interface ServerWorkspace {
  organisation: string;
  /** How the organisation has set Stockly up. Empty if it hasn't. */
  settings: { name?: string; short?: string; template?: string; currency?: string; timezone?: string };
  me: Me;
  departments: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  stocks: { itemId: string; locationId: string; onHand: number }[];
  items: {
    id: string;
    sku: string;
    name: string;
    department: string | null;
    metadata: { unit?: string; factor?: number; reorder?: number; cost?: number; home?: string };
  }[];
  movements: {
    id: string;
    itemId: string;
    locationId: string;
    type: string;
    quantity: number;
    reason: string | null;
    at: string;
    actorId: string | null;
    actorName: string | null;
  }[];
  waiting: WriteOff[];
  mine: WriteOff[];
}

export interface WriteOff {
  id: string;
  itemId: string;
  locationId: string;
  quantity: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  requestedAt: string;
  mine: boolean;
  decisionNote: string | null;
}

export interface Organisation {
  code: string;
  name: string;
}

export interface Line {
  /** One per submission: sending it again does nothing more. */
  requestId: string;
  itemId: string;
  locationId: string;
  quantity: number;
  reason: string;
}

export class ServerError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const UNREACHABLE = "The server couldn't be reached. Try again shortly.";

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ServerError("SERVER_UNAVAILABLE", UNREACHABLE);
  }
  const data = await response.json().catch(() => null);
  // A page or proxy error that isn't the BFF's answer counts as unreachable.
  if (!response.ok || !data) throw new ServerError(data?.code ?? "SERVER_UNAVAILABLE", data?.message ?? UNREACHABLE);
  return data as T;
}

export const server = {
  me: () => call<Me>("me"),
  /** Someone with accounts in several organisations is first asked which. */
  signIn: (email: string, password: string, organisation?: string) => call<Me | { choose: Organisation[] }>("sign-in", { email, password, organisation }),
  signOut: () => call<{ signedOut: boolean }>("sign-out", {}),
  workspace: () => call<ServerWorkspace>("workspace"),
  staff: () => call<Staff>("staff"),
  invite: (invitation: Invitation) => call<{ invited: boolean }>("staff", invitation),
  giveAccess: (access: Access) => call<{ given: boolean }>("staff/access", access),
  endEmployment: (profileId: string, reason: string) => call<{ ended: boolean }>("staff/end", { profileId, reason }),
  suspend: (profileId: string, suspended: boolean) => call<{ suspended: boolean }>("staff/suspend", { profileId, suspended }),
  sendLink: (email: string) => call<{ sent: boolean }>("staff/resend", { email }),
  setPassword: (token: string, organisation: string, password: string) => call<{ set: boolean }>("password", { token, organisation, password }),
  addItem: (item: ItemFields & { sku: string }) => call<{ saved: boolean }>("items", item),
  changeItem: (item: ItemFields & { id: string }) => call<{ saved: boolean }>("item-update", item),
  setUp: (setup: WorkspaceSetup) => call<{ setUp: boolean }>("workspace-setup", setup),
  record: (line: Line & { kind: "USE" | "RECEIVE" }) => call<{ onHand: number; alreadyRecorded: boolean }>("movements", line),
  askWriteOff: (line: Line) => call<{ waiting: boolean }>("write-offs", line),
  decide: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("decisions", { id, approve, note }),
};
