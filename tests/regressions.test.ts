// Defects found in review. Each one reproduces the original failure.
import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions } from "../src/lib/actions";
import { balanceAt, countCoverage, type WorkspaceState } from "../src/lib/domain";
import { buckets, periodRange, postedMoves, totals } from "../src/lib/metrics";
import { migrate } from "../src/lib/migrate";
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
const as = (id: string) => {
  state.cur = id;
};
const ever = { t0: 0, t1: Date.now() + 864e5 };

describe("counting again before approval", () => {
  it("does not stack a second stock adjustment on a waiting one", () => {
    as("u4");
    const system = balanceAt(state, "i1", "l2");
    const line = { item: "i1", batch: "", exp: system, cnt: system - 2 };
    expect(a.submitCount("l2", [line]).ok).toBe(true);
    const again = a.submitCount("l2", [line]);
    expect(again.ok).toBe(false);
    expect(again.msg).toContain("still waiting for approval");
    expect(state.mv.filter((m) => m.type === "adjust" && m.item === "i1" && m.status === "pending")).toHaveLength(1);
    // A line that matches does not block counting the rest of the store.
    expect(a.submitCount("l2", [{ ...line, cnt: system }]).ok).toBe(true);
  });

  it("does not stack reusable variances either", () => {
    as("u6");
    const line = { item: "L3", batch: "", exp: 72, cnt: 70 };
    expect(a.submitReusableCount("Clean store", [line]).ok).toBe(true);
    expect(a.submitReusableCount("Clean store", [line]).msg).toContain("still waiting for approval");
  });
});

describe("settings changes keep records consistent", () => {
  it("keeps a removed permission removed after reload", () => {
    as("u10");
    a.togglePerm("rec", "checklist.view");
    const reloaded = migrate(JSON.parse(JSON.stringify(state)));
    expect(reloaded.cfg.roles.find((r) => r.key === "rec")!.perms).not.toContain("checklist.view");
  });

  it("renames a unit on the items that use it", () => {
    as("u10");
    a.listRename("units", "kg", "Kg");
    expect(state.items.some((i) => i.unit === "kg")).toBe(false);
    expect(a.listRemove("units", "Kg").msg).toContain("still in use");
  });

  it("does not rewrite past figures when a movement rule changes", () => {
    const before = totals(state, postedMoves(state, ever));
    as("u10");
    expect(a.updateMoveType("waste", { approval: { above: 5 }, reason: false }).ok).toBe(true);
    expect(totals(state, postedMoves(state, ever))).toEqual(before);
    // Movements posted from now on follow the new rule.
    as("u4");
    a.postMove({ type: "waste", item: "i1", qty: 1, from: "l2", to: "", batch: "", expiry: "", ref: "", reason: "" });
    const after = totals(state, postedMoves(state, ever));
    expect(after.writeOffs).toBeCloseTo(before.writeOffs, 6);
    expect(after.used).toBeGreaterThan(before.used);
    // A second change leaves those as they were posted.
    as("u10");
    a.updateMoveType("waste", { approval: "always", reason: true });
    expect(totals(state, postedMoves(state, ever)).used).toBeCloseTo(after.used, 6);
  });

  it("will not remove a location that a waiting movement points at", () => {
    as("u10");
    a.addLocation("Overflow");
    const added = state.cfg.locations.at(-1)!.id;
    a.updateMoveType("transfer", { approval: "always" });
    as("u3");
    expect(a.postMove({ type: "transfer", item: "i1", qty: 1, from: "l2", to: added, batch: "", expiry: "", ref: "", reason: "" }).ok).toBe(true);
    as("u10");
    expect(a.removeLocation(added).msg).toContain("waiting for approval");
  });

  it("carries place renames to equipment and its counts", () => {
    as("u10");
    a.listRename("assetPlaces", "Laundry", "Wash house");
    expect(state.assets.filter((x) => x.where === "Wash house").length).toBeGreaterThan(0);
    as("u2");
    a.saveSpace({ id: "r2", name: "Mira Two", kind: "Guest room", template: "guest-room" });
    expect(state.counts.find((c) => c.no === "C-3")!.loc).toBe("Mira Two");
    expect(countCoverage(state).find((c) => c.kind === "asset" && c.scope === "Mira Two")!.last?.no).toBe("C-3");
  });

  it("leaves a room alone when a store with the same name is renamed", () => {
    as("u10");
    a.renameLocation("l6", "Roof store");
    expect(state.assets.find((x) => x.code === "A-0008")!.where).toBe("Solarium");
  });
});

describe("equipment", () => {
  it("cannot retire an asset reported missing by a count", () => {
    as("u9");
    a.submitAssetCount("Solarium", [{ item: "A-0008", batch: "", exp: 1, cnt: 0, found: false, cond: "Working" }]);
    expect(a.retireAsset("A-0008", "Disposed").msg).toBe("Close its open issues first.");
  });
});

describe("partial counts", () => {
  it("do not mark the whole store as counted", () => {
    const store = () => countCoverage(state).find((c) => c.kind === "stock" && c.scope === "l1")!;
    expect(store().last).toBeUndefined();
    as("u2");
    a.submitCount("l1", [{ item: "i10", batch: "", exp: 1, cnt: 1 }], { partial: true });
    expect(store().last).toBeUndefined();
    expect(store().due).toBe(true);
  });
});

describe("report ranges", () => {
  it("refuses a half-typed year", () => {
    expect(periodRange("custom", "0202-11-05", "2026-12-05", Date.now(), "Africa/Accra")).toBeNull();
    const long = periodRange("custom", "2022-01-01", "2026-12-01", Date.now(), "Africa/Accra")!;
    expect(buckets(long, "Africa/Accra").length).toBeLessThan(70);
  });
});

describe("found stock", () => {
  it("is not called a write-off", () => {
    as("u6");
    a.submitReusableCount("Clean store", [{ item: "L3", batch: "", exp: 72, cnt: 74 }]);
    as("u2");
    a.decide("r", state.revents.at(-1)!.id, true);
    expect(state.audit.at(-1)!.detail).toContain("found in count");
    expect(state.audit.at(-1)!.detail).not.toContain("write-off");
  });
});
