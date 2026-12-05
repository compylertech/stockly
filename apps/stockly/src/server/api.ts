// Calls to Stockly's BFF. The sign-in itself lives in a cookie this code cannot read.

export interface Me {
  userId: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
  departmentName: string | null;
}

export interface StockRow {
  itemId: string;
  locationId: string;
  sku: string;
  name: string;
  location: string;
  onHand: number;
  available: number;
}

export interface Recording {
  /** One per submission: sending it again records nothing more. */
  requestId: string;
  itemId: string;
  locationId: string;
  kind: "USE" | "RECEIVE";
  quantity: number;
  reason: string;
}

export interface WriteOff {
  id: string;
  itemSku: string;
  itemName: string;
  locationName: string;
  quantity: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedBy: string;
  requestedAt: string;
  mine: boolean;
  decisionNote: string | null;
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
  signIn: (email: string, password: string) => call<Me>("sign-in", { email, password }),
  signOut: () => call<{ signedOut: boolean }>("sign-out", {}),
  stock: () => call<{ rows: StockRow[]; more: boolean }>("stock"),
  askWriteOff: (line: Omit<Recording, "kind">) => call<{ waiting: boolean }>("write-offs", line),
  myWriteOffs: () => call<WriteOff[]>("write-offs"),
  waiting: () => call<WriteOff[]>("approvals"),
  decide: (id: string, approve: boolean, note: string) => call<{ decided: boolean }>("decisions", { id, approve, note }),
  record: (recording: Recording) => call<{ onHand: number; alreadyRecorded: boolean }>("movements", recording),
};
