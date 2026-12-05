// Controls taken from the Elysium requirements: department-limited counts,
// approval to retire equipment, and a repair issue when equipment fails.
import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions } from "@/lib/actions";
import { balanceAt, countCoverage, pendingCount, type WorkspaceState } from "@/lib/domain";
import { approvalRecords } from "@/lib/metrics";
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
});
const as = (id: string) => {
  state.cur = id;
};
const asset = (code: string) => state.assets.find((x) => x.code === code)!;
const openIssuesFor = (code: string) => state.inc.filter((i) => i.status !== "Resolved" && i.item.endsWith(`(${code})`));

describe("counting is limited to your own department", () => {
  const beer = () => [{ item: "i4", batch: "B-1001", exp: balanceAt(state, "i4", "l3", "B-1001"), cnt: 0 }];

  it("refuses another department's stock, submitted or drafted", () => {
    as("u4"); // Kitchen
    expect(a.submitCount("l3", beer()).msg).toBe("You can only count Kitchen items.");
    expect(a.saveCountDraft("stock", "l3", beer(), false).ok).toBe(false);
  });

  it("lets roles covering every department count anything", () => {
    as("u2");
    expect(a.submitCount("l3", beer()).ok).toBe(true);
  });

  it("leaves a shared store due after one department counts its share", () => {
    state.items.find((i) => i.id === "i1")!.dept = "Reception";
    as("u4");
    expect(a.submitCount("l2", [{ item: "i2", batch: "", exp: balanceAt(state, "i2", "l2"), cnt: balanceAt(state, "i2", "l2") }]).ok).toBe(true);
    expect(state.counts.at(-1)!.partial).toBe(true);
    expect(countCoverage(state).find((c) => c.kind === "stock" && c.scope === "l2")!.last?.id).not.toBe(state.counts.at(-1)!.id);
  });
});

describe("retiring equipment needs another person", () => {
  it("keeps it in service until approved", () => {
    const before = pendingCount(state);
    as("u9"); // Maintenance
    expect(a.retireAsset("A-0007", "Stolen or lost").msg).toContain("sent for approval");
    expect(asset("A-0007").retired).toBeUndefined();
    expect(pendingCount(state)).toBe(before + 1);
    expect(a.retireAsset("A-0007", "Disposed").msg).toContain("already waiting");
    const request = asset("A-0007").retirements![0];
    expect(a.decide("a", request.id, true).msg).toBe("Your role can't approve.");
    as("u2");
    expect(a.decide("a", request.id, true).ok).toBe(true);
    expect(asset("A-0007").retired).toMatchObject({ by: "u9", reason: "Stolen or lost" });
    expect(approvalRecords(state).some((r) => r.actor === "u9" && r.approver === "u2" && r.decidedAt)).toBe(true);
  });

  it("blocks self-approval and needs a note to reject", () => {
    as("u2");
    a.retireAsset("A-0007", "Sold");
    const id = asset("A-0007").retirements![0].id;
    expect(a.decide("a", id, true).msg).toBe("You raised this one. Someone else must decide.");
    as("u1");
    expect(a.decide("a", id, false).msg).toBe("Say why you're rejecting it.");
    expect(a.decide("a", id, false, "Still in use").ok).toBe(true);
    expect(asset("A-0007").retired).toBeUndefined();
    expect(asset("A-0007").retirements![0]).toMatchObject({ status: "rejected", note: "Still in use" });
  });
});

describe("faulty equipment raises a repair issue", () => {
  it("opens one when the condition worsens, and only one", () => {
    as("u9");
    expect(a.updateAsset("A-0006", { cond: "Not working", inst: true, where: "Laundry" }, "").ok).toBe(true);
    expect(openIssuesFor("A-0006")).toMatchObject([{ kind: "Not working", src: "Equipment", area: "Laundry" }]);
    a.updateAsset("A-0006", { cond: "Damaged", inst: true, where: "Laundry" }, "");
    expect(openIssuesFor("A-0006")).toHaveLength(1);
  });

  it("opens one on registration and from an equipment count", () => {
    as("u9");
    a.registerAsset({ code: "FAN-001", name: "Fan", category: "Fan", where: "Solarium", serial: "", cond: "Damaged", inst: true });
    expect(openIssuesFor("FAN-001")).toHaveLength(1);
    a.submitAssetCount("Solarium", [{ item: "A-0008", batch: "", exp: 1, cnt: 1, found: true, cond: "Damaged" }]);
    expect(openIssuesFor("A-0008")).toHaveLength(1);
  });

  it("does not add a second issue where one is already open", () => {
    const open = () => state.inc.filter((i) => i.status !== "Resolved").length;
    const before = open();
    as("u9");
    a.updateAsset("A-0005", { cond: "Damaged", inst: true, where: "Laundry" }, "");
    expect(open()).toBe(before);
  });
});
