// The room supplies add-on: its test plan and rules.
import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions } from "@/lib/actions";
import { balanceAt, maySupply, onHand, pageAccess, spaceSupplies, stockValue, supplyItems, supplyType, unitCost, type WorkspaceState } from "@/lib/domain";
import { periodRange, postedMoves, stockSummary, totals } from "@/lib/metrics";
import { DEMO_WORKSPACES, buildWorkspace } from "@/templates";

let state: WorkspaceState;
let a: Actions;
beforeEach(() => {
  state = buildWorkspace(DEMO_WORKSPACES[0]);
  a = createActions(
    () => state,
    (next) => {
      state = next;
    },
  );
  state.cur = "u7"; // Housekeeping
});
const user = (id: string) => state.users.find((u) => u.id === id)!;
const KIT = "i13";
const DENTAL = "i12";
const posted = (ref: string) => state.mv.filter((m) => m.ref === ref);

describe("sample data", () => {
  it("seeds three kits into each guest room and keeps 18 in stock", () => {
    expect(onHand(state, KIT)).toBe(18);
    for (const room of ["r1", "r2", "r3", "r5"]) {
      expect(state.mv.find((m) => m.ref === `RM-${room}-K1`)).toMatchObject({ item: KIT, qty: 3, space: room, status: "posted" });
      expect(spaceSupplies(state, room).length).toBeGreaterThan(20);
    }
    expect(spaceSupplies(state, "r4")).toHaveLength(0);
  });

  it("values a kit from its components and checks it at inspection", () => {
    expect(unitCost(state, KIT)).toBe(19);
    expect(unitCost(state, DENTAL)).toBe(5);
    expect(state.cfg.checklistTemplates.find((t) => t.key === "guest-room")!.lines.at(-1)).toEqual({ n: "Amenity kit", e: 1 });
  });

  it("grants room.supply to housekeeping and supervisors only", () => {
    expect(state.cfg.roles.filter((r) => r.perms.includes("room.supply")).map((r) => r.key)).toEqual(["sup", "hk"]);
    expect(buildWorkspace(DEMO_WORKSPACES[1]).cfg.roles.some((r) => r.perms.includes("room.supply"))).toBe(false);
  });

  it.each([
    ["u1", true, false],
    ["u2", true, true],
    ["u7", true, true],
    ["u8", true, true],
    ["u9", true, false],
    ["u4", false, true],
  ])("%s: sees rooms %s, may supply %s", (id, sees, supplies) => {
    expect(pageAccess(state, user(id)).checklists).toBe(sees);
    expect(maySupply(state, user(id))).toBe(supplies);
  });
});

