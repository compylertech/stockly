// The suite's server, as this app uses it: who is signed in, signing in and out. Everything else goes through admin/api.ts.

export interface Me {
  userId: string;
  email: string;
  name: string;
  roles?: string[];
  permissions: string[];
  modules?: string[] | null;
  organisation?: string;
}

export interface Organisation {
  code: string;
  name: string;
}

export class BffError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/bff/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new BffError("SERVER_UNAVAILABLE", "The server couldn't be reached. Try again shortly.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new BffError(data?.code ?? "SERVER_UNAVAILABLE", data?.message ?? "The server couldn't be reached. Try again shortly.");
  return data as T;
}

export const suiteAuth = {
  /** The signed-in person, or null when nobody is (or the server cannot say). */
  me: (): Promise<Me | null> => call<Me>("me").catch(() => null),
  signIn: (email: string, password: string, organisation?: string, remember = false) =>
    call<Me | { choose: Organisation[] }>("sign-in", { email, password, organisation, remember }),
  signOut: () => call<{ signedOut: boolean }>("sign-out", {}).catch(() => undefined),
};
