// Frontdesk's way in: the suite's sign-in (one account for every app). Same calls as the other apps make.
export interface Workspace {
  code: string;
  name: string;
  template: string | null;
  role: string;
  modules?: string[];
}

/** Who has signed in, with the parts of the suite their organisation has. */
export interface Me {
  userId: string;
  email: string;
  name: string;
  roles?: string[];
  permissions: string[];
  modules?: string[] | null;
  organisation?: string;
}

/** Fired when the BFF says nobody is signed in any more. */
export const SIGNED_OUT = "frontdesk:signed-out";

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
  post<Me | { choose: Workspace[] }>("sign-in", { email: input.email, password: input.password, ...(input.organisation && { organisation: input.organisation }), ...(input.remember && { remember: true }) });

/** Asks for an emailed link to choose a new password. The answer is the same whether or not an account exists. */
export const requestPasswordReset = (email: string) => post<{ sent: boolean }>("forgot", { email });

export async function whoAmI(): Promise<Me | null> {
  try {
    const response = await fetch("/api/bff/me");
    return response.ok ? ((await response.json()) as Me) : null;
  } catch {
    return null;
  }
}

export async function signOut(): Promise<void> {
  await post("sign-out", {}).catch(() => {});
  window.dispatchEvent(new Event(SIGNED_OUT));
}