describe("supplying a room", () => {
  it("posts every line under one reference with one audit entry", () => {
    const entries = state.audit.length;
    const result = a.supplyRoom("r1", [{ item: KIT, qty: 1 }, { item: DENTAL, qty: 1 }], "");
    expect(result.msg).toBe("Mira 1 supplied: Room amenity kit 1 kit, Dental kit 1 pcs.");
    const moves = state.mv.slice(-2);
    expect(moves.map((m) => [m.item, m.qty, m.space, m.status, m.reason])).toEqual([
      [KIT, 1, "r1", "posted", "Placed in Mira 1"],
      [DENTAL, 1, "r1", "posted", "Placed in Mira 1"],
    ]);
    expect(moves[0].ref).toMatch(/^RM-MIRA1-\d{8}-1$/);
    expect(moves[1].ref).toBe(moves[0].ref);
    expect(onHand(state, KIT)).toBe(17);
    expect(state.audit).toHaveLength(entries + 1);
    expect(state.audit.at(-1)).toMatchObject({ action: "Supplied room" });
    expect(moves.reduce((n, m) => n + m.qty * unitCost(state, m.item), 0)).toBe(24);

    a.supplyRoom("r1", [{ item: DENTAL, qty: 1 }], "Late arrival");
    expect(state.mv.at(-1)!.ref).toMatch(/-2$/);
    expect(state.mv.at(-1)!.reason).toBe("Late arrival");
  });

  it("posts nothing when any line fails", () => {
    const before = state.mv.length;
    expect(a.supplyRoom("r1", [{ item: DENTAL, qty: 1 }, { item: KIT, qty: 99 }], "").msg).toBe(
      "Only 18 kit of Room amenity kit in stock. Assemble more in Recipes & kits first.",
    );
    expect(a.supplyRoom("r1", [{ item: KIT, qty: 0 }], "").ok).toBe(false);
    expect(a.supplyRoom("r1", [{ item: KIT, qty: 1 }, { item: KIT, qty: 1 }], "").msg).toContain("Each item once");
    expect(state.mv).toHaveLength(before);
  });

  it("refuses another department's stock, even when asked for directly", () => {
    expect(supplyItems(state, user("u7")).map((i) => i.name)).not.toContain("Chlorine bleach");
    expect(a.supplyRoom("r1", [{ item: "i7", qty: 1 }], "").msg).toBe("Chlorine bleach belongs to Laundry. Ask that department to issue it.");
    state.cur = "u9";
    expect(a.supplyRoom("r1", [{ item: KIT, qty: 1 }], "").msg).toBe("Your role can't supply rooms.");
  });

  it("takes the soonest expiry first and splits across batches", () => {
    const first = balanceAt(state, "i11", "l1", "B-SHAM-1");
    // A later delivery that expires sooner than the stock already there.
    state.cur = "u3";
    expect(a.postMove({ type: "receive", item: "i11", qty: 5, from: "", to: "l1", batch: "", expiry: "2027-01-15", ref: "GRN-S", reason: "" }).ok).toBe(true);
    const soon = state.mv.at(-1)!.batch;
    state.cur = "u7";
    expect(a.supplyRoom("r2", [{ item: "i11", qty: 7 }], "").ok).toBe(true);
    const ref = state.mv.at(-1)!.ref;
    expect(posted(ref).map((m) => [m.batch, m.qty])).toEqual([
      [soon, 5],
      ["B-SHAM-1", 2],
    ]);
    expect(balanceAt(state, "i11", "l1", "B-SHAM-1")).toBe(first - 2);
  });

  it("rejects an archived room and says when no movement type can be used", () => {
    state.cfg.spaces.find((x) => x.id === "r3")!.archived = true;
    expect(a.supplyRoom("r3", [{ item: KIT, qty: 1 }], "").msg).toBe("That room doesn't exist or is archived.");
    state.cfg.moveTypes = state.cfg.moveTypes.filter((t) => !["issue", "sale"].includes(t.key));
    expect(supplyType(state)).toBeUndefined();
    expect(a.supplyRoom("r1", [{ item: KIT, qty: 1 }], "").msg).toContain("No movement type takes stock out of a store");
  });

  it("never uses a type that needs approval or a reason", () => {
    for (const t of state.cfg.moveTypes) if (t.key === "issue") t.approval = "always";
    expect(supplyType(state)!.key).toBe("sale");
  });
});

describe("kit value in figures", () => {
  const today = () => periodRange("month", "", "", Date.now(), "Africa/Accra")!;

  it("counts stock placed in rooms as stock used, kits at GHS 19", () => {
    const before = totals(state, postedMoves(state, today())).used;
    const value = stockValue(state);
    expect(a.supplyRoom("r1", [{ item: KIT, qty: 1 }, { item: DENTAL, qty: 1 }], "").ok).toBe(true);
    expect(totals(state, postedMoves(state, today())).used).toBeCloseTo(before + 24, 6);
    expect(stockValue(state)).toBeCloseTo(value - 24, 6);
    const row = stockSummary(state, today()).rows.find((r) => r.item.id === KIT)!;
    expect(row.value).toBe(17 * 19);
  });

  it("keeps the value when the kit recipe is paused or being edited", () => {
    state.recipes.find((r) => r.output === KIT)!.active = false;
    expect(unitCost(state, KIT)).toBe(19);
  });

  it("uses the item's own cost when it has one", () => {
    state.items.find((i) => i.id === KIT)!.cost = 25;
    expect(unitCost(state, KIT)).toBe(25);
  });
});

describe("For room on an ordinary movement", () => {
  const issue = { item: DENTAL, qty: 1, from: "l1", to: "", batch: "", expiry: "", ref: "", reason: "" };

  it("tags an issue and keeps the usual rules", () => {
    state.cur = "u2";
    expect(a.postMove({ ...issue, type: "issue", space: "r2" }).ok).toBe(true);
    expect(state.mv.at(-1)!.space).toBe("r2");
    expect(state.audit.at(-1)!.detail).toContain("→ Mira 2");
    expect(a.postMove({ ...issue, type: "issue", qty: 10_000, space: "r2" }).msg).toContain("Stock can't go negative");
  });

  it("refuses a room on stock that stays in a store or does not leave one", () => {
    state.cur = "u2";
    expect(a.postMove({ ...issue, type: "transfer", to: "l2", space: "r2" }).msg).toBe("Only stock going out of a store can be put into a room.");
    expect(a.postMove({ ...issue, type: "issue", space: "nowhere" }).msg).toBe("That room doesn't exist or is archived.");
  });
});
