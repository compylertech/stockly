// How Ticketly's screens reach their data: each "server function" is a name sent to the suite's BFF, which runs Ticketly's own
// function for the signed-in person and answers with what it returned.
export class RpcError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "RpcError";
    this.code = code;
    this.status = status;
  }
}

/** Fired when the BFF says nobody is signed in any more: the app goes back to the suite's sign-in. */
export const SIGNED_OUT_EVENT = "tickets:signed-out";

async function call(name: string, data: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch("/api/bff/tickets/rpc", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, data }) });
  } catch {
    throw new RpcError("The server can't be reached. Check your connection and try again.", "SERVER_UNAVAILABLE", 0);
  }
  const body = await response.json().catch(() => null);
  if (response.ok) return body;
  if (body?.code === "SIGNED_OUT") window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  throw new RpcError(body?.message ?? "That couldn't be done.", body?.code ?? "ERROR", response.status);
}

/** A stand-in for a server function: called as `fn({ data })`, as in Ticketly. Its type is the real function's. */
export const rpc = <F>(name: string): F => ((options?: { data?: unknown }) => call(name, options?.data)) as F;
