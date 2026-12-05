import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions } from "../src/lib/actions";
import { balanceAt, onHand, type WorkspaceState } from "../src/lib/domain";
import { monthCounts, stockRows, theoreticalVsActual } from "../src/lib/inventory";
import { DEMO_WORKSPACES, buildWorkspace } from "../src/templates";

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
});

describe("stock rows", () => {
  it("has one row per item whose batches add up to the total", () => {
    const rows = stockRows(state);
    expect(rows).toHaveLength(state.items.length);
    for (const row of rows) expect(row.lots.reduce((n, l) => n + l.qty, 0)).toBeCloseTo(row.total, 3);
  });

  it("marks an item with nothing on hand as Out", () => {
    state.mv = state.mv.filter((m) => m.item !== "i1");
    expect(stockRows(state).find((r) => r.item.id === "i1")!.status.label).toBe("Out");
  });
});

describe("receive, issue, count, approve", () => {
  it("moves the balance only when it should", () => {
    const start = balanceAt(state, "i1", "l2");
    const post = (type: string, qty: number, from: string, to: string) => a.postMove({ type, item: "i1", qty, from, to, batch: "", expiry: "", ref: "", reason: "" });

    state.cur = "u3";
    expect(post("receive", 10, "", "l2").ok).toBe(true);
    state.cur = "u4";
    expect(post("issue", 2.5, "l2", "").ok).toBe(true);
    expect(balanceAt(state, "i1", "l2")).toBe(start + 7.5);

    expect(a.submitCount("l2", [{ item: "i1", batch: "", exp: start + 7.5, cnt: start + 6.5 }]).ok).toBe(true);
    expect(balanceAt(state, "i1", "l2")).toBe(start + 7.5);
    const adjustment = state.mv.at(-1)!;
    state.cur = "u2";
    expect(a.decide("m", adjustment.id, true).ok).toBe(true);
    expect(balanceAt(state, "i1", "l2")).toBe(start + 6.5);
  });

  it("needs a note to reject, keeps it, and leaves stock alone", () => {
    const pending = state.mv.find((m) => m.status === "pending" && m.type === "waste")!;
    const before = onHand(state, pending.item);
    state.cur = "u2";
    expect(a.decide("m", pending.id, false).msg).toBe("Say why you're rejecting it.");
    expect(a.decide("m", pending.id, false, "Photo needed").ok).toBe(true);
    expect(state.mv.find((m) => m.id === pending.id)).toMatchObject({ status: "rejected", note: "Photo needed" });
    expect(state.audit.at(-1)!.detail).toContain("Photo needed");
    expect(onHand(state, pending.item)).toBe(before);
  });
});

describe("recipes and counts views", () => {
  it("deducts a sale's ingredients and shows them as used by recipes", () => {
    const used = () => theoreticalVsActual(state, 30).find((r) => r.item.id === "i1")!.recipes;
    const before = used();
    state.cur = "u4";
    expect(a.recordRecipe("rc1", 10, "l2", "POS-TEST").ok).toBe(true);
    expect(used()).toBeCloseTo(before + 1.5, 3);
    expect(a.recordRecipe("rc1", 1, "l2", "pos-test").msg).toContain("already recorded");
  });

  it("counts this month's submitted counts, not drafts", () => {
    const before = monthCounts(state).counts;
    state.cur = "u4";
    a.saveCountDraft("stock", "l2", [{ item: "i1", batch: "", exp: 1, cnt: NaN }], false);
    expect(monthCounts(state).counts).toBe(before);
    a.submitCount("l2", [{ item: "i1", batch: "", exp: 1, cnt: 1 }]);
    expect(monthCounts(state).counts).toBe(before + 1);
  });
});
