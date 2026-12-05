// Reversing a wrong entry, and who may act as someone else.
import { beforeEach, describe, expect, it } from "vitest";
import { createActions } from "@/lib/actions";
import { balances, mayReverse, onHand, reversalOf, spaceSupplies, stockValue, type Move, type WorkspaceState } from "@/lib/domain";
import { periodRange, postedMoves, totals } from "@/lib/metrics";
import { newWorkspace } from "@/lib/workspace";
import { DEMO_WORKSPACES, buildWorkspace } from "@/templates";

let state: WorkspaceState;
const a = createActions(
  () => state,
  (next) => (state = next),
);
const as = (name: string) => (state.cur = state.users.find((u) => u.name === name)!.id);
const user = () => state.users.find((u) => u.id === state.cur)!;
const last = () => state.mv[state.mv.length - 1];
const month = () => totals(state, postedMoves(state, periodRange("month", "", "", Date.now(), "Africa/Accra")!));
const receive = (qty: number, ref = "") => a.postMove({ type: "receive", item: "i1", qty, from: "", to: "l2", batch: "", expiry: "", ref, reason: "" });
const approve = (move: Move) => a.decide("m", move.id, true);

beforeEach(() => {
  state = buildWorkspace(DEMO_WORKSPACES[0]);
  as("Kofi Asante");
});

describe("reversal", () => {
  it("changes nothing until someone else approves, then cancels the entry and keeps both", () => {
    const before = onHand(state, "i1");
    const received = month().received;
    expect(receive(1000, "GRN-X").ok).toBe(true);
    const wrong = last();

    expect(a.reverseMove(wrong.id, "  ").ok).toBe(false);
    expect(a.reverseMove(wrong.id, "Typed 1000 for 100").ok).toBe(true);
    const reversal = last();
    expect(reversal).toMatchObject({ type: "reversal", status: "pending", from: "l2", to: "", qty: 1000, reverses: wrong.id });
    expect(onHand(state, "i1")).toBe(before + 1000);
    expect(a.reverseMove(wrong.id, "Again").msg).toContain("already waiting");
    expect(approve(reversal).ok).toBe(false);

    as("Efua Sarpong");
    expect(approve(reversal).ok).toBe(true);
    expect(onHand(state, "i1")).toBe(before);
    expect(month().received).toBe(received);
    expect(state.mv.map((m) => m.id)).toEqual(expect.arrayContaining([wrong.id, reversal.id]));
    expect(a.reverseMove(wrong.id, "Again").msg).toContain("already reversed");
    expect(mayReverse(state, user(), reversal)).toBe(false);
  });

  it("frees the reference so the correct entry can be recorded", () => {
    receive(1000, "GRN-X");
    const wrong = last();
    expect(receive(100, "GRN-X").ok).toBe(false);
    a.reverseMove(wrong.id, "Wrong quantity");
    const reversal = last();
    expect(receive(100, "GRN-X").ok).toBe(false);
    as("Efua Sarpong");
    approve(reversal);
    as("Kofi Asante");
    expect(receive(100, "GRN-X").ok).toBe(true);
  });

  it("can be rejected, which leaves the entry reversible", () => {
    receive(5);
    const wrong = last();
    a.reverseMove(wrong.id, "Wrong item");
    const reversal = last();
    as("Efua Sarpong");
    expect(a.decide("m", reversal.id, false, "").ok).toBe(false);
    expect(a.decide("m", reversal.id, false, "It is right").ok).toBe(true);
    expect(reversalOf(state, wrong.id)).toBeUndefined();
    expect(mayReverse(state, user(), wrong)).toBe(true);
  });

  it("never takes stock below zero, when asked or when approved", () => {
    receive(50);
    const wrong = last();
    const all = balances(state).get("i1|l2|")!;
    const issue = (qty: number) => a.postMove({ type: "transfer", item: "i1", qty, from: "l2", to: "l1", batch: "", expiry: "", ref: "", reason: "" });
    expect(a.reverseMove(wrong.id, "Wrong").ok).toBe(true);
    const reversal = last();
    expect(issue(all - 10).ok).toBe(true);
    as("Efua Sarpong");
    expect(approve(reversal).ok).toBe(false);
    a.decide("m", reversal.id, false, "Recount");
    expect(a.reverseMove(wrong.id, "Wrong").msg).toContain("can't be reversed");
  });

  it("takes a reversed room supply out of the room and out of Stock used", () => {
    as("Efua Sarpong");
    const room = state.cfg.spaces[0];
    const supplies = spaceSupplies(state, room.id).length;
    const used = month().used;
    const value = stockValue(state);
    expect(a.supplyRoom(room.id, [{ item: "i13", qty: 1 }], "").ok).toBe(true);
    const wrong = last();
    expect(month().used).toBeGreaterThan(used);
    a.reverseMove(wrong.id, "Wrong room");
    const reversal = last();
    as("Kofi Asante");
    state.users.find((u) => u.id === state.cur)!.role = state.users.find((u) => u.name === "Efua Sarpong")!.role;
    expect(approve(reversal).ok).toBe(true);
    expect(month().used).toBeCloseTo(used, 6);
    expect(stockValue(state)).toBeCloseTo(value, 6);
    expect(spaceSupplies(state, room.id)).toHaveLength(supplies);
  });

  it("is limited to people who could have recorded it, and to plain entries", () => {
    receive(5);
    const wrong = last();
    as("Abena Ofori");
    expect(a.reverseMove(wrong.id, "No").ok).toBe(false);
    as("Efua Sarpong");
    for (const type of ["adjust", "recipe", "kit-make", "kit-use"])
      for (const move of state.mv.filter((m) => m.type === type)) expect(mayReverse(state, user(), move)).toBe(false);
  });
});

describe("switching user", () => {
  it("works for an administrator in a demo, and is written down against them", () => {
    as("Efua Sarpong");
    const admin = state.users.find((u) => state.cfg.roles.find((r) => r.key === u.role)!.perms.includes("settings.manage"))!;
    state.cur = admin.id;
    const target = state.users.find((u) => u.name === "Kofi Asante")!;
    expect(a.switchUser(target.id).ok).toBe(true);
    expect(state.cur).toBe(target.id);
    expect(state.audit.at(-1)).toMatchObject({ actor: admin.id, action: "Switched user" });
    expect(a.switchUser(admin.id).ok).toBe(false);
  });

  it("is refused outside the demo workspaces", () => {
    state = newWorkspace({
      name: "Harbour Inn",
      short: "HI",
      template: "hospitality",
      currency: "GHS",
      timezone: "Africa/Accra",
      modules: state.cfg.modules,
      start: "sample",
      adminName: "Ama Owusu",
      adminEmail: "",
    }).state;
    const other = state.users.find((u) => u.id !== state.cur)!;
    expect(a.switchUser(other.id).ok).toBe(false);
    expect(state.cur).toBe("u-owner");
  });
});
