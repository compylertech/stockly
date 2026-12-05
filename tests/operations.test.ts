import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions } from "../src/lib/actions";
import { lineGaps, nextAssetCode, reusablePositions, type InspectionLine, type WorkspaceState } from "../src/lib/domain";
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

const line = (patch: Partial<InspectionLine>): InspectionLine => ({ n: "Iron", e: 2, f: 2, w: true, i: true, intact: true, note: "", ...patch });

describe("checklists", () => {
  it("raises one finding per gap", () => {
    expect(lineGaps(line({}))).toEqual([]);
    expect(lineGaps(line({ f: 1, w: false, i: false, intact: false })).map((g) => g.kind)).toEqual([
      "Missing / not observed",
      "Not installed",
      "Not working",
      "Damaged",
    ]);
    // Nothing found means only "missing": there is nothing to be broken.
    expect(lineGaps(line({ f: 0, w: false, intact: false }))).toEqual([{ kind: "Missing / not observed", qty: 2 }]);
  });

  it("lets someone other than the reporter resolve, with a note", () => {
    state.cur = "u7";
    expect(a.submitChecklist("r2", "Routine", [line({ intact: false })]).msg).toContain("1 separate finding");
    const issue = state.inc.at(-1)!;
    expect(issue).toMatchObject({ area: "Mira 2", kind: "Damaged", status: "Open" });
    expect(a.updateIssue(issue.id, "Resolved", "Fixed").msg).toBe("Your role can't update issues.");
    state.cur = "u2";
    expect(a.updateIssue(issue.id, "Resolved", " ").msg).toContain("Add a note");
    expect(a.updateIssue(issue.id, "In repair", "").ok).toBe(true);
    expect(a.updateIssue(issue.id, "Resolved", "Replaced").ok).toBe(true);
    expect(state.inc.at(-1)!.hist.map((h) => h.note)).toEqual(["In repair", "Replaced"]);
  });
});

describe("assigning issues", () => {
  it("is for people who manage issues, and is recorded", () => {
    const issue = () => state.inc.find((i) => i.status !== "Resolved")!;
    state.cur = "u7";
    expect(a.assignIssue(issue().id, "u9").msg).toBe("Your role can't assign issues.");
    state.cur = "u2";
    expect(a.assignIssue(issue().id, "u7").msg).toBe("Choose someone who can manage issues.");
    expect(a.assignIssue(issue().id, "u9").ok).toBe(true);
    expect(issue().assignee).toBe("u9");
    expect(issue().hist.at(-1)!.note).toBe("Assigned to Kojo Nkrumah");
    expect(state.audit.at(-1)).toMatchObject({ action: "Issue assigned" });
    expect(a.assignIssue(issue().id, "").ok).toBe(true);
    expect(issue().assignee).toBeUndefined();
  });

  it("does not apply to resolved issues", () => {
    state.cur = "u2";
    const resolved = state.inc.find((i) => i.status === "Resolved")!;
    expect(a.assignIssue(resolved.id, "u9").msg).toBe("This issue is already resolved.");
  });
});

describe("reusables", () => {
  it("moves a write-off only after approval and keeps ownership", () => {
    const before = reusablePositions(state).L2;
    state.cur = "u7";
    expect(a.moveReusable("L2", "In rooms", "Lost (written off)", 2, "", "").msg).toContain("Give a reason");
    expect(a.moveReusable("L2", "In rooms", "Lost (written off)", 2, "", "Torn").ok).toBe(true);
    expect(reusablePositions(state).L2).toEqual(before);
    state.cur = "u2";
    expect(a.decide("r", state.revents.at(-1)!.id, true).ok).toBe(true);
    const after = reusablePositions(state).L2;
    expect(after["In rooms"]).toBe(before["In rooms"] - 2);
    expect(after.own).toBe(before.own);
  });
});

describe("equipment", () => {
  it("generates the next code for a category", () => {
    state.cur = "u9";
    expect(nextAssetCode(state, "Refrigerator")).toBe("REF-001");
    expect(a.registerAsset({ code: "REF-001", name: "Chest freezer", category: "Refrigerator", where: "Main Store", serial: "", cond: "Working", inst: true }).ok).toBe(true);
    expect(nextAssetCode(state, "Refrigerator")).toBe("REF-002");
    expect(nextAssetCode(state, "Air conditioner")).toBe("AIR-001");
  });

  it("will not ask to retire an asset with an open issue", () => {
    state.cur = "u9";
    expect(a.retireAsset("A-0005", "Disposed").msg).toBe("Close its open issues first.");
    expect(a.retireAsset("A-0007", "").ok).toBe(false);
    expect(a.retireAsset("A-0007", "Disposed").ok).toBe(true);
  });
});
