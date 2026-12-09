// What Ticketly's screens still ask of its sign-in: ending the session. The suite has one sign-in, so this is the suite's.
export async function logout(): Promise<void> {
  await fetch("/api/bff/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
}
