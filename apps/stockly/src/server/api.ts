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

export interface ServerWorkspace {
  organisation: string;
  /** How the organisation has set Stockly up. Empty if it hasn't. */
  settings: { name?: string; short?: string; template?: string; currency?: string; timezone?: string };
  me: Me;
  departments: string[];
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
  setUp: (setup: WorkspaceSetup) => call<{ setUp: boolean }>("workspace-setup", setup),
  record: (line: Line & { kind: "USE" | "RECEIVE" }) => call<{ onHand: number; alreadyRecorded: boolean }>("movements", line),
  askWriteOff: (line: Line) => call<{ waiting: boolean }>("write-offs", line),
  decide: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("decisions", { id, approve, note }),
};
