// Ticketly's server functions, found by name, for the BFF to run for a signed-in person.
import * as alerts from "./api/alerts.functions.ts";
import * as clients from "./api/clients.functions.ts";
import * as contacts from "./api/contacts.functions.ts";
import * as credentials from "./api/credentials.functions.ts";
import * as notifications from "./api/notifications.functions.ts";
import * as people from "./api/people.functions.ts";
import * as push from "./api/push.functions.ts";
import * as roles from "./api/roles.functions.ts";
import * as attachments from "./api/ticket-attachments.functions.ts";
import * as comments from "./api/ticket-comments.functions.ts";
import * as tickets from "./api/tickets.functions.ts";
import type { ServerFn } from "./start.ts";

const isServerFn = (value: unknown): value is ServerFn<unknown, unknown> => typeof value === "function" && "serverFn" in value;

/** Every server function by its export name. Names are unique across the files, which is checked as they are gathered. */
export const ticketFunctions = new Map<string, ServerFn<unknown, unknown>>();
for (const [file, module] of Object.entries({ alerts, clients, contacts, credentials, notifications, people, push, roles, attachments, comments, tickets })) {
  for (const [name, value] of Object.entries(module)) {
    if (!isServerFn(value)) continue;
    if (ticketFunctions.has(name)) throw new Error(`Two server functions are named ${name} (second in ${file})`);
    ticketFunctions.set(name, value);
  }
}

export { caller, BackendError } from "./api/backend.server.ts";
export { attachFile, reportFile } from "./raw.ts";
