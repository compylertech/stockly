import { describe, expect, it } from "vitest";
import { appsFor } from "@stockly/ui";

/** An app is offered only when the organisation has it AND the person's role allows it. */
describe("which apps an account may open", () => {
  const admin = { roles: ["ADMIN"], permissions: ["POS_SELL"] };
  const cashier = { roles: ["STOCKLY_STAFF"], permissions: ["POS_SELL"] };

  it("offers what the role allows when the organisation has not been set up", () => {
    expect(appsFor({ ...admin, modules: null })).toEqual(["pos", "stockly"]);
    expect(appsFor(admin)).toEqual(["pos", "stockly"]);
    expect(appsFor({ roles: ["STOCKLY_STAFF"], permissions: [], modules: null })).toEqual(["stockly"]);
    expect(appsFor({ roles: ["AUTH_REGULAR_USER"], permissions: [] })).toEqual([]);
  });

  it("drops an app the organisation doesn't have, whatever the role", () => {
    expect(appsFor({ ...admin, modules: ["STOCKLY"] })).toEqual(["stockly"]);
    expect(appsFor({ ...admin, modules: ["POS"] })).toEqual(["pos"]);
    expect(appsFor({ ...cashier, modules: ["STOCKLY", "POS"] })).toEqual(["pos", "stockly"]);
    // An organisation with only ticketing offers neither of these two, only Tickets.
    expect(appsFor({ ...admin, modules: ["TICKETING"] })).toEqual(["tickets"]);
  });

  it("lists Frontdesk first, then POS, Tickets and Stockly, and Frontdesk only to an organisation that has it by name", () => {
    expect(appsFor({ ...admin, modules: ["STOCKLY", "POS", "TICKETING", "FRONTDESK"] })).toEqual(["frontdesk", "pos", "tickets", "stockly"]);
    expect(appsFor({ ...admin, modules: ["STOCKLY", "POS"] })).toEqual(["pos", "stockly"]);
    expect(appsFor({ ...admin, modules: null })).not.toContain("frontdesk");
  });

  it("offers Tickets only to an organisation that has been given it by name", () => {
    expect(appsFor({ ...admin, modules: ["STOCKLY", "POS", "TICKETING"] })).toEqual(["pos", "tickets", "stockly"]);
    expect(appsFor({ roles: ["AUTH_MANAGER"], permissions: [], modules: ["TICKETING"] })).toEqual(["tickets"]);
    // Not set up: nothing says it has Tickets.
    expect(appsFor({ roles: ["AUTH_MANAGER"], permissions: [], modules: null })).toEqual([]);
    expect(appsFor({ ...admin, modules: null })).toEqual(["pos", "stockly"]);
  });
});
