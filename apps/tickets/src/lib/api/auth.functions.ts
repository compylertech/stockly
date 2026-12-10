// What Ticketly's sign-in screens ask of the suite's sign-in (the same account signs in to every app). Called as in Ticketly: `fn({ data })`.
import { SIGNED_OUT_EVENT } from "../rpc";

export interface Workspace {
  code: string;
  name: string;
  template: string | null;
  role: string;
  modules?: string[];
}

/** Who has signed in: the suite's description of them, with the parts of the suite their organisation has. */
export interface SignedIn {
  userId: string;
  email: string;
  name: string;
  roles?: string[];
  permissions: string[];
  modules?: string[] | null;
  organisation?: string;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("The server can't be reached. Check your connection and try again.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message ?? "That couldn't be done.");
  return result as T;
}

export const signIn = (input: { email: string; password: string; organisation?: string; remember?: boolean }) =>
  post<SignedIn | { choose: Workspace[] }>("sign-in", { email: input.email, password: input.password, ...(input.organisation && { organisation: input.organisation }), ...(input.remember && { remember: true }) });

/** Asks for an emailed link to choose a new password. The answer is the same whether or not an account exists. */
export const requestPasswordReset = ({ data }: { data: { email: string } }) => post<{ sent: boolean }>("forgot", { email: data.email });

export async function logout(): Promise<void> {
  await post("sign-out", {}).catch(() => {});
  // Back to this app's own sign-in, with nothing of the last person left on the page.
  window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
}
